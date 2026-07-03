import 'server-only';
import {
  renderAccessRequestedEmail,
  renderProjectSharedEmail,
  renderWelcomeEmail,
} from '@workspace/emails';
import { routes } from '@/constants/routes';
import { env } from '@/utils/env';
import { sendEmail } from './ses';

/** Signup welcome email (WorkOS user.created webhook). Best-effort. */
export async function sendWelcomeEmail(params: { to: string; name: string | null }) {
  const name = params.name?.trim();
  const { subject, html, text } = await renderWelcomeEmail({
    recipientName: name || 'there',
    dashboardUrl: `${env.APP_URL.replace(/\/$/, '')}${routes.home}`,
  });
  await sendEmail({ to: params.to, subject, html, text });
}

/** Notifies the shared-with address when a site is shared. Best-effort. */
export async function sendProjectSharedEmail(params: {
  to: string;
  sharedByEmail: string;
  projectName: string;
  projectEmoji: string | null;
  siteUrl: string;
}) {
  try {
    const { subject, html, text } = await renderProjectSharedEmail({
      projectName: params.projectName,
      projectEmoji: params.projectEmoji,
      sharedByEmail: params.sharedByEmail,
      recipientEmail: params.to,
      siteUrl: params.siteUrl,
    });
    await sendEmail({ to: params.to, subject, html, text });
  } catch (err) {
    // Unlike the webhook-driven welcome email, a failure here must never
    // surface — the share mutation itself has already succeeded.
    console.error('[email] sendProjectSharedEmail failed', err);
  }
}

/** Notifies the project owner that someone requested access. Best-effort. */
export async function sendAccessRequestedEmail(params: {
  to: string; // owner's email (projects.owner)
  requesterEmail: string; // lowercased
  projectId: string;
  projectName: string;
  projectEmoji: string | null;
}) {
  try {
    // Land on the requests page pre-filtered to this project.
    const manageUrl = `${env.APP_URL.replace(/\/$/, '')}${routes.requests}?project=${encodeURIComponent(params.projectId)}`;
    const { subject, html, text } = await renderAccessRequestedEmail({
      projectName: params.projectName,
      projectEmoji: params.projectEmoji,
      requesterEmail: params.requesterEmail,
      manageUrl,
    });
    await sendEmail({ to: params.to, subject, html, text });
  } catch (err) {
    console.error('[email] sendAccessRequestedEmail failed', err);
  }
}
