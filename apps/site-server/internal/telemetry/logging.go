// Package telemetry wires up the service's observability primitives. For now
// that's structured logging via log/slog; it mirrors the JSON shape used across
// the wider platform (renamed "message"/"timestamp" keys plus an app label) so
// logs are consistent in the central log pipeline.
package telemetry

import (
	"log/slog"
	"os"
)

// SetupLogging installs a JSON slog handler as the process default at the given
// level. appName is attached to every record so logs can be filtered by service.
func SetupLogging(level slog.Level, appName string) {
	opts := &slog.HandlerOptions{
		Level: level,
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
	handler := slog.NewJSONHandler(os.Stdout, opts).WithAttrs([]slog.Attr{
		slog.String("app", appName),
	})
	slog.SetDefault(slog.New(handler))
	slog.Info("logging initialised", slog.String("log.level", level.String()))
}
