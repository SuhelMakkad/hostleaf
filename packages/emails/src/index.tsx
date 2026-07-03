import { render } from 'react-email';
import WelcomeEmail from './templates/welcome';
import { PRODUCT_NAME } from './utils/theme';

export type WelcomeEmailParams = {
  recipientName: string;
  dashboardUrl: string;
};

// Named exports only: the react-email preview CLI treats default-exporting
// .tsx files under src/ as templates, and this module must not show up there.
export const renderWelcomeEmail = async (params: WelcomeEmailParams) => {
  const element = <WelcomeEmail {...params} />;
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { subject: `Welcome to ${PRODUCT_NAME}`, html, text };
};
