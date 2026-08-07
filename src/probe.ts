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
