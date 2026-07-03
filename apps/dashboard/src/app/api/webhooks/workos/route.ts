import { workos } from '@/server/auth';
import { sendWelcomeEmail } from '@/server/features/email';
import { env } from '@/utils/env';

// Node runtime: we need the raw request body (req.text()) to verify the
// WorkOS signature (HMAC over the exact payload bytes).
export const runtime = 'nodejs';

/**
 * WorkOS webhook. Verifies the signature against WORKOS_WEBHOOK_SECRET, then
 * sends the welcome email on `user.created`. The send is best-effort: a
 * verified event is always acked with 200, because a WorkOS retry would not
 * fix a render/SES failure and could double-send.
 */
export async function POST(req: Request) {
  if (!env.WORKOS_WEBHOOK_SECRET) {
    return Response.json({ error: 'WorkOS webhooks not configured.' }, { status: 503 });
  }

  const sigHeader = req.headers.get('workos-signature');
  if (!sigHeader) {
    return Response.json({ error: 'Missing workos-signature.' }, { status: 400 });
  }

  // Raw body: constructEvent HMACs the payload string, so it must byte-match
  // what WorkOS signed (mirrors the Stripe route).
  const payload = await req.text();
  let event: Awaited<ReturnType<typeof workos.webhooks.constructEvent>>;
  try {
    event = await workos.webhooks.constructEvent({
      payload,
      sigHeader,
      secret: env.WORKOS_WEBHOOK_SECRET,
    });
  } catch (err) {
    console.error('[workos webhook] signature verification failed', err);
    return Response.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  if (event.event === 'user.created') {
    try {
      await sendWelcomeEmail({ to: event.data.email, name: event.data.firstName });
    } catch (err) {
      console.error('[workos webhook] welcome email failed', err);
    }
  }

  return Response.json({ received: true });
}
