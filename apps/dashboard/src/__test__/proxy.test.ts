import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';

const req = (path: string, opts?: { session?: boolean }) =>
  new NextRequest(`http://localhost${path}`, {
    headers: opts?.session ? { cookie: 'wos-session=token' } : {},
  });

const locationOf = (res: Response | undefined) => res?.headers.get('location');

describe('proxy edge gate', () => {
  it('lets logged-out visitors see the landing index', () => {
    const res = proxy(req('/'));
    expect(locationOf(res)).toBeNull(); // NextResponse.next() — no redirect
  });

  it('lets logged-out visitors see each marketing variant', () => {
    for (const p of ['/1', '/2', '/3', '/4']) {
      expect(locationOf(proxy(req(p)))).toBeNull();
    }
  });

  it('redirects logged-out visitors on a gated route to /login', () => {
    expect(locationOf(proxy(req('/projects')))).toContain('/login');
  });

  it('redirects logged-in visitors off the landing root to /projects', () => {
    expect(locationOf(proxy(req('/', { session: true })))).toContain('/projects');
  });

  it('redirects logged-in visitors off the auth pages to /projects', () => {
    expect(locationOf(proxy(req('/login', { session: true })))).toContain('/projects');
  });

  it('lets logged-in visitors through to a gated route', () => {
    expect(locationOf(proxy(req('/projects', { session: true })))).toBeNull();
  });
});
