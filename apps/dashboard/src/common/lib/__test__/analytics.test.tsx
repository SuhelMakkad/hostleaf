import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { AUTH_EVENT_COOKIE } from '@/constants/analytics';

const env = vi.hoisted(() => ({
  NEXT_PUBLIC_GA_ID: 'G-TEST',
  NEXT_PUBLIC_SITE_HOST: 'hostleaf.cloud',
  NEXT_PUBLIC_META_PIXEL_ID: '123',
  NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS: true,
}));
vi.mock('@/utils/env', () => ({ env }));
vi.mock('next/navigation', () => ({ usePathname: () => location.pathname }));
vi.mock('next/script', () => ({ default: () => null }));

const browser = window as Window & { dataLayer?: IArguments[] };
const commands = () => (browser.dataLayer ?? []).map((entry) => Array.from(entry));
const events = () => commands().filter(([command]) => command === 'event');

beforeEach(() => {
  vi.resetModules();
  vi.restoreAllMocks();
  env.NEXT_PUBLIC_GA_ID = 'G-TEST';
  env.NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS = true;
  delete browser.dataLayer;
  history.replaceState(null, '', '/');
});

describe('GA4 delivery', () => {
  it('queues config and a single view before an early interaction, even without gtag.js', async () => {
    const { track } = await import('../analytics');
    const { sendAnalytics } = await import('../google-analytics');
    track('login_started', { provider: 'github', method: 'github' });
    sendAnalytics();
    expect(commands().map(([command, name]) => (command === 'event' ? name : command))).toEqual([
      'js',
      'set',
      'config',
      'page_view',
      'login_started',
    ]);
    expect(commands()[2]).toEqual([
      'config',
      'G-TEST',
      { send_page_view: false, cookie_domain: 'none' },
    ]);
  });

  it('keeps campaign labels and sanitizes page, referrer, unknown paths and query-only changes', async () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(
      'https://news.example/story?token=private'
    );
    const { sendAnalytics } = await import('../google-analytics');
    history.replaceState(
      null,
      '',
      '/?utm_source=news&utm_medium=email&utm_content=a%40b.com&next=secret'
    );
    sendAnalytics();
    for (const path of [
      '/projects/secret/edit?path=a%40b.com',
      '/projects/secret/edit?path=private&q=secret#fragment',
      '/projects/private/edit',
      '/private/something',
      '/',
    ]) {
      history.pushState(null, '', path);
      sendAnalytics();
    }
    expect(events().map(([, , fields]) => fields.page_location)).toEqual([
      location.origin + '/?utm_source=news&utm_medium=email',
      location.origin + '/projects/:id/edit',
      location.origin + '/projects/:id/edit',
      location.origin + '/other',
      location.origin + '/',
    ]);
    expect(events()[0][2].page_referrer).toBe('https://news.example');
    expect(events()[1][2].page_referrer).toBe(location.origin + '/');
    expect(JSON.stringify(commands())).not.toMatch(/secret|private|fragment|b\.com|%40/);
  });

  it('counts a route once across effect replays and skips file selection changes', async () => {
    const { GoogleAnalytics } = await import('@/components/global-script/google-analytics');
    const { RouteChangePageView } =
      await import('@/components/global-script/meta-pixel/page-tracker');
    const tags = () => (
      <StrictMode>
        <GoogleAnalytics gaId={env.NEXT_PUBLIC_GA_ID} />
        <RouteChangePageView />
      </StrictMode>
    );
    window.fbq = vi.fn();
    const view = render(tags());
    // Meta already sent the initial page view from the base snippet.
    expect(window.fbq).not.toHaveBeenCalled();
    for (const path of ['/projects/private/edit?path=a', '/projects/private/edit?path=b', '/']) {
      history.pushState(null, '', path);
      view.rerender(tags());
    }
    expect(events().map(([, , fields]) => fields.page_location)).toEqual([
      location.origin + '/',
      location.origin + '/projects/:id/edit',
      location.origin + '/',
    ]);
    expect(window.fbq).toHaveBeenCalledTimes(2);
    delete window.fbq;
  });

  it('does not duplicate GA history views in the default rollout mode', async () => {
    env.NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS = false;
    const { sendAnalytics } = await import('../google-analytics');
    sendAnalytics();
    history.pushState(null, '', '/signup');
    sendAnalytics();
    expect(events()).toHaveLength(1);
    expect(commands().at(-1)).toEqual(['set', expect.objectContaining({ content_group: 'auth' })]);
  });

  it.each([
    'https://private.hostleaf.cloud:8443/page',
    'https://private.hostleaf.cloud./page',
    'https://checkout.stripe.com/c/pay/cs_test_private',
    'https://login.authkit.app/authorize?state=private',
    'android-app://private.client',
    'invalid referrer',
  ])('omits %s without losing the first interaction', async (referrer) => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer);
    const { track } = await import('../analytics');
    track('pricing_viewed');
    expect(events().map(([, name]) => name)).toEqual(['page_view', 'pricing_viewed']);
    expect(events()[0][2].page_referrer).toBe('');
    expect(JSON.stringify(commands())).not.toContain('private');
  });

  it('omits hosted-site names and clears plan context on sign out', async () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://private.hostleaf.cloud/path');
    const { setAnalyticsPlan } = await import('../google-analytics');
    const { track } = await import('../analytics');
    history.replaceState(null, '', '/projects');
    setAnalyticsPlan('standard');
    track('site_url_copied');
    setAnalyticsPlan(undefined);
    track('pricing_viewed');
    expect(events()[0][2].page_referrer).toBe('');
    expect(events()[1][2]).toMatchObject({ account_plan: 'standard' });
    expect(events()[2][2]).not.toHaveProperty('account_plan');
  });

  it('does nothing when unconfigured and tolerates broken third-party scripts', async () => {
    env.NEXT_PUBLIC_GA_ID = '';
    const { track } = await import('../analytics');
    track('site_opened');
    expect(browser.dataLayer).toBeUndefined();
    env.NEXT_PUBLIC_GA_ID = 'G-TEST';
    browser.dataLayer = [];
    Object.freeze(browser.dataLayer);
    expect(() => track('site_opened')).not.toThrow();
  });

  it('counts publishing a homepage through either method, excluding asset updates', async () => {
    const { track } = await import('../analytics');
    const batch = {
      upload_method: 'drop',
      file_count: 2,
      duration_ms: 50,
      has_zip: false,
    } as const;
    track('site_published', { ...batch, has_index: false });
    track('site_published', { ...batch, has_index: true });
    track('file_saved', { file_action: 'update', is_index: false });
    track('file_saved', { file_action: 'create', is_index: true });
    expect(
      events()
        .filter(([, name]) => name === 'homepage_published')
        .map(([, , fields]) => fields.publish_method)
    ).toEqual(['upload', 'editor']);
    expect(events()[1][2].has_index).toBe('false');
  });

  it('uses verified revenue and never counts a free checkout as a purchase', async () => {
    const { trackCheckoutStarted, trackCheckoutCompleted } = await import('../analytics');
    const checkout = {
      plan: 'pro',
      cadence: 'annual',
      transactionId: 'opaque',
      currency: 'USD',
    } as const;
    trackCheckoutStarted(checkout.plan, checkout.cadence);
    trackCheckoutCompleted({ ...checkout, value: 96 });
    trackCheckoutCompleted({ ...checkout, value: null });
    expect(events().map(([, name]) => name)).toEqual([
      'page_view',
      'checkout_started',
      'begin_checkout',
      'checkout_completed',
      'purchase',
      'checkout_completed',
    ]);
    expect(events()[4][2]).toMatchObject({
      transaction_id: 'opaque',
      currency: 'USD',
      value: 96,
      items: [{ item_id: 'pro_annual', price: 96, quantity: 1 }],
    });
  });
});

