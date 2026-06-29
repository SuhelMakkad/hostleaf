package server

import (
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
)

func newPurgeServer() (*Server, *fakeResolver) {
	res := &fakeResolver{ids: map[string]string{}}
	s := New(&fakeStore{objects: map[string]fakeObject{}}, res, Options{PurgeToken: "secret-token"})
	return s, res
}

func TestHandlePurge(t *testing.T) {
	const token = "secret-token"

	t.Run("invalidates listed subdomains with valid token", func(t *testing.T) {
		s, res := newPurgeServer()
		req := httptest.NewRequest(http.MethodPost, "/internal/cache/purge",
			strings.NewReader(`{"subdomains":["old-name"," New-Name "]}`))
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()

		s.handlePurge(rec, req)

		if rec.Code != http.StatusNoContent {
			t.Fatalf("status = %d, want 204", rec.Code)
		}
		// Trimmed + lowercased to match the resolver's key.
		if !slices.Equal(res.invalidated, []string{"old-name", "new-name"}) {
			t.Errorf("invalidated = %v, want [old-name new-name]", res.invalidated)
		}
	})

	t.Run("rejects missing or wrong token", func(t *testing.T) {
		s, res := newPurgeServer()
		for _, auth := range []string{"", "Bearer wrong", "Basic secret-token"} {
			req := httptest.NewRequest(http.MethodPost, "/internal/cache/purge",
				strings.NewReader(`{"subdomains":["old-name"]}`))
			if auth != "" {
				req.Header.Set("Authorization", auth)
			}
			rec := httptest.NewRecorder()
			s.handlePurge(rec, req)
			if rec.Code != http.StatusUnauthorized {
				t.Errorf("auth %q: status = %d, want 401", auth, rec.Code)
			}
		}
		if len(res.invalidated) != 0 {
			t.Error("cache must be untouched on unauthorized request")
		}
	})

	t.Run("rejects non-POST", func(t *testing.T) {
		s, _ := newPurgeServer()
		req := httptest.NewRequest(http.MethodGet, "/internal/cache/purge", nil)
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		s.handlePurge(rec, req)
		if rec.Code != http.StatusMethodNotAllowed {
			t.Errorf("status = %d, want 405", rec.Code)
		}
	})

	t.Run("rejects malformed body", func(t *testing.T) {
		s, _ := newPurgeServer()
		req := httptest.NewRequest(http.MethodPost, "/internal/cache/purge",
			strings.NewReader(`not json`))
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		s.handlePurge(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Errorf("status = %d, want 400", rec.Code)
		}
	})
}
