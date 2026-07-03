import 'server-only';
import { renderWelcomeEmail } from '@workspace/emails';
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
