// Package server holds the HTTP layer that streams hosted static sites from the
// object store.
//
// Each project lives under its own subdomain:
//
//	https://<subdomain>.previews.hostleaf.cloud/<path>  ->  <bucket>/<id>/<path>
//
// The Host header's first label is the project's user-chosen subdomain, which is
// decoupled from the immutable project id (the object-store prefix) so it can be
// renamed. The subdomain is resolved to an id via the Resolver (cached in
// memory). Objects are read through the storage.Store abstraction.
package server

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net/http"
	"net/url"
	"path"
	"strconv"
	"time"

	"hostleaf.cloud/previews/site-server/internal/storage"
)

// Resolver maps a public subdomain label to a project's immutable id and
// visibility, and lets callers drop cached entries. Implemented by
// *resolver.Resolver.
type Resolver interface {
	Resolve(ctx context.Context, subdomain string) (id, visibility string, found bool, err error)
	Invalidate(subdomains ...string)
}

// visibilityPublic is the only visibility served without an access check; any
// other value (private/shared) requires a valid per-site access token.
const visibilityPublic = "public"

// Options configures a Server.
type Options struct {
	// Domain, when set, constrains accepted hosts to "<label>.<Domain>".
	Domain string
	// PurgeToken enables the authenticated cache-purge endpoint when non-empty.
	PurgeToken string
	// Traffic, when set, records per-project request/byte counts for the admin
	// usage dashboard. Nil disables traffic accounting (the recorder is no-op).
	Traffic *TrafficRecorder
	// AccessSecret is the shared HMAC secret used to verify per-site access
	// tokens. Empty means access enforcement is disabled: non-public sites fail
	// closed (403) rather than being served.
	AccessSecret string
	// DashboardURL is the base URL unauthenticated viewers of a private/shared
	// site are redirected to (its /access handshake). Empty disables redirects.
	DashboardURL string
}

// Server serves hosted sites from a storage.Store, resolving subdomains via a
// Resolver.
type Server struct {
	store        storage.Store
	resolver     Resolver
	domain       string
	purgeToken   string
	traffic      *TrafficRecorder
	accessSecret string
	dashboardURL string
}

// New builds a Server. store and res are required.
func New(store storage.Store, res Resolver, opts Options) *Server {
	return &Server{
		store:        store,
		resolver:     res,
		domain:       opts.Domain,
		purgeToken:   opts.PurgeToken,
		traffic:      opts.Traffic,
		accessSecret: opts.AccessSecret,
		dashboardURL: opts.DashboardURL,
	}
}

// Handler returns the fully-wired HTTP handler (routes + middleware).
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", s.handleHealthz)
	// Cache-invalidation endpoint for the dashboard backend (rename
	// propagation). Disabled unless a shared token is configured, so it can't be
	// abused from the public preview hosts that also route through this server.
	if s.purgeToken != "" {
		mux.HandleFunc("/internal/cache/purge", s.handlePurge)
	} else {
		slog.Warn("cache-purge endpoint disabled; PREVIEWS_PURGE_TOKEN unset (renames propagate after the cache TTL)")
	}
	// Access handshake landing: the dashboard redirects authorized viewers here
	// with a signed token, which we exchange for a host-only cookie. Reserved
	// path (shadows any hosted file at the same key) — an exact match, so it wins
	// over the "/" catch-all below.
	mux.HandleFunc("/__preview/access", s.handleAccessGrant)
	mux.HandleFunc("/", s.serveSite)
	return recoverer(accessLog(mux))
}

func (s *Server) handleHealthz(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusOK)
	_, _ = io.WriteString(w, "ok")
}

