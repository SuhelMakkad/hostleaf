// Package resolver maps a public subdomain label to a project's immutable id
// (its GCS prefix) via the metadata Postgres. Subdomains rarely change, so
// results are cached in memory with a short TTL to keep the serving path off the
// database for the overwhelmingly common repeat-host case. Misses are cached too
// (for a shorter window) so a flood of requests to an unknown host can't hammer
// the DB.
package resolver

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
)

// missTTLDivisor makes misses cache for a fraction of the hit TTL: long enough
// to absorb a burst, short enough that a freshly-created subdomain resolves
// promptly.
const missTTLDivisor = 6

// Pool is the subset of *pgxpool.Pool the resolver needs. Narrowing it keeps the
// dependency explicit and makes the resolver unit-testable without a real DB.
type Pool interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// Resolver caches subdomain->id lookups against the metadata Postgres.
type Resolver struct {
	pool  Pool
	ttl   time.Duration
	clock func() time.Time // overridable in tests; defaults to time.Now

	mu    sync.RWMutex
	cache map[string]entry
}

type entry struct {
	id         string
	visibility string
	found      bool
	exp        time.Time
}

// New returns a Resolver backed by pool, caching results for ttl.
func New(pool Pool, ttl time.Duration) *Resolver {
	return &Resolver{pool: pool, ttl: ttl, clock: time.Now, cache: make(map[string]entry)}
}

// Resolve returns the project id and visibility for a subdomain. found is false
// when no project owns the subdomain; err is non-nil only on an actual DB
// failure. visibility is one of "public", "private", "shared".
func (r *Resolver) Resolve(ctx context.Context, subdomain string) (id, visibility string, found bool, err error) {
	if e, ok := r.lookup(subdomain); ok {
		return e.id, e.visibility, e.found, nil
	}

	err = r.pool.QueryRow(ctx, "SELECT id, visibility FROM projects WHERE subdomain = $1", subdomain).Scan(&id, &visibility)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		r.store(subdomain, entry{found: false, exp: r.now().Add(r.ttl / missTTLDivisor)})
		return "", "", false, nil
	case err != nil:
		return "", "", false, err
	}

	r.store(subdomain, entry{id: id, visibility: visibility, found: true, exp: r.now().Add(r.ttl)})
	return id, visibility, true, nil
}

// Invalidate drops cached entries for the given subdomains so the next request
// re-resolves against the DB. Called by the purge endpoint when the dashboard
// renames a subdomain, so the change takes effect immediately instead of after
// the cache TTL.
func (r *Resolver) Invalidate(subdomains ...string) {
	r.mu.Lock()
	for _, s := range subdomains {
		delete(r.cache, s)
	}
	r.mu.Unlock()
}

func (r *Resolver) lookup(subdomain string) (entry, bool) {
	r.mu.RLock()
	e, ok := r.cache[subdomain]
	r.mu.RUnlock()
	if !ok || r.now().After(e.exp) {
		return entry{}, false
	}
	return e, true
}

func (r *Resolver) store(subdomain string, e entry) {
	r.mu.Lock()
	r.cache[subdomain] = e
	r.mu.Unlock()
}

func (r *Resolver) now() time.Time { return r.clock() }
