import { describe, expect, it } from 'vitest';
import { objectPath, safeNextPath, subdomainLabel } from '../paths';

describe('subdomainLabel', () => {
  it('extracts the first label when constrained to a domain', () => {
    expect(subdomainLabel('previews.hostleaf.cloud', 'shop.previews.hostleaf.cloud')).toBe('shop');
  });
  it('lowercases the label', () => {
    expect(subdomainLabel('previews.hostleaf.cloud', 'ABC123.previews.hostleaf.cloud')).toBe(
      'abc123'
    );
  });
  it('rejects the bare apex (no label)', () => {
    expect(subdomainLabel('previews.hostleaf.cloud', 'previews.hostleaf.cloud')).toBeNull();
  });
  it('rejects a host on the wrong domain', () => {
    expect(subdomainLabel('previews.hostleaf.cloud', 'shop.example.com')).toBeNull();
  });
  it('accepts any first label when no domain is set (local)', () => {
    expect(subdomainLabel(undefined, 'test.localhost')).toBe('test');
  });
  it('tolerates a trailing port', () => {
    expect(subdomainLabel(undefined, 'test.localhost:8787')).toBe('test');
  });
});

describe('objectPath', () => {
  it('serves index.html at the root', () => {
    expect(objectPath('abc', '/')).toBe('abc/index.html');
  });
  it('maps a normal file', () => {
    expect(objectPath('abc', '/assets/app.js')).toBe('abc/assets/app.js');
  });
  it('strips a trailing slash (only the root maps to index.html, matching Go path.Clean)', () => {
    expect(objectPath('abc', '/assets/')).toBe('abc/assets');
  });
  it('cleans traversal but stays under the prefix', () => {
    expect(objectPath('abc', '/../../../etc/passwd')).toBe('abc/etc/passwd');
  });
});

describe('safeNextPath', () => {
  it('passes through an absolute path', () => {
    expect(safeNextPath('/foo/bar')).toBe('/foo/bar');
  });
  it('rejects protocol-relative and absolute URLs', () => {
    expect(safeNextPath('//evil.com')).toBe('/');
    expect(safeNextPath('https://evil.com')).toBe('/');
    expect(safeNextPath(null)).toBe('/');
  });
});
