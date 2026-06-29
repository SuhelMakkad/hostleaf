package server

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"strings"
	"time"
)

// accessCookieName is the host-only cookie holding a viewer's per-site access
// token. Scoped to a single preview subdomain (no Domain attribute) so it grants
// nothing on any other host. Must match the dashboard's ACCESS_COOKIE_NAME.
const accessCookieName = "__preview_access"

// accessCookieMaxAge bounds how long the cookie is retained; kept in step with
// the dashboard's token TTL so a stale cookie is dropped rather than triggering
// a redirect on every request once its token has expired.
const accessCookieMaxAge = 15 * 60 // seconds

// accessClaims is the token payload the dashboard signs. Field tags are short
// and MUST match src/server/auth/site-access.ts.
type accessClaims struct {
	ProjectID string `json:"p"`
	Subject   string `json:"s"`
	Expiry    int64  `json:"e"`
}

// verifyAccessToken validates a per-site access token: its HMAC signature (with
// secret), that it has not expired relative to now, and that it grants access to
// expectedProjectID. It returns the subject (the granted email) and whether the
// token is valid. The token format is "<base64url(payload)>.<base64url(hmac)>".
func verifyAccessToken(secret, token, expectedProjectID string, now time.Time) (subject string, ok bool) {
	if secret == "" || token == "" {
		return "", false
	}
	body, sig, found := strings.Cut(token, ".")
	if !found || body == "" || sig == "" {
		return "", false
	}
	// Constant-time compare against the recomputed signature over the body.
	expectedSig := signSegment(secret, body)
	if !hmac.Equal([]byte(sig), []byte(expectedSig)) {
		return "", false
	}
	payload, err := base64.RawURLEncoding.DecodeString(body)
	if err != nil {
		return "", false
	}
	var claims accessClaims
	if err := json.Unmarshal(payload, &claims); err != nil {
		return "", false
	}
	if claims.ProjectID != expectedProjectID {
		return "", false
	}
	if claims.Expiry <= 0 || now.Unix() >= claims.Expiry {
		return "", false
	}
	return claims.Subject, true
}

// signSegment returns base64url(HMAC_SHA256(secret, segment)), unpadded — the
// same encoding Node's createHmac(...).digest('base64url') produces.
func signSegment(secret, segment string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(segment))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

// safeNextPath sanitizes a post-handshake redirect target so it can only point
// back to a path on the same host: it must be absolute-path and not
// protocol-relative ("//host"). Anything else falls back to "/".
func safeNextPath(next string) string {
	if next == "" || !strings.HasPrefix(next, "/") || strings.HasPrefix(next, "//") {
		return "/"
	}
	return next
}
