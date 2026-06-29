package server

import "testing"

func TestSubdomainLabel(t *testing.T) {
	tests := []struct {
		name   string
		domain string
		host   string
		want   string
		ok     bool
	}{
		{"plain subdomain, no domain guard", "", "abc123.localhost", "abc123", true},
		{"strips port", "", "abc123.localhost:8080", "abc123", true},
		{"uppercase is lowercased", "", "ABC123.Localhost", "abc123", true},
		{"trailing dot tolerated", "", "abc123.localhost.", "abc123", true},
		{"matches required domain suffix", "previews.hostleaf.cloud", "abc123.previews.hostleaf.cloud", "abc123", true},
		{"rejects wrong domain suffix", "previews.hostleaf.cloud", "abc123.example.com", "", false},
		{"rejects bare domain with no label", "previews.hostleaf.cloud", "previews.hostleaf.cloud", "", false},
		{"rejects empty host", "", "", "", false},
		{"rejects host with no dot", "", "localhost", "", false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, ok := subdomainLabel(tt.domain, tt.host)
			if got != tt.want || ok != tt.ok {
				t.Errorf("subdomainLabel(%q, %q) = (%q, %v), want (%q, %v)", tt.domain, tt.host, got, ok, tt.want, tt.ok)
			}
		})
	}
}

func TestObjectPath(t *testing.T) {
	const id = "abc123"
	tests := []struct {
		name    string
		urlPath string
		want    string
		ok      bool
	}{
		{"root serves index.html", "/", "abc123/index.html", true},
		{"empty path serves index.html", "", "abc123/index.html", true},
		{"trailing slash is cleaned away", "/assets/", "abc123/assets", true},
		{"file path is mapped under id", "/assets/app.js", "abc123/assets/app.js", true},
		{"leading slash is required-safe", "index.html", "abc123/index.html", true},
		{"traversal is collapsed by Clean", "/../../etc/passwd", "abc123/etc/passwd", true},
		{"nested traversal stays under prefix", "/a/../../b", "abc123/b", true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, ok := objectPath(id, tt.urlPath)
			if got != tt.want || ok != tt.ok {
				t.Errorf("objectPath(%q, %q) = (%q, %v), want (%q, %v)", id, tt.urlPath, got, ok, tt.want, tt.ok)
			}
		})
	}
}
