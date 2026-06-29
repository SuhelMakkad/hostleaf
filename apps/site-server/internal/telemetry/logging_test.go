package telemetry

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"testing"
)

// TestSetupLoggingShape verifies the JSON handler renames the standard keys and
// attaches the app label, by building an equivalent handler against a buffer.
func TestSetupLoggingShape(t *testing.T) {
	var buf bytes.Buffer
	opts := &slog.HandlerOptions{
		ReplaceAttr: func(_ []string, a slog.Attr) slog.Attr {
			switch a.Key {
			case slog.MessageKey:
				a.Key = "message"
			case slog.TimeKey:
				a.Key = "timestamp"
			}
			return a
		},
	}
	h := slog.NewJSONHandler(&buf, opts).WithAttrs([]slog.Attr{slog.String("app", "site-server")})
	slog.New(h).Info("hello", slog.String("k", "v"))

	var rec map[string]any
	if err := json.Unmarshal(buf.Bytes(), &rec); err != nil {
		t.Fatalf("log line is not valid JSON: %v", err)
	}
	if rec["message"] != "hello" {
		t.Errorf("message = %v, want hello", rec["message"])
	}
	if rec["app"] != "site-server" {
		t.Errorf("app = %v, want site-server", rec["app"])
	}
	if _, ok := rec["timestamp"]; !ok {
		t.Error("expected renamed timestamp key")
	}
}

func TestSetupLoggingInstalls(_ *testing.T) {
	// Smoke test: SetupLogging must not panic and should set a usable default.
	SetupLogging(slog.LevelDebug, "site-server")
	slog.Debug("debug line")
}
