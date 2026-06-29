package resolver

import (
	"context"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

func TestResolverCache(t *testing.T) {
	now := time.Unix(0, 0)
	r := New(nil, 30*time.Second)
	r.clock = func() time.Time { return now }

	// Miss when empty.
	if _, ok := r.lookup("abc"); ok {
		t.Fatal("expected miss on empty cache")
	}

	// Stored hits resolve until they expire.
	r.store("abc", entry{id: "proj1", found: true, exp: now.Add(r.ttl)})
	if e, ok := r.lookup("abc"); !ok || e.id != "proj1" || !e.found {
		t.Fatalf("expected cached hit, got %+v ok=%v", e, ok)
	}

	now = now.Add(r.ttl + time.Second) // advance past expiry
	if _, ok := r.lookup("abc"); ok {
		t.Fatal("expected expired entry to miss")
	}

	// Negative entries are cached too (so unknown hosts don't hammer the DB).
	r.store("ghost", entry{found: false, exp: now.Add(r.ttl)})
	if e, ok := r.lookup("ghost"); !ok || e.found {
		t.Fatalf("expected cached negative entry, got %+v ok=%v", e, ok)
	}
}

func TestInvalidate(t *testing.T) {
	r := New(nil, 30*time.Second)
	now := time.Now()
	r.store("name", entry{id: "p1", found: true, exp: now.Add(r.ttl)})
	r.Invalidate("name", "missing")
	if _, ok := r.lookup("name"); ok {
		t.Error("expected entry to be invalidated")
	}
}

// fakeRow / fakePool let us exercise Resolve without a real database.
type fakeRow struct {
	id         string
	visibility string
	err        error
}

func (f fakeRow) Scan(dest ...any) error {
	if f.err != nil {
		return f.err
	}
	if len(dest) > 0 {
		if p, ok := dest[0].(*string); ok {
			*p = f.id
		}
	}
	if len(dest) > 1 {
		if p, ok := dest[1].(*string); ok {
			*p = f.visibility
		}
	}
	return nil
}

type fakePool struct {
	row   fakeRow
	calls int
}

func (p *fakePool) QueryRow(_ context.Context, _ string, _ ...any) pgx.Row {
	p.calls++
	return p.row
}

func TestResolveHitThenCache(t *testing.T) {
	pool := &fakePool{row: fakeRow{id: "proj-42", visibility: "private"}}
	r := New(pool, time.Minute)

	id, visibility, found, err := r.Resolve(context.Background(), "shop")
	if err != nil || !found || id != "proj-42" || visibility != "private" {
		t.Fatalf("Resolve() = (%q, %q, %v, %v)", id, visibility, found, err)
	}
	// Second call must be served from cache (no extra DB hit).
	if _, _, _, err := r.Resolve(context.Background(), "shop"); err != nil {
		t.Fatalf("cached Resolve() error = %v", err)
	}
	if pool.calls != 1 {
		t.Errorf("DB called %d times, want 1 (second should hit cache)", pool.calls)
	}
}

func TestResolveMissCached(t *testing.T) {
	pool := &fakePool{row: fakeRow{err: pgx.ErrNoRows}}
	r := New(pool, time.Minute)

	_, _, found, err := r.Resolve(context.Background(), "ghost")
	if err != nil || found {
		t.Fatalf("Resolve() = (found=%v, err=%v), want (false, nil)", found, err)
	}
	if _, _, _, _ = r.Resolve(context.Background(), "ghost"); pool.calls != 1 {
		t.Errorf("DB called %d times, want 1 (miss should be cached)", pool.calls)
	}
}
