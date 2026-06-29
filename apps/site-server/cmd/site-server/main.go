// Command site-server streams hosted static sites from GCS.
//
// Each project lives under its own subdomain:
//
//	https://<subdomain>.previews.hostleaf.cloud/<path>  ->  gs://<bucket>/<id>/<path>
//
// The Host header's first label is the project's user-chosen subdomain, which is
// decoupled from the immutable project id (the GCS prefix) so it can be renamed.
// We resolve subdomain -> id against the metadata Postgres (cached in memory).
// GCS is accessed with ambient credentials (Workload Identity in-cluster).
package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"

	"github.com/jackc/pgx/v5/pgxpool"

	"hostleaf.cloud/previews/site-server/internal/config"
	"hostleaf.cloud/previews/site-server/internal/resolver"
	"hostleaf.cloud/previews/site-server/internal/server"
	"hostleaf.cloud/previews/site-server/internal/storage"
	"hostleaf.cloud/previews/site-server/internal/telemetry"
)

func main() {
	if err := run(); err != nil {
		// Logging may not be configured yet (e.g. config error), so use stderr.
		fmt.Fprintf(os.Stderr, "site-server: %v\n", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}

	telemetry.SetupLogging(cfg.LogLevel, cfg.AppName)

	// Cancel the root context on SIGINT/SIGTERM so startup work and the server
	// shut down cleanly on a deploy or Ctrl-C.
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	store, err := storage.NewGCSStore(ctx, cfg.BucketName)
	if err != nil {
		return fmt.Errorf("init storage: %w", err)
	}
	defer func() { _ = store.Close() }()

	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		return fmt.Errorf("init database pool: %w", err)
	}
	defer pool.Close()

	// Buffer per-project traffic in memory and flush it to the project_traffic
	// rollup on an interval, keeping the serving path off the dashboard DB.
	traffic := server.NewTrafficRecorder(pool)
	go traffic.Run(ctx, cfg.TrafficFlushInterval)

	srv := server.New(store, resolver.New(pool, cfg.ResolveTTL), server.Options{
		Domain:       cfg.Domain,
		PurgeToken:   cfg.PurgeToken,
		Traffic:      traffic,
		AccessSecret: cfg.AccessSecret,
		DashboardURL: cfg.DashboardURL,
	})

	httpServer := &http.Server{
		Addr:              cfg.Addr,
		Handler:           srv.Handler(),
		ReadHeaderTimeout: cfg.ReadHeaderTimeout,
	}

	return serve(ctx, httpServer, cfg)
}

// serve runs the HTTP server and shuts it down gracefully when ctx is cancelled.
func serve(ctx context.Context, httpServer *http.Server, cfg *config.Config) error {
	errCh := make(chan error, 1)
	go func() {
		slog.Info("site-server listening",
			slog.String("addr", cfg.Addr),
			slog.String("bucket", cfg.BucketName),
			slog.String("domain", cfg.Domain),
		)
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			errCh <- err
		}
	}()

	select {
	case err := <-errCh:
		return fmt.Errorf("http server: %w", err)
	case <-ctx.Done():
		slog.Info("shutdown signal received; draining connections", slog.Duration("timeout", cfg.ShutdownTimeout))
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout)
	defer cancel()
	if err := httpServer.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("graceful shutdown: %w", err)
	}
	slog.Info("site-server stopped")
	return nil
}
