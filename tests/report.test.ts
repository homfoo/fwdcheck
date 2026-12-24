import test from "node:test";
import assert from "node:assert/strict";

import { summarize } from "../src/probe.ts";
import type { ProbeResult } from "../src/probe.ts";
import { formatJson, formatLine, formatSummary } from "../src/report.ts";

test("formatSummary handles an empty result set", () => {
  assert.equal(formatSummary(summarize([])), "0/0 reachable, avg n/a");
});

test("formatLine reports unknown errors without crashing", () => {
  const result: ProbeResult = {
    target: "db.local:5432",
    host: "db.local",
    port: 5432,
    ok: false,
    rttMs: null,
    error: null,
  };
  assert.equal(formatLine(result), "fail db.local:5432 unknown error");
});

test("formatJson keeps the summary beside the results", () => {
  const ok: ProbeResult = {
    target: "db.local:5432",
    host: "db.local",
    port: 5432,
    ok: true,
    rttMs: 4.5,
    error: null,
  };
  const payload = JSON.parse(formatJson([ok], summarize([ok])));
  assert.equal(payload.results[0].target, "db.local:5432");
  assert.equal(payload.summary.avgRttMs, 4.5);
  assert.equal(payload.summary.unreachable, 0);
});
