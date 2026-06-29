package server

import (
	"context"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
)

// trafficFlushTimeout bounds the final flush performed on shutdown so a stuck DB
// can't block the process from exiting.
const trafficFlushTimeout = 5 * time.Second

// TrafficPool is the subset of *pgxpool.Pool the recorder needs. Narrowing it
// keeps the dependency explicit and makes the recorder unit-testable.
type TrafficPool interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

// trafficKey buckets counts by project and UTC day, matching the
// project_traffic primary key (project_id, day).
type trafficKey struct {
	projectID string
	day       string // YYYY-MM-DD, UTC
}

type trafficCount struct {
	requests int64
	bytes    int64
}

// TrafficRecorder buffers per-project request and byte counts in memory and
// flushes them to the project_traffic rollup table on an interval. Recording is
// a cheap, lock-guarded map update so the serving hot path never blocks on the
// dashboard database (mirroring the resolver's keep-the-DB-off-the-path stance).
// A nil *TrafficRecorder is a no-op, so wiring it is optional.
type TrafficRecorder struct {
	pool  TrafficPool
	clock func() time.Time // overridable in tests; defaults to time.Now

	mu      sync.Mutex
	pending map[trafficKey]*trafficCount
}

// NewTrafficRecorder returns a recorder that flushes into pool.
func NewTrafficRecorder(pool TrafficPool) *TrafficRecorder {
	return &TrafficRecorder{
		pool:    pool,
		clock:   time.Now,
		pending: make(map[trafficKey]*trafficCount),
	}
}

// Record attributes one request (and the bytes served) to a project for today.
// Safe to call concurrently; a nil recorder or empty project id is ignored.
func (r *TrafficRecorder) Record(projectID string, bytes int64) {
	if r == nil || projectID == "" {
		return
	}
	key := trafficKey{projectID: projectID, day: r.now().UTC().Format("2006-01-02")}
	r.mu.Lock()
	c := r.pending[key]
	if c == nil {
		c = &trafficCount{}
		r.pending[key] = c
	}
	c.requests++
	c.bytes += bytes
	r.mu.Unlock()
}

// Run flushes buffered counts every interval until ctx is cancelled, then does a
// final flush so in-memory counts aren't lost on shutdown.
func (r *TrafficRecorder) Run(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			flushCtx, cancel := context.WithTimeout(context.Background(), trafficFlushTimeout)
			r.Flush(flushCtx)
			cancel()
			return
		case <-ticker.C:
			r.Flush(ctx)
		}
	}
}

// Flush upserts all buffered counts into project_traffic and clears the buffer.
// Counts for a key that fails to write are re-buffered so they're retried on the
// next flush rather than dropped.
func (r *TrafficRecorder) Flush(ctx context.Context) {
	r.mu.Lock()
	pending := r.pending
	r.pending = make(map[trafficKey]*trafficCount)
	r.mu.Unlock()

	if len(pending) == 0 {
		return
	}

	const upsert = `INSERT INTO project_traffic (project_id, day, requests, bytes)
VALUES ($1, $2, $3, $4)
ON CONFLICT (project_id, day) DO UPDATE
SET requests = project_traffic.requests + EXCLUDED.requests,
    bytes = project_traffic.bytes + EXCLUDED.bytes`

	for key, c := range pending {
		if _, err := r.pool.Exec(ctx, upsert, key.projectID, key.day, c.requests, c.bytes); err != nil {
			slog.ErrorContext(ctx, "flush traffic",
				slog.String("project", key.projectID),
				slog.String("day", key.day),
				slog.Any("error", err),
			)
			r.rebuffer(key, c)
		}
	}
}

// rebuffer folds a failed key's counts back into the pending buffer.
func (r *TrafficRecorder) rebuffer(key trafficKey, c *trafficCount) {
	r.mu.Lock()
	if existing := r.pending[key]; existing != nil {
		existing.requests += c.requests
		existing.bytes += c.bytes
	} else {
		r.pending[key] = c
	}
	r.mu.Unlock()
}

func (r *TrafficRecorder) now() time.Time { return r.clock() }

// countingWriter wraps an http.ResponseWriter to count the response body bytes
// written, so the recorder can attribute bytes-served per project.
type countingWriter struct {
	http.ResponseWriter
	bytes int64
}

func (w *countingWriter) Write(b []byte) (int, error) {
	n, err := w.ResponseWriter.Write(b)
	w.bytes += int64(n)
	return n, err
}
