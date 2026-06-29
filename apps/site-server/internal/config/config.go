// Package config centralizes the site-server's runtime configuration. All
// environment access happens here so the rest of the service receives a single,
// already-validated Config value instead of reaching for os.Getenv ad hoc.
package config

import (
	"errors"
	"fmt"
	"log/slog"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config holds every tunable the site-server reads at startup. Zero values are
// never relied upon: Load applies defaults and rejects missing required fields.
type Config struct {
	// AppName labels structured logs and is otherwise informational.
	AppName string

	// BucketName is the GCS bucket the hosted sites live in (required).
	BucketName string
	// Domain, when set, constrains accepted hosts to "<label>.<Domain>" and is
	// used to extract the subdomain label. Empty means accept any host's first
	// label (useful locally, e.g. "<id>.localhost").
	Domain string
	// DatabaseURL is the metadata Postgres DSN used to resolve subdomains
	// (required).
	DatabaseURL string

	// Addr is the TCP address the HTTP server binds to, e.g. ":8080".
	Addr string
	// PurgeToken, when set, enables the authenticated cache-purge endpoint.
	// Empty disables the endpoint entirely.
	PurgeToken string

	// AccessSecret is the shared HMAC secret used to verify per-site access
	// tokens for private/shared sites (must match the dashboard's
	// SITE_ACCESS_SECRET). Empty disables access enforcement: non-public sites
	// then fail closed (403) rather than being served unprotected.
	AccessSecret string
	// DashboardURL is the absolute base URL of the dashboard, used to redirect
	// unauthenticated viewers of a private/shared site to the /access handshake
	// (e.g. "https://previews.hostleaf.cloud"). Required for enforcement.
	DashboardURL string

	// ResolveTTL bounds how long subdomain->id lookups are cached in memory.
	ResolveTTL time.Duration
	// TrafficFlushInterval is how often buffered per-project request/byte counts
	// are flushed to the project_traffic rollup table.
	TrafficFlushInterval time.Duration
	// ReadHeaderTimeout caps how long the server waits for request headers,
	// mitigating slowloris-style attacks.
	ReadHeaderTimeout time.Duration
	// ShutdownTimeout bounds graceful shutdown before in-flight requests are
	// abandoned.
	ShutdownTimeout time.Duration

	// LogLevel is the minimum slog level emitted.
	LogLevel slog.Level
}

const (
	defaultAppName              = "site-server"
	defaultPort                 = "8080"
	defaultResolveTTL           = 30 * time.Second
	defaultReadHeaderTimeout    = 10 * time.Second
	defaultShutdownTimeout      = 10 * time.Second
	defaultTrafficFlushInterval = 30 * time.Second
)

// Load reads configuration from the environment, applies defaults, and
// validates required values. It returns a descriptive error rather than calling
// os.Exit so the caller controls the failure path (and tests can exercise it).
func Load() (*Config, error) {
	cfg := &Config{
		AppName:              defaultAppName,
		BucketName:           os.Getenv("PREVIEWS_BUCKET"),
		Domain:               os.Getenv("PREVIEWS_DOMAIN"),
		DatabaseURL:          os.Getenv("DATABASE_URL"),
		Addr:                 ":" + getenvOr("PORT", defaultPort),
		PurgeToken:           os.Getenv("PREVIEWS_PURGE_TOKEN"),
		AccessSecret:         os.Getenv("PREVIEWS_ACCESS_SECRET"),
		DashboardURL:         os.Getenv("PREVIEWS_DASHBOARD_URL"),
		ResolveTTL:           defaultResolveTTL,
		ReadHeaderTimeout:    defaultReadHeaderTimeout,
		ShutdownTimeout:      defaultShutdownTimeout,
		TrafficFlushInterval: defaultTrafficFlushInterval,
		LogLevel:             slog.LevelInfo,
	}

	var errs []error

	if cfg.BucketName == "" {
		errs = append(errs, errors.New("PREVIEWS_BUCKET is required"))
	}
	if cfg.DatabaseURL == "" {
		errs = append(errs, errors.New("DATABASE_URL is required"))
	}

	// Access enforcement needs both halves: a secret to verify tokens and a
	// dashboard URL to send unauthenticated viewers to. Setting one without the
	// other is a misconfiguration we reject loudly rather than silently failing
	// private sites closed.
	cfg.DashboardURL = strings.TrimRight(cfg.DashboardURL, "/")
	if (cfg.AccessSecret == "") != (cfg.DashboardURL == "") {
		errs = append(errs, errors.New("PREVIEWS_ACCESS_SECRET and PREVIEWS_DASHBOARD_URL must be set together"))
	}
	if cfg.AccessSecret == "" {
		slog.Warn("access enforcement disabled; PREVIEWS_ACCESS_SECRET unset (private/shared sites will return 403)")
	}

	if v := os.Getenv("PREVIEWS_RESOLVE_TTL_SECONDS"); v != "" {
		secs, err := strconv.Atoi(v)
		if err != nil || secs <= 0 {
			errs = append(errs, fmt.Errorf("PREVIEWS_RESOLVE_TTL_SECONDS must be a positive integer, got %q", v))
		} else {
			cfg.ResolveTTL = time.Duration(secs) * time.Second
		}
	}

	if v := os.Getenv("PREVIEWS_SHUTDOWN_TIMEOUT"); v != "" {
		d, err := time.ParseDuration(v)
		if err != nil || d <= 0 {
			errs = append(errs, fmt.Errorf("PREVIEWS_SHUTDOWN_TIMEOUT must be a positive Go duration, got %q", v))
		} else {
			cfg.ShutdownTimeout = d
		}
	}

	if v := os.Getenv("PREVIEWS_TRAFFIC_FLUSH_INTERVAL"); v != "" {
		d, err := time.ParseDuration(v)
		if err != nil || d <= 0 {
			errs = append(errs, fmt.Errorf("PREVIEWS_TRAFFIC_FLUSH_INTERVAL must be a positive Go duration, got %q", v))
		} else {
			cfg.TrafficFlushInterval = d
		}
	}

	if v := os.Getenv("LOG_LEVEL"); v != "" {
		var lvl slog.Level
		if err := lvl.UnmarshalText([]byte(v)); err != nil {
			errs = append(errs, fmt.Errorf("LOG_LEVEL is invalid (want DEBUG|INFO|WARN|ERROR), got %q", v))
		} else {
			cfg.LogLevel = lvl
		}
	}

	if len(errs) > 0 {
		return nil, fmt.Errorf("invalid configuration: %w", errors.Join(errs...))
	}
	return cfg, nil
}

func getenvOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
