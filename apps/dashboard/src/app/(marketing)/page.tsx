import { LandingPage } from '@/modules/marketing';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({
  title: 'Hostleaf — Share static sites with a link',
  description:
    'Drop an HTML file or folder and Hostleaf gives your team a shareable URL in seconds. Public, private, or invite-only.',
});

export default LandingPage;
