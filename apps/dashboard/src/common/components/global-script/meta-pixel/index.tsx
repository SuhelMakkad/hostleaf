import { RouteChangePageView } from './page-tracker';

/**
 * Meta (Facebook) Pixel. The base snippet is a plain inline script (same
 * pattern as ColorThemeScript) so the `fbq` queueing stub is in the initial
 * HTML and exists before hydration — events fired from early effects (e.g.
 * the `?welcome=1` signup flow) queue instead of dropping. Only the stub runs
 * inline; the fbevents.js download stays async.
 */
export const MetaPixel = ({ pixelId }: { pixelId: string }) => (
  <>
    <script
      dangerouslySetInnerHTML={{
        __html: `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window,document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${pixelId}');
fbq('track', 'PageView');`,
      }}
    />
    <RouteChangePageView />
  </>
);
