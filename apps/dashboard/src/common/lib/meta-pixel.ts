import { env } from '@/utils/env';

/**
 * Meta Pixel standard events we send; extend the union as the taxonomy grows.
 * https://developers.facebook.com/docs/meta-pixel/reference
 */
type MetaPixelEvent = 'PageView' | 'CompleteRegistration';

declare global {
  interface Window {
    fbq?: (command: 'track', event: MetaPixelEvent) => void;
  }
}

/**
 * Safe to call unconditionally: no-ops when the pixel isn't configured. Calls
 * made before fbevents.js finishes loading are queued by the inline stub in
 * `MetaPixel`, so events fired from early effects aren't dropped.
 */
export function metaPixelTrack(event: MetaPixelEvent): void {
  if (!env.NEXT_PUBLIC_META_PIXEL_ID) return;

  window.fbq?.('track', event);
}
