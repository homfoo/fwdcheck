import net from "node:net";
import { performance } from "node:perf_hooks";

export type Target = {
  host: string;
  port: number;
  raw: string;
};

export type ProbeResult = {
  target: string;
  host: string;
  port: number;
  ok: boolean;
  rttMs: number | null;
  error: string | null;
};

export type ProbeOptions = {
  timeoutMs: number;
};

export type Summary = {
  total: number;
  reachable: number;
  unreachable: number;
  minRttMs: number | null;
  maxRttMs: number | null;
  avgRttMs: number | null;
};

const HOST_RE = /^[A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?$/;
const PORT_RE = /^[0-9]{1,5}$/;

export class TargetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TargetError";
  }
}

export function parseTarget(raw: string): Target {
  const text = raw.trim();
  if (text.length === 0) {
    throw new TargetError("target is empty");
  }
  const splitAt = text.lastIndexOf(":");
  if (splitAt <= 0 || splitAt === text.length - 1) {
    throw new TargetError(`expected host:port, got "${text}"`);
  }
  const host = text.slice(0, splitAt);
  const portText = text.slice(splitAt + 1);
  if (!PORT_RE.test(portText)) {
    throw new TargetError(`port must be numeric, got "${portText}"`);
  }
  const port = Number(portText);
  if (port < 1 || port > 65535) {
    throw new TargetError(`port out of range: ${port}`);
  }
  if (!HOST_RE.test(host)) {
    throw new TargetError(`host has unsupported characters: "${host}"`);
  }
  return { host, port, raw: text };
}

export function probe(target: Target, options: ProbeOptions): Promise<ProbeResult> {
  return new Promise((resolve) => {
    const started = performance.now();
    let settled = false;
    const socket = net.createConnection({ host: target.host, port: target.port });

    const finish = (ok: boolean, error: string | null): void => {
      if (settled) {
        return;
      }
      settled = true;
      const elapsed = performance.now() - started;
      socket.destroy();
      resolve({
        target: target.raw,
        host: target.host,
        port: target.port,
        ok,
        rttMs: ok ? Math.round(elapsed * 1000) / 1000 : null,
        error,
      });
    };

    socket.setTimeout(options.timeoutMs);
    socket.once("connect", () => finish(true, null));
    socket.once("timeout", () => finish(false, `timed out after ${options.timeoutMs}ms`));
    socket.once("error", (error: Error) => finish(false, error.message));
  });
}

export function summarize(results: ProbeResult[]): Summary {
  const rtts: number[] = [];
  for (const result of results) {
    if (result.ok && result.rttMs !== null) {
      rtts.push(result.rttMs);
    }
  }
  const total = results.length;
  const reachable = rtts.length;
  const sum = rtts.reduce((acc, value) => acc + value, 0);
  return {
    total,
    reachable,
    unreachable: total - reachable,
    minRttMs: rtts.length > 0 ? Math.min(...rtts) : null,
    maxRttMs: rtts.length > 0 ? Math.max(...rtts) : null,
    avgRttMs: rtts.length > 0 ? Math.round((sum / rtts.length) * 1000) / 1000 : null,
  };
}

export function exitCodeFor(results: ProbeResult[]): number {
  if (results.length === 0) {
    return 2;
  }
  return results.every((result) => result.ok) ? 0 : 1;
}
