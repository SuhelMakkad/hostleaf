package server

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"hostleaf.cloud/previews/site-server/internal/storage"
)

const testSecret = "test-secret-must-be-long-enough-32x"

// makeToken mints a token the same way the dashboard does, for tests.
func makeToken(secret, projectID, sub string, exp int64) string {
	b, _ := json.Marshal(accessClaims{ProjectID: projectID, Subject: sub, Expiry: exp})
	body := base64.RawURLEncoding.EncodeToString(b)
	return body + "." + signSegment(secret, body)
}

func TestVerifyAccessToken(t *testing.T) {
	now := time.Unix(1_000_000, 0)
	valid := makeToken(testSecret, "proj1", "a@test.com", now.Unix()+60)

	tests := []struct {
		name    string
		secret  string
		token   string
		project string
		want    bool
	}{
		{"valid", testSecret, valid, "proj1", true},
		{"empty secret", "", valid, "proj1", false},
		{"empty token", testSecret, "", "proj1", false},
		{"malformed (no dot)", testSecret, "abcdef", "proj1", false},
		{"wrong project", testSecret, valid, "proj2", false},
		{"wrong secret", "another-secret-also-long-enough-32x", valid, "proj1", false},
		{"tampered signature", testSecret, strings.Split(valid, ".")[0] + ".deadbeef", "proj1", false},
		{"expired", testSecret, makeToken(testSecret, "proj1", "a@test.com", now.Unix()-1), "proj1", false},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			sub, ok := verifyAccessToken(tc.secret, tc.token, tc.project, now)
			if ok != tc.want {
				t.Fatalf("verifyAccessToken ok = %v, want %v", ok, tc.want)
			}
			if ok && sub != "a@test.com" {
				t.Errorf("subject = %q, want a@test.com", sub)
			}
		})
	}
}

// tamperedPayload swaps the project id in the payload but keeps the old
// signature — must fail because the signature no longer matches the body.
func TestVerifyAccessTokenTamperedPayload(t *testing.T) {
	now := time.Unix(1_000_000, 0)
	valid := makeToken(testSecret, "proj1", "a@test.com", now.Unix()+60)
	_, sig, _ := strings.Cut(valid, ".")
	forged, _ := json.Marshal(accessClaims{ProjectID: "proj2", Subject: "a@test.com", Expiry: now.Unix() + 60})
	tampered := base64.RawURLEncoding.EncodeToString(forged) + "." + sig
	if _, ok := verifyAccessToken(testSecret, tampered, "proj2", now); ok {
		t.Fatal("tampered payload accepted; signature check failed to catch it")
	}
}

func newAccessServer() *Server {
	store := &fakeStore{objects: map[string]fakeObject{
		"priv1/index.html": {info: storage.ObjectInfo{ContentType: "text/html", Size: 6}, body: "secret"},
	}}
	res := &fakeResolver{
		ids: map[string]string{"locked": "priv1"},
		vis: map[string]string{"locked": "private"},
	}
	return New(store, res, Options{
		Domain:       "previews.hostleaf.cloud",
		AccessSecret: testSecret,
		DashboardURL: "https://previews.hostleaf.cloud",
	})
}

func TestServeSitePrivateRedirectsWithoutCookie(t *testing.T) {
	s := newAccessServer()
	req := httptest.NewRequest(http.MethodGet, "/page", nil)
	req.Host = "locked.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)

	if rec.Code != http.StatusFound {
		t.Fatalf("status = %d, want 302", rec.Code)
	}
	loc := rec.Header().Get("Location")
	if !strings.HasPrefix(loc, "https://previews.hostleaf.cloud/access?next=") {
		t.Fatalf("Location = %q, want dashboard /access handshake", loc)
	}
	if !strings.Contains(loc, "locked.previews.hostleaf.cloud%2Fpage") {
		t.Errorf("Location = %q, want original URL in next", loc)
	}
}

func TestServeSitePrivateServesWithCookie(t *testing.T) {
	s := newAccessServer()
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Host = "locked.previews.hostleaf.cloud"
	req.AddCookie(&http.Cookie{
		Name:  accessCookieName,
		Value: makeToken(testSecret, "priv1", "a@test.com", time.Now().Unix()+60),
	})
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if rec.Body.String() != "secret" {
		t.Errorf("body = %q, want secret", rec.Body.String())
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "private, no-store" {
		t.Errorf("Cache-Control = %q, want private, no-store", cc)
	}
}

func TestServeSitePrivateFailsClosedWhenUnconfigured(t *testing.T) {
	store := &fakeStore{objects: map[string]fakeObject{}}
	res := &fakeResolver{ids: map[string]string{"locked": "priv1"}, vis: map[string]string{"locked": "private"}}
	// No AccessSecret/DashboardURL configured.
	s := New(store, res, Options{Domain: "previews.hostleaf.cloud"})
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Host = "locked.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.serveSite(rec, req)

	if rec.Code != http.StatusForbidden {
		t.Fatalf("status = %d, want 403 (fail closed)", rec.Code)
	}
}

func TestAccessGrantSetsCookieAndRedirects(t *testing.T) {
	s := newAccessServer()
	token := makeToken(testSecret, "priv1", "a@test.com", time.Now().Unix()+60)
	req := httptest.NewRequest(http.MethodGet, "/__preview/access?token="+token+"&next=%2Fpage", nil)
	req.Host = "locked.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusFound {
		t.Fatalf("status = %d, want 302", rec.Code)
	}
	if loc := rec.Header().Get("Location"); loc != "/page" {
		t.Errorf("Location = %q, want /page", loc)
	}
	cookies := rec.Result().Cookies()
	if len(cookies) == 0 || cookies[0].Name != accessCookieName || cookies[0].Value != token {
		t.Fatalf("expected %s cookie set to the token, got %+v", accessCookieName, cookies)
	}
	if !cookies[0].HttpOnly {
		t.Error("access cookie must be HttpOnly")
	}
}

func TestAccessGrantRejectsBadToken(t *testing.T) {
	s := newAccessServer()
	req := httptest.NewRequest(http.MethodGet, "/__preview/access?token=garbage&next=%2F", nil)
	req.Host = "locked.previews.hostleaf.cloud"
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusForbidden {
		t.Fatalf("status = %d, want 403", rec.Code)
	}
	if len(rec.Result().Cookies()) != 0 {
		t.Error("no cookie should be set for an invalid token")
	}
}
