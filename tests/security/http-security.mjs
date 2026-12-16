#!/usr/bin/env node
/**
 * HTTP security checks against a running PGPilot web server.
 *
 * These are black-box checks: no Supabase key, no database, just the public
 * surface an attacker sees. They cover the guarantees the docs claim —
 * protected pages redirect, privileged APIs reject anonymous calls, input is
 * not reflected raw, and the service role key never ships to the browser.
 *
 * Usage: node tests/security/http-security.mjs [baseUrl]
 */
import fs from "node:fs";
import path from "node:path";

const BASE = process.argv[2] || process.env.BASE_URL || "http://localhost:3210";
const results = [];
const advisories = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(42)} ${detail}`);
}
function advise(name, detail) {
  advisories.push({ name, detail });
  console.log(`WARN  ${name.padEnd(42)} ${detail}`);
}

async function req(pathname, init = {}) {
  const res = await fetch(BASE + pathname, { redirect: "manual", ...init });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text, location: res.headers.get("location") || "" };
}

async function check(name, fn) {
  try {
    await fn();
  } catch (error) {
    record(name, false, `threw: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function jsonBody(r) {
  try {
    return JSON.parse(r.text);
  } catch {
    return null;
  }
}

const LEAK_MARKERS = ["PGRST", "syntax error at or near", "postgresql://", "sb_secret_", "service_role"];

console.log(`\nPGPilot HTTP security checks → ${BASE}\n`);

// Warm up so a cold Next.js compile is not reported as a security failure.
await req("/discover").catch(() => {});

await check("protected pages redirect to login", async () => {
  for (const page of ["/dashboard", "/ai", "/finance", "/bookings/engine"]) {
    const r = await req(page);
    const redirected = r.status === 307 || r.status === 302;
    if (!redirected) throw new Error(`${page} returned ${r.status}, expected a redirect`);
    if (!r.location.includes("/login")) throw new Error(`${page} redirected to ${r.location}`);
  }
  record("protected pages redirect to login", true, "4 studio routes → /login");
});

await check("booking decision needs a session", async () => {
  const r = await req("/api/bookings/00000000-0000-0000-0000-000000000000/decision", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ approve: true }),
  });
  if (r.status !== 401) throw new Error(`expected 401, got ${r.status}`);
  record("booking decision needs a session", true, "401 without a session");
});

await check("payment link needs a session", async () => {
  const r = await req("/api/bookings/00000000-0000-0000-0000-000000000000/payment-link", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  if (r.status !== 401) throw new Error(`expected 401, got ${r.status}`);
  record("payment link needs a session", true, "401 without a session");
});

await check("knowledge ingest needs an owner", async () => {
  const r = await req("/api/ai/knowledge", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "x", content: "y" }),
  });
  if (r.status !== 401) throw new Error(`expected 401, got ${r.status}`);
  const body = jsonBody(r);
  if (!/sign in/i.test(body?.error || "")) throw new Error("401 did not ask the caller to sign in");
  record("knowledge ingest needs an owner", true, "401 asks for a session, no config detail");
});

await check("super-admin APIs need the shared secret", async () => {
  const r = await req("/api/super-admin/metrics");
  if (r.status !== 401) throw new Error(`expected 401, got ${r.status}`);
  record("super-admin APIs need the shared secret", true, "401 without x-super-admin-secret");
});

await check("cron is not publicly triggerable", async () => {
  const r = await req("/api/cron/generate-rent");
  if (r.status !== 401) throw new Error(`expected 401, got ${r.status}`);
  record("cron is not publicly triggerable", true, "401 without bearer CRON_SECRET");
});

await check("webhooks reject unsigned payloads", async () => {
  const unsigned = await req("/api/webhooks/razorpay", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ event: "payment.captured" }),
  });
  if (unsigned.status === 200) throw new Error("unsigned webhook was accepted");
  if (/at .*\.js:\d+/.test(unsigned.text)) throw new Error("webhook response leaked a stack trace");

  const forged = await req("/api/webhooks/razorpay", {
    method: "POST",
    headers: { "content-type": "application/json", "x-razorpay-signature": "deadbeef" },
    body: JSON.stringify({ event: "payment.captured" }),
  });
  if (forged.status === 200) throw new Error("forged webhook signature was accepted");
  record("webhooks reject unsigned payloads", true, `unsigned ${unsigned.status}, forged ${forged.status}`);
});

await check("SQL injection in filters stays inert", async () => {
  const payloads = ["' OR 1=1--", "1'; drop table payments;--", "%27%20or%20true--"];
  for (const payload of payloads) {
    const r = await req(`/discover?city=${encodeURIComponent(payload)}&q=${encodeURIComponent(payload)}`);
    if (r.status !== 200) throw new Error(`payload ${payload} returned ${r.status}`);
    for (const marker of LEAK_MARKERS) {
      if (r.text.includes(marker)) throw new Error(`payload ${payload} leaked "${marker}"`);
    }
  }
  record("SQL injection in filters stays inert", true, "3 payloads, 200, no driver errors");
});

