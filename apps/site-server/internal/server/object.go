package server

import (
	"path"
	"strings"
)

const defaultIndex = "index.html"

// subdomainLabel extracts the leading subdomain label from host. When domain is
// non-empty, host must end with ".<domain>"; otherwise any host's first label is
// accepted (useful locally, e.g. "<id>.localhost").
func subdomainLabel(domain, host string) (string, bool) {
	if h, _, ok := splitHostPort(host); ok {
		host = h
	}
	host = strings.ToLower(strings.TrimSuffix(host, "."))
	if host == "" {
		return "", false
	}
	if domain != "" && !strings.HasSuffix(host, "."+domain) {
		return "", false
	}
	label, _, found := strings.Cut(host, ".")
	if !found || label == "" {
		return "", false
	}
	return label, true
}

// objectPath maps a request path to a GCS object key under the project id
// prefix, rejecting traversal and ensuring the result stays within the prefix.
func objectPath(id, urlPath string) (string, bool) {
	// path.Clean collapses "..", "."; leading slash keeps it absolute.
	clean := path.Clean("/" + strings.TrimPrefix(urlPath, "/"))
	if strings.Contains(clean, "..") { // defense-in-depth; Clean already removes these
		return "", false
	}
	rel := strings.TrimPrefix(clean, "/")
	if rel == "" || strings.HasSuffix(rel, "/") {
		rel = path.Join(rel, defaultIndex)
	}
	obj := id + "/" + rel
	// Final guard: resolved object must remain under "<id>/".
	if !strings.HasPrefix(obj, id+"/") {
		return "", false
	}
	return obj, true
}

// splitHostPort is net.SplitHostPort but tolerant of bare hosts. The bool is
// false when host has no port.
func splitHostPort(host string) (h, port string, ok bool) {
	i := strings.LastIndex(host, ":")
	if i < 0 {
		return host, "", false
	}
	return host[:i], host[i+1:], true
}
