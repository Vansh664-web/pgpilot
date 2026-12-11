import { describe, expect, it } from "vitest";
import { hmacSha256Hex, verifyRazorpaySignature } from "@/lib/payments/signature";

const SECRET = "whsec_test_secret";
const BODY = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1" } } } });

describe("razorpay webhook signatures", () => {
  it("accepts the signature the gateway would send", () => {
    expect(verifyRazorpaySignature(BODY, hmacSha256Hex(BODY, SECRET), SECRET)).toBe(true);
  });

  it("rejects a signature made with another secret", () => {
    expect(verifyRazorpaySignature(BODY, hmacSha256Hex(BODY, "wrong"), SECRET)).toBe(false);
  });

  it("rejects a tampered body signed with the same secret", () => {
    const signature = hmacSha256Hex(BODY, SECRET);
    const tampered = BODY.replace("pay_1", "pay_2");
    expect(verifyRazorpaySignature(tampered, signature, SECRET)).toBe(false);
  });

  it("rejects a missing, empty or short signature", () => {
    expect(verifyRazorpaySignature(BODY, "", SECRET)).toBe(false);
    expect(verifyRazorpaySignature(BODY, null, SECRET)).toBe(false);
    expect(verifyRazorpaySignature(BODY, "abc", SECRET)).toBe(false);
  });

  it("rejects when the webhook secret is not configured", () => {
    expect(verifyRazorpaySignature(BODY, hmacSha256Hex(BODY, SECRET), "")).toBe(false);
    expect(verifyRazorpaySignature(BODY, hmacSha256Hex(BODY, SECRET), undefined)).toBe(false);
  });

  it("is deterministic for the same raw body", () => {
    expect(hmacSha256Hex(BODY, SECRET)).toBe(hmacSha256Hex(BODY, SECRET));
    expect(hmacSha256Hex(BODY, SECRET)).toMatch(/^[0-9a-f]{64}$/);
  });
});
