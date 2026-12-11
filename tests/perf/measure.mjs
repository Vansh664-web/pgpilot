#!/usr/bin/env node
/**
 * Warm-path latency for the pages and APIs a visitor hits first.
 *
 * Development mode with on-demand compilation is not a production benchmark;
 * the numbers show relative cost and catch accidental N+1 style regressions
 * (a page that suddenly takes 8s warm). Run against a built server for real
 * numbers: next build && next start -p 3210.
 *
 * Usage: node tests/perf/measure.mjs [baseUrl]
 */
const BASE = process.argv[2] || process.env.BASE_URL || "http://localhost:3210";
const RUNS = 5;

const targets = [
  { name: "home", path: "/" },
  { name: "discover", path: "/discover" },
  { name: "pg detail", path: "/pg/sunrise-pg-agra" },
  { name: "owner login", path: "/login" },
  { name: "tenant login", path: "/portal/login" },
  {
    name: "ai marketplace search",
    path: "/api/ai/search",
    init: {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "double sharing PG in Agra under 7000 with food" }),
    },
    budget: 8000,
  },
  { name: "booking availability (400)", path: "/api/bookings/availability", budget: 500 },
];

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

async function timed(target) {
  const started = performance.now();
  const res = await fetch(BASE + target.path, { redirect: "manual", ...(target.init || {}) });
  const body = await res.text();
  return { ms: performance.now() - started, status: res.status, bytes: Buffer.byteLength(body) };
}

console.log(`\nPGPilot warm latency — ${BASE}, ${RUNS} runs each\n`);
console.log("route".padEnd(28), "status".padEnd(7), "p50".padEnd(9), "p95".padEnd(9), "size");

let failures = 0;
for (const target of targets) {
  await timed(target); // warm-up: compiles the route in dev
  const samples = [];
  let last;
  for (let i = 0; i < RUNS; i++) {
    last = await timed(target);
    samples.push(last.ms);
  }
  const p50 = percentile(samples, 50);
  const p95 = percentile(samples, 95);
  const budget = target.budget ?? 3000;
  const ok = p50 <= budget && last.status < 500;
  if (!ok) failures++;
  console.log(
    target.name.padEnd(28),
    String(last.status).padEnd(7),
    `${p50.toFixed(0)}ms`.padEnd(9),
    `${p95.toFixed(0)}ms`.padEnd(9),
    `${(last.bytes / 1024).toFixed(0)}KB`,
    ok ? "" : `  ← over budget (${budget}ms)`
  );
}

console.log(`\n${targets.length - failures}/${targets.length} within budget.`);
process.exit(failures ? 1 : 0);
