import { GoogleAnalytics } from '@next/third-parties/google';
import { MetaPixel } from '@/components/global-script/meta-pixel';
import { env } from '@/utils/env';

export const GlobalScript = () => {
  return (
    <>
      {env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={env.NEXT_PUBLIC_GA_ID} />}
      {env.NEXT_PUBLIC_META_PIXEL_ID && <MetaPixel pixelId={env.NEXT_PUBLIC_META_PIXEL_ID} />}
    </>
  );
};
