import { render } from 'react-email';
import AccessRequestedEmail from './templates/access-requested';
import ProjectSharedEmail from './templates/project-shared';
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

export type ProjectSharedEmailParams = {
  projectName: string;
  projectEmoji: string | null;
  sharedByEmail: string;
  recipientEmail: string;
  siteUrl: string;
};

export const renderProjectSharedEmail = async (params: ProjectSharedEmailParams) => {
  const element = <ProjectSharedEmail {...params} />;
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { subject: `${params.sharedByEmail} shared ${params.projectName} with you`, html, text };
};

export type AccessRequestedEmailParams = {
  projectName: string;
  projectEmoji: string | null;
  requesterEmail: string;
  manageUrl: string;
};

export const renderAccessRequestedEmail = async (params: AccessRequestedEmailParams) => {
  const element = <AccessRequestedEmail {...params} />;
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return {
    subject: `${params.requesterEmail} requested access to ${params.projectName}`,
    html,
    text,
  };
};