func (s *Server) serveSite(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	subdomain, ok := subdomainLabel(s.domain, r.Host)
	if !ok {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}

	id, visibility, found, err := s.resolver.Resolve(r.Context(), subdomain)
	if err != nil {
		slog.ErrorContext(r.Context(), "resolve subdomain", slog.String("subdomain", subdomain), slog.Any("error", err))
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if !found {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}

	// Private/shared sites require a valid access cookie; otherwise bounce the
	// viewer through the dashboard handshake. Done before any bytes are served.
	private := visibility != visibilityPublic
	if private && !s.hasAccess(r, id) {
		s.redirectToAccess(w, r)
		return
	}

	// Now that the request maps to a known project, count it (and the bytes
	// served) for the usage dashboard. Wrapping the writer captures the body
	// size for both a served object and a 404 page.
	cw := &countingWriter{ResponseWriter: w}
	w = cw
	defer func() { s.traffic.Record(id, cw.bytes) }()

	objPath, ok := objectPath(id, r.URL.Path)
	if !ok {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}

	if s.tryServe(w, r, objPath, private) {
		return
	}

	// Optional per-project 404 page, otherwise a plain 404.
	w.WriteHeader(http.StatusNotFound)
	if !s.tryServe(w, r, id+"/404.html", private) {
		_, _ = io.WriteString(w, "404 not found")
	}
}

// hasAccess reports whether the request carries a valid per-site access cookie
// for project id.
func (s *Server) hasAccess(r *http.Request, id string) bool {
	cookie, err := r.Cookie(accessCookieName)
	if err != nil {
		return false
	}
	_, ok := verifyAccessToken(s.accessSecret, cookie.Value, id, time.Now())
	return ok
}

// redirectToAccess sends the viewer to the dashboard's /access handshake with
// the original URL as `next`. When enforcement isn't configured we cannot grant
// access, so we fail closed with a 403 rather than leaking the site.
func (s *Server) redirectToAccess(w http.ResponseWriter, r *http.Request) {
	if s.accessSecret == "" || s.dashboardURL == "" {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	original := requestScheme(r) + "://" + r.Host + r.URL.RequestURI()
	dest := s.dashboardURL + "/access?next=" + url.QueryEscape(original)
	http.Redirect(w, r, dest, http.StatusFound)
}

// handleAccessGrant exchanges a signed token (minted by the dashboard for an
// authorized viewer) for a host-only cookie scoped to this preview subdomain,
// then redirects to the path the viewer originally requested.
func (s *Server) handleAccessGrant(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	subdomain, ok := subdomainLabel(s.domain, r.Host)
	if !ok {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	id, _, found, err := s.resolver.Resolve(r.Context(), subdomain)
	if err != nil {
		slog.ErrorContext(r.Context(), "resolve subdomain", slog.String("subdomain", subdomain), slog.Any("error", err))
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if !found {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}

	token := r.URL.Query().Get("token")
	if _, ok := verifyAccessToken(s.accessSecret, token, id, time.Now()); !ok {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     accessCookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   accessCookieMaxAge,
		HttpOnly: true,
		Secure:   requestScheme(r) == "https",
		SameSite: http.SameSiteLaxMode,
	})
	http.Redirect(w, r, safeNextPath(r.URL.Query().Get("next")), http.StatusFound)
}

// requestScheme reports the request's external scheme, honoring the ingress's
// X-Forwarded-Proto (TLS is terminated upstream in-cluster) and falling back to
// the connection's own TLS state for local/dev.
func requestScheme(r *http.Request) string {
	if proto := r.Header.Get("X-Forwarded-Proto"); proto != "" {
		return proto
	}
	if r.TLS != nil {
		return "https"
	}
	return "http"
}

// tryServe streams the object if it exists; returns false when it is absent.
// private marks a non-public site so caching headers forbid shared/CDN caching.
func (s *Server) tryServe(w http.ResponseWriter, r *http.Request, object string, private bool) bool {
	ctx := r.Context()

	info, err := s.store.Attrs(ctx, object)
	if err != nil {
		if errors.Is(err, storage.ErrNotExist) {
			return false
		}
		slog.ErrorContext(ctx, "object attrs", slog.String("object", object), slog.Any("error", err))
		http.Error(w, "internal error", http.StatusInternalServerError)
		return true
	}

	setHeaders(w, object, info, private)

	if match := r.Header.Get("If-None-Match"); match != "" && match == w.Header().Get("ETag") {
		w.WriteHeader(http.StatusNotModified)
		return true
	}

	if r.Method == http.MethodHead {
		w.WriteHeader(http.StatusOK)
		return true
	}

	reader, _, err := s.store.Open(ctx, object)
	if err != nil {
		if errors.Is(err, storage.ErrNotExist) {
			return false
		}
		slog.ErrorContext(ctx, "object open", slog.String("object", object), slog.Any("error", err))
		http.Error(w, "internal error", http.StatusInternalServerError)
		return true
	}
	defer reader.Close()

	if _, err := io.Copy(w, reader); err != nil {
		slog.ErrorContext(ctx, "stream object", slog.String("object", object), slog.Any("error", err))
	}
	return true
}

func setHeaders(w http.ResponseWriter, object string, info *storage.ObjectInfo, private bool) {
	ct := info.ContentType
	if ct == "" {
		if t := mime.TypeByExtension(path.Ext(object)); t != "" {
			ct = t
		} else {
			ct = "application/octet-stream"
		}
	}
	w.Header().Set("Content-Type", ct)
	if info.Size > 0 {
		w.Header().Set("Content-Length", strconv.FormatInt(info.Size, 10))
	}
	if info.ETag != "" {
		w.Header().Set("ETag", info.ETag)
	}
	switch {
	case private:
		// Never let a shared cache or CDN retain access-gated content; the
		// response is specific to an authorized viewer.
		w.Header().Set("Cache-Control", "private, no-store")
	case info.CacheControl != "":
		w.Header().Set("Cache-Control", info.CacheControl)
	default:
		w.Header().Set("Cache-Control", "public, max-age=60")
	}
	// Security headers.
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "SAMEORIGIN")
}
