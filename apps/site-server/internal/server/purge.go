package server

import (
	"crypto/subtle"
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
)

// maxPurgeBody caps the request body to a sane size — purge payloads are a short
// list of subdomain labels.
const maxPurgeBody = 64 << 10 // 64 KiB

type purgeRequest struct {
	Subdomains []string `json:"subdomains"`
}

// handlePurge invalidates resolver cache entries for the given subdomains so a
// rename in the dashboard takes effect immediately instead of waiting out the
// cache TTL. Guarded by a shared bearer token; the caller (dashboard backend)
// treats it as best-effort, since the TTL is the backstop.
func (s *Server) handlePurge(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if !bearerAuthorized(r, s.purgeToken) {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	var body purgeRequest
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxPurgeBody))
	if err := dec.Decode(&body); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}

	subs := make([]string, 0, len(body.Subdomains))
	for _, sd := range body.Subdomains {
		// Match the keys the resolver stores (the lowercased host label).
		if sd = strings.ToLower(strings.TrimSpace(sd)); sd != "" {
			subs = append(subs, sd)
		}
	}
	s.resolver.Invalidate(subs...)
	slog.InfoContext(r.Context(), "purged resolver cache", slog.Int("count", len(subs)))
	w.WriteHeader(http.StatusNoContent)
}

// bearerAuthorized constant-time compares the request's bearer token against the
// configured one. Constant-time avoids leaking the token via timing.
func bearerAuthorized(r *http.Request, token string) bool {
	const prefix = "Bearer "
	h := r.Header.Get("Authorization")
	if !strings.HasPrefix(h, prefix) {
		return false
	}
	got := strings.TrimPrefix(h, prefix)
	return subtle.ConstantTimeCompare([]byte(got), []byte(token)) == 1
}
