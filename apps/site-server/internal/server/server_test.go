package server

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"hostleaf.cloud/previews/site-server/internal/storage"
)

type fakeObject struct {
	info storage.ObjectInfo
	body string
}

type fakeStore struct{ objects map[string]fakeObject }

func (f *fakeStore) Attrs(_ context.Context, name string) (*storage.ObjectInfo, error) {
	o, ok := f.objects[name]
	if !ok {
		return nil, storage.ErrNotExist
	}
	info := o.info
	return &info, nil
}

func (f *fakeStore) Open(_ context.Context, name string) (io.ReadCloser, *storage.ObjectInfo, error) {
	o, ok := f.objects[name]
	if !ok {
		return nil, nil, storage.ErrNotExist
	}
	info := o.info
	return io.NopCloser(strings.NewReader(o.body)), &info, nil
}

type fakeResolver struct {
	ids         map[string]string
	vis         map[string]string // subdomain -> visibility; absent means "public"
	err         error
	invalidated []string
}

func (f *fakeResolver) Resolve(_ context.Context, sub string) (string, string, bool, error) {
	if f.err != nil {
		return "", "", false, f.err
	}
	id, ok := f.ids[sub]
	if !ok {
		return "", "", false, nil
	}
	visibility := "public"
	if v, has := f.vis[sub]; has {
		visibility = v
	}
	return id, visibility, true, nil
}

func (f *fakeResolver) Invalidate(subs ...string) { f.invalidated = append(f.invalidated, subs...) }

func newTestServer() *Server {
	store := &fakeStore{objects: map[string]fakeObject{
		"proj1/index.html":  {info: storage.ObjectInfo{ContentType: "text/html", Size: 5, ETag: `"abc"`}, body: "hello"},
		"proj1/app.js":      {info: storage.ObjectInfo{ContentType: "application/javascript", Size: 3}, body: "js;"},
		"withpage/404.html": {info: storage.ObjectInfo{ContentType: "text/html", Size: 7}, body: "custom!"},
	}}
	res := &fakeResolver{ids: map[string]string{"shop": "proj1", "missingfiles": "withpage"}}
	return New(store, res, Options{Domain: "previews.hostleaf.cloud", PurgeToken: "tok"})
}

func TestServeSiteSuccess(t *testing.T) {
	s := newTestServer()
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Host = "shop.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if rec.Body.String() != "hello" {
		t.Errorf("body = %q, want hello", rec.Body.String())
	}
	if got := rec.Header().Get("Content-Type"); got != "text/html" {
		t.Errorf("Content-Type = %q", got)
	}
	if got := rec.Header().Get("X-Content-Type-Options"); got != "nosniff" {
		t.Errorf("missing nosniff header, got %q", got)
	}
}

func TestServeSiteHead(t *testing.T) {
	s := newTestServer()
	req := httptest.NewRequest(http.MethodHead, "/app.js", nil)
	req.Host = "shop.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if rec.Body.Len() != 0 {
		t.Errorf("HEAD should have empty body, got %q", rec.Body.String())
	}
}

func TestServeSiteNotModified(t *testing.T) {
	s := newTestServer()
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Host = "shop.previews.hostleaf.cloud"
	req.Header.Set("If-None-Match", `"abc"`)
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)

	if rec.Code != http.StatusNotModified {
		t.Fatalf("status = %d, want 304", rec.Code)
	}
}

func TestServeSiteCustom404(t *testing.T) {
	s := newTestServer()
	req := httptest.NewRequest(http.MethodGet, "/nope.html", nil)
	req.Host = "missingfiles.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", rec.Code)
	}
	if rec.Body.String() != "custom!" {
		t.Errorf("body = %q, want custom 404 page", rec.Body.String())
	}
}

func TestServeSitePlain404(t *testing.T) {
	s := newTestServer()
	req := httptest.NewRequest(http.MethodGet, "/nope.html", nil)
	req.Host = "shop.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "404") {
		t.Errorf("body = %q, want plain 404", rec.Body.String())
	}
}

func TestServeSiteUnknownHost(t *testing.T) {
	s := newTestServer()
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Host = "ghost.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", rec.Code)
	}
}

func TestServeSiteResolverError(t *testing.T) {
	store := &fakeStore{objects: map[string]fakeObject{}}
	res := &fakeResolver{err: errors.New("db down")}
	s := New(store, res, Options{Domain: "previews.hostleaf.cloud"})
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Host = "shop.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}
}

func TestServeSiteMethodNotAllowed(t *testing.T) {
	s := newTestServer()
	req := httptest.NewRequest(http.MethodPost, "/", nil)
	req.Host = "shop.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want 405", rec.Code)
	}
}

func TestHealthz(t *testing.T) {
	s := newTestServer()
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || rec.Body.String() != "ok" {
		t.Fatalf("healthz = (%d, %q), want (200, ok)", rec.Code, rec.Body.String())
	}
}

func TestPurgeDisabledRoute(t *testing.T) {
	// With no purge token the dedicated route is not registered, so the request
	// falls through to the catch-all site handler and never reaches handlePurge
	// (the resolver cache must remain untouched).
	res := &fakeResolver{}
	s := New(&fakeStore{objects: map[string]fakeObject{}}, res, Options{})
	req := httptest.NewRequest(http.MethodPost, "/internal/cache/purge", strings.NewReader("{}"))
	req.Host = "anything.localhost"
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)
	if rec.Code == http.StatusNoContent {
		t.Fatalf("status = %d; purge must not succeed when disabled", rec.Code)
	}
	if len(res.invalidated) != 0 {
		t.Errorf("resolver was invalidated %v; purge handler should be unreachable", res.invalidated)
	}
}
