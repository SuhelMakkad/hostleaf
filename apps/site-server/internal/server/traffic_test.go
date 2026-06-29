package server

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
)

// fakeTrafficPool records the upserts Flush issues and can be told to fail.
type fakeTrafficPool struct {
	calls    int
	failNext bool
	last     struct {
		projectID string
		day       string
		requests  int64
		bytes     int64
	}
}

func (p *fakeTrafficPool) Exec(_ context.Context, _ string, args ...any) (pgconn.CommandTag, error) {
	p.calls++
	if p.failNext {
		return pgconn.CommandTag{}, errors.New("boom")
	}
	p.last.projectID = args[0].(string)
	p.last.day = args[1].(string)
	p.last.requests = args[2].(int64)
	p.last.bytes = args[3].(int64)
	return pgconn.CommandTag{}, nil
}

func newTestRecorder(pool TrafficPool) *TrafficRecorder {
	r := NewTrafficRecorder(pool)
	r.clock = func() time.Time { return time.Date(2026, 6, 27, 12, 0, 0, 0, time.UTC) }
	return r
}

func TestRecordAggregatesPerProjectDay(t *testing.T) {
	pool := &fakeTrafficPool{}
	r := newTestRecorder(pool)

	r.Record("proj1", 100)
	r.Record("proj1", 50)
	r.Record("proj2", 10)

	r.Flush(context.Background())

	if pool.calls != 2 {
		t.Fatalf("expected one upsert per project (2), got %d", pool.calls)
	}
	// proj2 is the last write; proj1's counts must have been aggregated to 2/150.
	if pool.last.projectID != "proj2" || pool.last.requests != 1 || pool.last.bytes != 10 {
		t.Fatalf("unexpected last upsert: %+v", pool.last)
	}
	if pool.last.day != "2026-06-27" {
		t.Fatalf("expected UTC day key, got %q", pool.last.day)
	}

	// Buffer is cleared after a successful flush.
	pool.calls = 0
	r.Flush(context.Background())
	if pool.calls != 0 {
		t.Fatalf("expected no upserts on empty buffer, got %d", pool.calls)
	}
}

func TestFlushRebuffersOnError(t *testing.T) {
	pool := &fakeTrafficPool{failNext: true}
	r := newTestRecorder(pool)

	r.Record("proj1", 25)
	r.Flush(context.Background()) // fails; counts must be retained

	pool.failNext = false
	r.Flush(context.Background()) // retry succeeds

	if pool.last.projectID != "proj1" || pool.last.requests != 1 || pool.last.bytes != 25 {
		t.Fatalf("expected re-buffered counts to flush, got %+v", pool.last)
	}
}

func TestRecordNilAndEmptyAreNoops(t *testing.T) {
	var r *TrafficRecorder
	r.Record("proj1", 10) // nil receiver must not panic

	pool := &fakeTrafficPool{}
	r2 := newTestRecorder(pool)
	r2.Record("", 10) // empty project id is ignored
	r2.Flush(context.Background())
	if pool.calls != 0 {
		t.Fatalf("expected empty project id to be ignored, got %d calls", pool.calls)
	}
}
