import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { AUTH_EVENT_COOKIE } from '@/constants/analytics';
import { GET } from '../route';

const { completeLogin, set, env } = vi.hoisted(() => ({
  completeLogin: vi.fn(),
  set: vi.fn(),
  env: { NEXT_PUBLIC_GA_ID: 'G-TEST', NEXT_PUBLIC_META_PIXEL_ID: '' },
}));

vi.mock('@/utils/env', () => ({ env }));
vi.mock('@/server/auth', () => ({ completeLogin, SuspendedError: class extends Error {} }));
vi.mock('next/headers', () => ({ cookies: async () => ({ set }) }));
vi.mock('next/navigation', () => ({
  redirect: (location: string) => {
    throw new Error(location);
  },
}));

const callback = (query: string) =>
  GET(new NextRequest(`https://example.com/auth/callback?${query}`));

beforeEach(() => {
  vi.resetAllMocks();
  env.NEXT_PUBLIC_GA_ID = 'G-TEST';
  env.NEXT_PUBLIC_META_PIXEL_ID = '';
});

describe('OAuth analytics handoff', () => {
  it.each([
    { isNewUser: true, method: 'google', outcome: 'sign_up.google' },
    { isNewUser: false, method: 'github', outcome: 'login.github' },
  ])('preserves the redirect and writes only $outcome', async ({ isNewUser, method, outcome }) => {
    completeLogin.mockResolvedValue({ isNewUser, method, user: { email: 'private@example.com' } });
    const next = '/projects/private/edit?path=private.html';
    await expect(callback(`code=secret&state=${encodeURIComponent(next)}`)).rejects.toThrow(
      new Error(next)
    );
    expect(set.mock.calls).toEqual([
      [AUTH_EVENT_COOKIE, outcome, { path: '/', secure: false, sameSite: 'lax', maxAge: 120 }],
    ]);
  });

  it('counts provider errors but ignores a visit with no OAuth result', async () => {
    await expect(callback('')).rejects.toThrow('/login');
    expect(set).not.toHaveBeenCalled();
    await expect(callback('error=access_denied&error_description=private')).rejects.toThrow(
      '/login'
    );
    expect(set).toHaveBeenCalledWith(AUTH_EVENT_COOKIE, 'login_failed.social', expect.any(Object));
    expect(completeLogin).not.toHaveBeenCalled();
  });

  it('skips analytics when disabled and only records signup for Meta alone', async () => {
    env.NEXT_PUBLIC_GA_ID = '';
    completeLogin.mockResolvedValue({ isNewUser: true, method: 'google' });
    await expect(callback('code=test')).rejects.toThrow('/projects');
    env.NEXT_PUBLIC_META_PIXEL_ID = '123';
    completeLogin.mockResolvedValueOnce({ isNewUser: false, method: 'google' });
    await expect(callback('code=test')).rejects.toThrow('/projects');
    expect(set).not.toHaveBeenCalled();
    await expect(callback('code=test')).rejects.toThrow('/projects');
    expect(set).toHaveBeenCalledWith(AUTH_EVENT_COOKIE, 'sign_up.google', expect.any(Object));
  });

  it('still redirects after a failed analytics cookie write', async () => {
    completeLogin.mockResolvedValue({ isNewUser: true, method: 'google' });
    set.mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    await expect(callback('code=test&state=/billing')).rejects.toThrow('/billing');
  });
});
