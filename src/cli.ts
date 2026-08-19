import process from "node:process";
import { pathToFileURL } from "node:url";

import { exitCodeFor, parseTarget, probe, summarize } from "./probe.ts";
import type { ProbeResult, Target } from "./probe.ts";
import { formatJson, formatLine, formatSummary } from "./report.ts";

export type CliOptions = {
  targets: string[];
  timeoutMs: number;
  repeat: number;
  json: boolean;
  help: boolean;
};

const USAGE = [
  "usage: fwdcheck <host:port> [<host:port> ...] [options]",
  "",
  "options:",
  "  --timeout <seconds>  connect timeout, default 2",
  "  --repeat <count>     probe each target N times, default 1",
  "  --json               print one JSON object instead of lines",
  "  -h, --help           show this text",
].join("\n");

function readNumber(flag: string, value: string | undefined): number {
  if (value === undefined) {
    throw new Error(`${flag} needs a value`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${flag} expects a number, got "${value}"`);
  }
  return parsed;
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    targets: [],
    timeoutMs: 2000,
    repeat: 1,
    json: false,
    help: false,
  };
  let index = 0;
  while (index < argv.length) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") {
      options.help = true;
      index += 1;
    } else if (arg === "--json") {
      options.json = true;
      index += 1;
    } else if (arg === "--timeout") {
      const seconds = readNumber(arg, argv[index + 1]);
      if (seconds <= 0) {
        throw new Error(`--timeout must be positive, got ${seconds}`);
      }
      options.timeoutMs = Math.round(seconds * 1000);
      index += 2;
    } else if (arg === "--repeat") {
      const count = readNumber(arg, argv[index + 1]);
      if (!Number.isInteger(count) || count < 1 || count > 20) {
        throw new Error(`--repeat must be an integer in 1..20, got ${count}`);
      }
      options.repeat = count;
      index += 2;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      options.targets.push(arg);
      index += 1;
    }
  }
  return options;
}

export async function run(argv: string[]): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }
  if (options.help) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }
  if (options.targets.length === 0) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }

  const parsed: Target[] = [];
  for (const raw of options.targets) {
    try {
      parsed.push(parseTarget(raw));
    } catch (error) {
      process.stderr.write(`${(error as Error).message}\n`);
      return 2;
    }
  }

  const results: ProbeResult[] = [];
  for (const target of parsed) {
    for (let attempt = 0; attempt < options.repeat; attempt += 1) {
      results.push(await probe(target, { timeoutMs: options.timeoutMs }));
    }
  }

  const summary = summarize(results);
  if (options.json) {
    process.stdout.write(`${formatJson(results, summary)}\n`);
  } else {
    for (const result of results) {
      process.stdout.write(`${formatLine(result)}\n`);
    }
    process.stdout.write(`${formatSummary(summary)}\n`);
  }
  return exitCodeFor(results);
}

const entry = process.argv[1] === undefined ? "" : pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
