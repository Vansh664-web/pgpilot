import crypto from "crypto";

/** Hex HMAC-SHA256 of the raw request body, as Razorpay sends it. */
export function hmacSha256Hex(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

/**
 * Constant-time Razorpay webhook signature check.
 * Any missing input is a rejection, never a pass.
 */
export function verifyRazorpaySignature(rawBody: string, signature: string | null | undefined, secret: string | null | undefined): boolean {
  if (!rawBody || !signature || !secret) return false;
  const expected = Buffer.from(hmacSha256Hex(rawBody, secret));
  const received = Buffer.from(signature);
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}
