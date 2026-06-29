import { describe, expect, it } from 'vitest';
import { requestScheme } from '../index';

function req(headers: Record<string, string> = {}): Request {
  return new Request('https://example.com', { headers });
}

describe('requestScheme', () => {
  it('derives the scheme from the request URL on a production host', () => {
    const url = new URL('https://shop.previews.hostleaf.cloud/');
    expect(requestScheme(req(), url)).toBe('https');
  });

  it('ignores a spoofed X-Forwarded-Proto on a production host', () => {
    const url = new URL('https://shop.previews.hostleaf.cloud/');
    expect(requestScheme(req({ 'x-forwarded-proto': 'http' }), url)).toBe('https');
  });

  it('honors X-Forwarded-Proto only for local-dev hosts', () => {
    const url = new URL('http://test.localhost:8787/');
    expect(requestScheme(req({ 'x-forwarded-proto': 'https' }), url)).toBe('https');
  });

  it('falls back to the URL scheme locally when no header is set', () => {
    const url = new URL('http://localhost:8787/');
    expect(requestScheme(req(), url)).toBe('http');
  });
});
