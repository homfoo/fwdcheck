import type { ProbeResult, Summary } from "./probe.ts";

export function formatLine(result: ProbeResult): string {
  if (result.ok) {
    const rtt = result.rttMs === null ? "?" : result.rttMs.toFixed(2);
    return `ok   ${result.target} rtt=${rtt}ms`;
  }
  return `fail ${result.target} ${result.error ?? "unknown error"}`;
}

export function formatSummary(summary: Summary): string {
  const rtt = summary.avgRttMs === null ? "n/a" : `${summary.avgRttMs.toFixed(2)}ms`;
  return `${summary.reachable}/${summary.total} reachable, avg ${rtt}`;
}

export function formatJson(results: ProbeResult[], summary: Summary): string {
  return JSON.stringify({ results, summary }, null, 2);
}
