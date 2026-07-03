import 'server-only';
import { SendEmailCommand, SESClient } from '@aws-sdk/client-ses';
import { env } from '@/utils/env';

// Redact recipient addresses for log lines so PII does not land in platform
// logs. "alice@example.com" → "a***@example.com"; strings without "@" are
// fully redacted to avoid leaking partial inputs from misconfigured callers.
const redactEmail = (address: string): string => {
  const at = address.indexOf('@');
  if (at <= 0) return '***';
  return `${address[0]}***@${address.slice(at + 1)}`;
};

let cachedClient: SESClient | null = null;

const ses = (): SESClient =>
  (cachedClient ??= new SESClient({
    region: env.SES_REGION ?? process.env.AWS_REGION,
    endpoint: env.SES_ENDPOINT,
    // Credentials resolve via the SDK default provider chain
    // (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY runtime env vars).
  }));

export type SendEmailParams = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export const sendEmail = async (params: SendEmailParams): Promise<void> => {
  // Without a verified sender every SES call would reject. Log the attempt
  // instead so environments without SES configured stay quiet.
  if (!env.SES_FROM_EMAIL) {
    console.info(`[email] skip → no SES_FROM_EMAIL configured (to=${redactEmail(params.to)})`);
    return;
  }

  try {
    await ses().send(
      new SendEmailCommand({
        Source: env.SES_FROM_EMAIL,
        Destination: { ToAddresses: [params.to] },
        Message: {
          Subject: { Charset: 'UTF-8', Data: params.subject },
          Body: {
            Html: { Charset: 'UTF-8', Data: params.html },
            Text: { Charset: 'UTF-8', Data: params.text },
          },
        },
      })
    );
  } catch (err) {
    // Email is best-effort: never break the caller's flow on SES failure.
    console.error(`[email] sendEmail failed → to=${redactEmail(params.to)}`, err);
  }
};