describe('OAuth outcome', () => {
  it.each(['login', 'sign_up', 'login_failed'])(
    'consumes %s once under Strict Mode and on remount',
    async (event) => {
      const { AuthEvent } = await import('@/components/global-script/auth-event');
      window.fbq = vi.fn();
      document.cookie = `${AUTH_EVENT_COOKIE}=${event}.google; Path=/`;
      const view = render(
        <StrictMode>
          <AuthEvent />
        </StrictMode>
      );
      view.unmount();
      render(<AuthEvent />);
      expect(events().map(([, name]) => name)).toEqual(['page_view', event]);
      expect(window.fbq).toHaveBeenCalledTimes(event === 'sign_up' ? 1 : 0);
      if (event !== 'login_failed') expect(events()[1][2].method).toBe('google');
      delete window.fbq;
    }
  );

  it('ignores fabricated URL flags and preserves Meta-only signup tracking', async () => {
    const { AuthEvent } = await import('@/components/global-script/auth-event');
    env.NEXT_PUBLIC_GA_ID = '';
    window.fbq = vi.fn();
    history.replaceState(null, '', '/projects?welcome=1');
    render(<AuthEvent />);
    expect(window.fbq).not.toHaveBeenCalled();
    document.cookie = `${AUTH_EVENT_COOKIE}=sign_up.github; Path=/`;
    render(<AuthEvent />);
    expect(window.fbq).toHaveBeenCalledWith('track', 'CompleteRegistration');
    expect(commands()).toHaveLength(0);
    delete window.fbq;
  });
});
