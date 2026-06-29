package config

import (
	"log/slog"
	"testing"
	"time"
)

// setRequired sets the minimum env needed for a successful Load.
func setRequired(t *testing.T) {
	t.Helper()
	t.Setenv("PREVIEWS_BUCKET", "previews")
	t.Setenv("DATABASE_URL", "postgres://user:pass@localhost:5432/db")
}

func TestLoadDefaults(t *testing.T) {
	setRequired(t)
	t.Setenv("PORT", "")
	t.Setenv("PREVIEWS_DOMAIN", "")
	t.Setenv("PREVIEWS_PURGE_TOKEN", "")
	t.Setenv("PREVIEWS_RESOLVE_TTL_SECONDS", "")
	t.Setenv("PREVIEWS_SHUTDOWN_TIMEOUT", "")
	t.Setenv("LOG_LEVEL", "")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if cfg.Addr != ":8080" {
		t.Errorf("Addr = %q, want :8080", cfg.Addr)
	}
	if cfg.ResolveTTL != 30*time.Second {
		t.Errorf("ResolveTTL = %v, want 30s", cfg.ResolveTTL)
	}
	if cfg.ShutdownTimeout != 10*time.Second {
		t.Errorf("ShutdownTimeout = %v, want 10s", cfg.ShutdownTimeout)
	}
	if cfg.LogLevel != slog.LevelInfo {
		t.Errorf("LogLevel = %v, want INFO", cfg.LogLevel)
	}
}

func TestLoadRequiredMissing(t *testing.T) {
	t.Setenv("PREVIEWS_BUCKET", "")
	t.Setenv("DATABASE_URL", "")
	if _, err := Load(); err == nil {
		t.Fatal("expected error when required env is missing")
	}
}

func TestLoadOverrides(t *testing.T) {
	setRequired(t)
	t.Setenv("PORT", "9090")
	t.Setenv("PREVIEWS_DOMAIN", "previews.hostleaf.cloud")
	t.Setenv("PREVIEWS_RESOLVE_TTL_SECONDS", "5")
	t.Setenv("PREVIEWS_SHUTDOWN_TIMEOUT", "3s")
	t.Setenv("LOG_LEVEL", "DEBUG")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if cfg.Addr != ":9090" {
		t.Errorf("Addr = %q, want :9090", cfg.Addr)
	}
	if cfg.Domain != "previews.hostleaf.cloud" {
		t.Errorf("Domain = %q", cfg.Domain)
	}
	if cfg.ResolveTTL != 5*time.Second {
		t.Errorf("ResolveTTL = %v, want 5s", cfg.ResolveTTL)
	}
	if cfg.ShutdownTimeout != 3*time.Second {
		t.Errorf("ShutdownTimeout = %v, want 3s", cfg.ShutdownTimeout)
	}
	if cfg.LogLevel != slog.LevelDebug {
		t.Errorf("LogLevel = %v, want DEBUG", cfg.LogLevel)
	}
}

func TestLoadInvalidValues(t *testing.T) {
	cases := map[string]map[string]string{
		"bad ttl":      {"PREVIEWS_RESOLVE_TTL_SECONDS": "nope"},
		"zero ttl":     {"PREVIEWS_RESOLVE_TTL_SECONDS": "0"},
		"bad duration": {"PREVIEWS_SHUTDOWN_TIMEOUT": "5"},
		"bad level":    {"LOG_LEVEL": "LOUD"},
	}
	for name, env := range cases {
		t.Run(name, func(t *testing.T) {
			setRequired(t)
			for k, v := range env {
				t.Setenv(k, v)
			}
			if _, err := Load(); err == nil {
				t.Errorf("expected error for %s", name)
			}
		})
	}
}
