import type { CommentAnchor } from './types';

// Anchoring: turn a click into a durable description of "where on the page"
// (capture), and turn that description back into document coordinates on a
// later visit (resolve). Selectors break when sites redeploy — every anchor
// carries page-level fallback coordinates so a pin never disappears, it just
// degrades to "approximate".

/** Attributes that make stabler selector segments than nth-of-type. */
const ANCHOR_ATTRS = ['data-testid', 'data-id', 'data-section'] as const;

/** Max ancestor segments before giving up on uniqueness. */
const MAX_DEPTH = 10;

const TEXT_HINT_LENGTH = 40;

export interface ResolvedPin {
  /** Document (not viewport) coordinates. */
  x: number;
  y: number;
  /** True when the selector no longer resolved and fallback coords were used. */
  approximate: boolean;
}

// `CSS.escape` is missing in some DOM environments (jsdom); fall back to a
// conservative escape of non-identifier characters.
const cssEscape: (value: string) => string =
  typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? (value) => CSS.escape(value)
    : (value) => value.replace(/([^a-zA-Z0-9_¡-￿-])/g, '\\$1');

/**
 * Build a CSS path for an element, walking toward `body`. The path stops early
 * only when it is BOTH unique and anchored by a distinctive segment (a unique
 * `#id`, which pins the whole path, or a `data-*` attribute) — a merely-unique
 * `tag:nth-of-type(k)` is not enough, because a later DOM change could silently
 * rebind it to a different element. Undistinguished content gets the exact
 * nth-of-type path from `body`, which on structural change fails loudly into
 * the anchor's fallback coordinates instead.
 */
export function buildSelector(el: Element): string {
  const doc = el.ownerDocument;
  if (el === doc.body || el === doc.documentElement) return 'body';

  const segments: string[] = [];
  let node: Element | null = el;
  while (node && node !== doc.body && node !== doc.documentElement && segments.length < MAX_DEPTH) {
    if (node.id) {
      const idSelector = `#${cssEscape(node.id)}`;
      if (doc.querySelectorAll(idSelector).length === 1) {
        return [idSelector, ...segments].join(' > ');
      }
    }
    const { segment, distinctive } = segmentFor(node);
    segments.unshift(segment);
    if (distinctive && doc.querySelectorAll(segments.join(' > ')).length === 1) {
      return segments.join(' > ');
    }
    node = node.parentElement;
  }
  if (segments.length === 0) return 'body';
  // Walked all the way up: anchor the path to body so it is exact — an
  // unanchored `div:nth-of-type(1) > …` would match at any tree depth. When
  // the depth cap stopped the walk mid-tree the path stays unanchored
  // (possibly ambiguous; resolution takes the first match).
  return node === doc.body || node === doc.documentElement
    ? ['body', ...segments].join(' > ')
    : segments.join(' > ');
}

function segmentFor(el: Element): { segment: string; distinctive: boolean } {
  for (const attr of ANCHOR_ATTRS) {
    const value = el.getAttribute(attr);
    if (value) {
      const segment = `${el.tagName.toLowerCase()}[${attr}="${value.replace(/["\\]/g, '\\$&')}"]`;
      return { segment, distinctive: true };
    }
  }
  // nth-of-type is 1-based among same-tag siblings.
  let index = 1;
  for (let sib = el.previousElementSibling; sib; sib = sib.previousElementSibling) {
    if (sib.tagName === el.tagName) index++;
  }
  return { segment: `${el.tagName.toLowerCase()}:nth-of-type(${index})`, distinctive: false };
}

/**
 * Capture an anchor from a click at viewport coordinates. `exclude` is the
 * widget's own host element — `elementsFromPoint` reports it (shadow content
 * collapses to its host), and pins must anchor to the page underneath.
 * Returns null only when the document has no body yet.
 */
export function captureAnchorAt(
  clientX: number,
  clientY: number,
  exclude: Element
): CommentAnchor | null {
  const candidates = document.elementsFromPoint(clientX, clientY);
  const target =
    candidates.find(
      (el) => el !== exclude && !exclude.contains(el) && el !== document.documentElement
    ) ??
    document.body ??
    null;
  if (!target) return null;

  const rect = target.getBoundingClientRect();
  const de = document.documentElement;
  const textHint = (target.textContent ?? '').trim().slice(0, TEXT_HINT_LENGTH);
  return {
    v: 1,
    selector: buildSelector(target),
    xPct: rect.width > 0 ? ((clientX - rect.left) / rect.width) * 100 : 0,
    yPct: rect.height > 0 ? ((clientY - rect.top) / rect.height) * 100 : 0,
    pageXPct: de.scrollWidth > 0 ? ((clientX + window.scrollX) / de.scrollWidth) * 100 : 0,
    pageYPx: clientY + window.scrollY,
    ...(textHint ? { textHint } : {}),
  };
}

/**
 * Resolve an anchor to document coordinates. Stored selectors may be malformed
 * (querySelector throws on bad syntax but never executes anything) and elements
 * may be gone or unrendered — both degrade to the fallback coordinates.
 */
export function resolveAnchor(anchor: CommentAnchor): ResolvedPin {
  let el: Element | null = null;
  try {
    el = document.querySelector(anchor.selector);
  } catch {
    el = null;
  }

  if (el && el.getClientRects().length > 0) {
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + window.scrollX + (rect.width * anchor.xPct) / 100,
      y: rect.top + window.scrollY + (rect.height * anchor.yPct) / 100,
      approximate: false,
    };
  }

  const de = document.documentElement;
  return {
    x: Math.min((de.scrollWidth * anchor.pageXPct) / 100, de.scrollWidth),
    y: Math.min(anchor.pageYPx, de.scrollHeight),
    approximate: true,
  };
}