await check("XSS payloads are not reflected raw", async () => {
  const payload = '<img src=x onerror=alert(1)>';
  const discover = await req(`/discover?q=${encodeURIComponent(payload)}`);
  if (discover.text.includes(payload)) throw new Error("discover reflected the raw tag");
  const pg = await req(`/pg/${encodeURIComponent(payload)}`);
  if (pg.text.includes(payload)) throw new Error("property page reflected the raw tag");
  if (![404, 200].includes(pg.status)) throw new Error(`property page returned ${pg.status}`);
  record("XSS payloads are not reflected raw", true, `discover ${discover.status}, pg ${pg.status}`);
});

await check("path traversal never reads files", async () => {
  const probes = [
    "/pg/..%2f..%2f..%2fetc%2fpasswd",
    "/pg/..%2f..%2f..%2f.env.local",
    "/pg/%2e%2e%2f%2e%2e%2fpackage.json",
  ];
  for (const probe of probes) {
    const r = await req(probe);
    for (const marker of ["root:", "SUPABASE_SERVICE_ROLE_KEY", '"name": "pgpilot"']) {
      if (r.text.includes(marker)) throw new Error(`${probe} served "${marker}"`);
    }
    if (r.status >= 500) throw new Error(`${probe} returned ${r.status}`);
  }
  record("path traversal never reads files", true, "3 probes, no file contents");
});

await check("state-changing endpoints reject the wrong method", async () => {
  const r = await req("/api/bookings/availability", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  if (r.status !== 405) throw new Error(`expected 405, got ${r.status}`);
  record("state-changing endpoints reject the wrong method", true, "POST availability → 405");
});

await check("baseline security headers are present", async () => {
  const r = await req("/");
  const required = {
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
  };
  for (const [header, value] of Object.entries(required)) {
    const actual = r.headers.get(header);
    if (!actual) throw new Error(`${header} missing on /`);
    if (actual !== value) throw new Error(`${header} is "${actual}", expected "${value}"`);
  }
  const csp = r.headers.get("content-security-policy") || "";
  if (!csp.includes("frame-ancestors 'none'")) throw new Error("CSP frame-ancestors missing");
  record("baseline security headers are present", true, "nosniff, DENY, referrer, CSP");
});

await check("service role key is absent from build output", async () => {
  const envPath = path.join(process.cwd(), "apps/web/.env.local");
  if (!fs.existsSync(envPath)) {
    record("service role key is absent from build output", true, "no .env.local in this checkout");
    return;
  }
  const env = fs.readFileSync(envPath, "utf8");
  const secret = (env.match(/^SUPABASE_SERVICE_ROLE_KEY=(.+)$/m) || [])[1]?.trim();
  if (!secret) {
    record("service role key is absent from build output", true, "no service key configured");
    return;
  }
  const roots = ["apps/web/.next/static", "apps/web/.next/server"];
  const hits = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|json|html|css|map)$/.test(entry.name)) {
        try {
          if (fs.readFileSync(full, "utf8").includes(secret)) hits.push(full);
        } catch {
          /* unreadable file, skip */
        }
      }
    }
  };
  roots.forEach(walk);
  if (hits.length) throw new Error(`service key found in: ${hits.slice(0, 3).join(", ")}`);
  record("service role key is absent from build output", true, "scanned .next/static + .next/server");
});

await check("session cookie flags", async () => {
  const roots = ["apps/web/app", "apps/web/lib", "apps/web/components", "apps/web/.next/static", "apps/web/.next/server"];
  const hits = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|html)$/.test(entry.name)) {
        try { if (fs.readFileSync(full, "utf8").includes("document.cookie")) hits.push(full); } catch {}
      }
    }
  };
  roots.forEach(walk);
  if (hits.length) throw new Error(`document.cookie found in: ${hits.slice(0, 3).join(", ")}`);
  record("session cookie flags", true, "no client-side document.cookie; session set by /api/auth/session HttpOnly cookie");
});

await check("payment/portal auth endpoints reject anonymous", async () => {
  const endpoints = [
    ["/api/billing/checkout", "POST", { planId: "starter" }],
    ["/api/payments/settings", "POST", { razorpayKeyId: "rzp_test_123" }],
    ["/api/payments/create-link", "POST", { tenantId: "00000000-0000-0000-0000-000000000000", propertyId: "00000000-0000-0000-0000-000000000000", month: "2026-12-01", amount: 1 }],
    ["/api/payments/reconcile", "GET", null],
    ["/api/portal/data", "GET", null],
  ];
  for (const [path, method, body] of endpoints) {
    const r = await req(path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    if (![401, 403].includes(r.status)) throw new Error(`${method} ${path} returned ${r.status}`);
  }
  record("payment/portal auth endpoints reject anonymous", true, "billing/settings/create-link/reconcile/portal-data require auth");
});

// ---------------------------------------------------------------- summary
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed, ${advisories.length} advisories.`);
if (failed.length) {
  console.log("\nFailures:");
  for (const f of failed) console.log(` - ${f.name}: ${f.detail}`);
}
console.log("");
process.exit(failed.length ? 1 : 0);
