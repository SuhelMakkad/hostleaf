// The reference stays in the checkout tab, never in the return URL, page
// referrer or GA payload. Storage failures must not block a Stripe redirect.
const key = 'hostleaf:pending-checkout';

export function rememberCheckout(sessionId: string) {
  try {
    sessionStorage.setItem(key, sessionId);
  } catch {
    // Without storage we cannot attribute this return.
  }
}

export function takeCheckout() {
  try {
    const sessionId = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return sessionId;
  } catch {
    return null;
  }
}
