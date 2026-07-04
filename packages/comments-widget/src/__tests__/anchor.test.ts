// jsdom has no layout engine, so geometry (getBoundingClientRect /
// getClientRects / elementsFromPoint) is stubbed per-test; selector generation
// and resolution run against the real DOM tree.
import { afterEach, describe, expect, it } from 'vitest';
import { buildSelector, captureAnchorAt, resolveAnchor } from '../anchor';
import type { CommentAnchor } from '../types';

function setBody(html: string): void {
  document.body.innerHTML = html;
}

function anchorWith(overrides: Partial<CommentAnchor>): CommentAnchor {
  return {
    v: 1,
    selector: 'body',
    xPct: 50,
    yPct: 50,
    pageXPct: 10,
    pageYPx: 100,
    ...overrides,
  };
}

const rect = (x: number, y: number, width: number, height: number): DOMRect =>
  ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height }) as DOMRect;

afterEach(() => {
  document.body.innerHTML = '';
});

describe('buildSelector', () => {
  it('uses a unique id and stops there', () => {
    setBody('<main><section id="hero"><h1>Title</h1></section></main>');
    const h1 = document.querySelector('h1')!;
    expect(buildSelector(h1)).toBe('#hero > h1:nth-of-type(1)');
    expect(buildSelector(document.getElementById('hero')!)).toBe('#hero');
  });

  it('escapes weird ids', () => {
    setBody('<div id="a:b.c"><span>x</span></div>');
    const el = document.querySelector('span')!;
    const selector = buildSelector(el);
    expect(document.querySelector(selector)).toBe(el);
  });

  it('does not trust duplicated ids', () => {
    setBody('<div id="dup"><em>first</em></div><div id="dup"><em>second</em></div>');
    const second = document.querySelectorAll('em')[1]!;
    const selector = buildSelector(second);
    expect(selector).not.toContain('#dup');
    expect(document.querySelector(selector)).toBe(second);
  });

  it('prefers data attributes over nth-of-type', () => {
    setBody('<div class="card" data-testid="pricing"><p>a</p></div>');
    const selector = buildSelector(document.querySelector('p')!);
    expect(selector).toContain('[data-testid="pricing"]');
  });

  it('escapes quotes in data attribute values', () => {
    setBody('<div data-id=\'say "hi"\'><p>a</p></div>');
    const p = document.querySelector('p')!;
    expect(document.querySelector(buildSelector(p))).toBe(p);
  });

  it('disambiguates same-tag siblings with nth-of-type', () => {
    setBody('<ul><li>one</li><li>two</li><li>three</li></ul>');
    const items = document.querySelectorAll('li');
    expect(buildSelector(items[1]!)).toContain('li:nth-of-type(2)');
    expect(document.querySelector(buildSelector(items[2]!))).toBe(items[2]);
  });

  it('round-trips every element on a busy page', () => {
    setBody(`
      <header id="top"><nav><a href="#">home</a><a href="#">docs</a></nav></header>
      <div class="cards">
        <div class="card"><h3>a</h3><p>x</p></div>
        <div class="card"><h3>b</h3><p>y</p></div>
        <div class="card" data-testid="c"><h3>c</h3><p>z</p></div>
      </div>
      <footer><small>fin</small></footer>
    `);
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const selector = buildSelector(el);
      expect(document.querySelectorAll(selector).length, selector).toBe(1);
      expect(document.querySelector(selector), selector).toBe(el);
    }
  });

  it('maps body/documentElement to body', () => {
    expect(buildSelector(document.body)).toBe('body');
    expect(buildSelector(document.documentElement)).toBe('body');
  });
});

describe('resolveAnchor', () => {
  it('positions within the element box when the selector resolves', () => {
    setBody('<div id="target">hi</div>');
    const el = document.getElementById('target')!;
    el.getClientRects = () => [rect(100, 200, 400, 100)] as unknown as DOMRectList;
    el.getBoundingClientRect = () => rect(100, 200, 400, 100);

    const pin = resolveAnchor(anchorWith({ selector: '#target', xPct: 25, yPct: 50 }));
    expect(pin).toEqual({ x: 100 + 0.25 * 400, y: 200 + 0.5 * 100, approximate: false });
  });

  it('falls back to page coordinates when the element is gone', () => {
    setBody('<div>nothing to see</div>');
    Object.defineProperty(document.documentElement, 'scrollWidth', {
      value: 1000,
      configurable: true,
    });
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      value: 5000,
      configurable: true,
    });

    const pin = resolveAnchor(anchorWith({ selector: '#gone', pageXPct: 10, pageYPx: 400 }));
    expect(pin).toEqual({ x: 100, y: 400, approximate: true });
  });

  it('clamps the fallback to the document and survives malformed selectors', () => {
    Object.defineProperty(document.documentElement, 'scrollWidth', {
      value: 1000,
      configurable: true,
    });
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      value: 300,
      configurable: true,
    });

    const pin = resolveAnchor(anchorWith({ selector: '##not-a-selector', pageYPx: 99999 }));
    expect(pin.approximate).toBe(true);
    expect(pin.y).toBe(300);
  });

  it('treats an unrendered element (display:none) as a miss', () => {
    setBody('<div id="hidden">hi</div>');
    const el = document.getElementById('hidden')!;
    el.getClientRects = () => [] as unknown as DOMRectList;

    const pin = resolveAnchor(anchorWith({ selector: '#hidden' }));
    expect(pin.approximate).toBe(true);
  });
});

describe('captureAnchorAt', () => {
  it('skips the widget host and captures the page element underneath', () => {
    setBody('<section id="content"><p>text here</p></section>');
    const host = document.createElement('div');
    document.documentElement.appendChild(host);
    const p = document.querySelector('p')!;
    p.getBoundingClientRect = () => rect(100, 100, 200, 50);
    document.elementsFromPoint = () => [host, p, document.body, document.documentElement];

    const anchor = captureAnchorAt(150, 125, host)!;
    expect(anchor.selector).toBe('#content > p:nth-of-type(1)');
    expect(anchor.xPct).toBe(25);
    expect(anchor.yPct).toBe(50);
    expect(anchor.textHint).toBe('text here');
    host.remove();
  });

  it('anchors to body when nothing else is under the pointer', () => {
    const host = document.createElement('div');
    document.documentElement.appendChild(host);
    document.elementsFromPoint = () => [host, document.documentElement];

    const anchor = captureAnchorAt(10, 10, host)!;
    expect(anchor.selector).toBe('body');
    host.remove();
  });
});
