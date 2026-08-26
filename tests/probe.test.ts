import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";

import { exitCodeFor, parseTarget, probe, summarize, TargetError } from "../src/probe.ts";
import type { ProbeResult } from "../src/probe.ts";
import { formatJson, formatLine, formatSummary } from "../src/report.ts";
import { parseArgs } from "../src/cli.ts";

function listening(): Promise<net.Server> {
  return new Promise((resolve) => {
    const server = net.createServer((socket) => socket.end());
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function portOf(server: net.Server): number {
  const address = server.address();
  assert.ok(address !== null && typeof address !== "string");
  return address.port;
}

test("parseTarget splits host and port", () => {
  const target = parseTarget("  localhost:5432  ");
  assert.equal(target.host, "localhost");
  assert.equal(target.port, 5432);
  assert.equal(target.raw, "localhost:5432");
});

test("parseTarget rejects malformed input", () => {
  assert.throws(() => parseTarget(""), TargetError);
  assert.throws(() => parseTarget("localhost"), TargetError);
  assert.throws(() => parseTarget("localhost:"), TargetError);
  assert.throws(() => parseTarget(":5432"), TargetError);
  assert.throws(() => parseTarget("localhost:http"), TargetError);
  assert.throws(() => parseTarget("localhost:70000"), TargetError);
  assert.throws(() => parseTarget("bad host:5432"), TargetError);
});

test("probe reports a reachable listener", async () => {
  const server = await listening();
  try {
    const target = parseTarget(`127.0.0.1:${portOf(server)}`);
    const result = await probe(target, { timeoutMs: 1000 });
    assert.equal(result.ok, true);
    assert.equal(result.error, null);
    assert.equal(typeof result.rttMs, "number");
  } finally {
    server.close();
  }
});

test("probe reports a refused connection", async () => {
  const server = await listening();
  const port = portOf(server);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  const result = await probe(parseTarget(`127.0.0.1:${port}`), { timeoutMs: 500 });
  assert.equal(result.ok, false);
  assert.ok(result.error !== null && result.error.length > 0);
});

test("summarize averages reachable probes", () => {
  const results: ProbeResult[] = [
    { target: "a:1", host: "a", port: 1, ok: true, rttMs: 1, error: null },
    { target: "b:2", host: "b", port: 2, ok: true, rttMs: 3, error: null },
    { target: "c:3", host: "c", port: 3, ok: false, rttMs: null, error: "refused" },
  ];
  const summary = summarize(results);
  assert.equal(summary.total, 3);
  assert.equal(summary.reachable, 2);
  assert.equal(summary.unreachable, 1);
  assert.equal(summary.minRttMs, 1);
  assert.equal(summary.maxRttMs, 3);
  assert.equal(summary.avgRttMs, 2);
  assert.equal(exitCodeFor(results), 1);
  assert.equal(exitCodeFor([results[0]]), 0);
  assert.equal(exitCodeFor([]), 2);
});

test("format helpers keep output stable", () => {
  const ok: ProbeResult = {
    target: "localhost:5432",
    host: "localhost",
    port: 5432,
    ok: true,
    rttMs: 1.234,
    error: null,
  };
  assert.equal(formatLine(ok), "ok   localhost:5432 rtt=1.23ms");
  const bad: ProbeResult = { ...ok, ok: false, rttMs: null, error: "ECONNREFUSED" };
  assert.equal(formatLine(bad), "fail localhost:5432 ECONNREFUSED");
  const summary = summarize([ok, bad]);
  assert.equal(formatSummary(summary), "1/2 reachable, avg 1.23ms");
  const parsed = JSON.parse(formatJson([ok], summarize([ok])));
  assert.equal(parsed.results.length, 1);
  assert.equal(parsed.summary.reachable, 1);
});

test("parseArgs reads flags and targets", () => {
  const options = parseArgs(["localhost:5432", "--timeout", "2", "--repeat", "3", "--json"]);
  assert.deepEqual(options.targets, ["localhost:5432"]);
  assert.equal(options.timeoutMs, 2000);
  assert.equal(options.repeat, 3);
  assert.equal(options.json, true);
  assert.throws(() => parseArgs(["--timeout"]));
  assert.throws(() => parseArgs(["--nope"]));
  assert.throws(() => parseArgs(["host:1", "--repeat", "0"]));
});
