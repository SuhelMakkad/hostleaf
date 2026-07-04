import { h, render } from 'preact';
import type { CommentsApi } from './api/types';
import { App } from './app';
import { WIDGET_STYLES } from './styles';

declare global {
  interface Window {
    /** Idempotence guard — the script may get injected/loaded more than once. */
    __hostleafComments?: boolean;
  }
}

export function mountComments({ api }: { api: CommentsApi }): void {
  if (window.__hostleafComments) return;
  window.__hostleafComments = true;

  const start = () => {
    const host = document.createElement('div');
    host.setAttribute('data-hostleaf-comments', '');
    // The host lives on <html>, not <body>: frameworks that replace body
    // content can't unmount it, and body margins never offset it. Inline
    // styles beat page stylesheets (short of !important) so hostile site CSS
    // can't reposition the origin; everything else is behind the shadow root.
    host.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0;z-index:2147483000;';
    document.documentElement.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = WIDGET_STYLES;
    shadow.appendChild(style);
    const container = document.createElement('div');
    shadow.appendChild(container);
    render(h(App, { api, host }), container);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
