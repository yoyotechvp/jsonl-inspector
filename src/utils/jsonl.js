import fs from "node:fs";
import readline from "node:readline";

const SUMMARY_PREFIX = "__JSONL_SUMMARY__";

export async function processJsonLines({ input, onRecord }) {
  const inputStream = createInputStream(input);
  const lineReader = readline.createInterface({
    input: inputStream,
    crlfDelay: Infinity
  });

  let invalidJsonCount = 0;
  let validJsonCount = 0;
  const summaries = [];

  for await (const line of lineReader) {
    if (!line.trim()) {
      continue;
    }

    if (line.startsWith(SUMMARY_PREFIX)) {
      const summary = parseSummaryLine(line);
      if (summary) {
        summaries.push(summary);
        continue;
      }
    }

    let record;

    try {
      record = JSON.parse(line);
    } catch (error) {
      if (error instanceof SyntaxError) {
        invalidJsonCount += 1;
        continue;
      }

      throw error;
    }

    validJsonCount += 1;
    await onRecord(record);
  }

  return { invalidJsonCount, validJsonCount, summaries };
}

export function createJsonLineWriter(output, { pretty = false } = {}) {
  return (value) => {
    if (!pretty) {
      output.write(`${JSON.stringify(value)}\n`);
      return;
    }

    output.write(`${JSON.stringify(value, null, 2)}\n`);
  };
}

export function writeProcessingSummary(output, { title, actionLabel, count, invalidJsonCount }) {
  const lines = [
    "",
    `=== ${title} ===`,
    `${actionLabel}: ${count}`,
    `Invalid JSON skipped: ${invalidJsonCount}`,
    "==================="
  ];

  output.write(`${lines.join("\n")}\n`);
}

export function createSummary({ title, actionLabel, count, invalidJsonCount }) {
  return {
    title,
    actionLabel,
    count,
    invalidJsonCount
  };
}

export function flushSummaries({ output, summaries }) {
  for (const summary of summaries) {
    writeProcessingSummary(output, summary);
  }
}

export function forwardSummaries(output, summaries) {
  for (const summary of summaries) {
    output.write(`${SUMMARY_PREFIX}${JSON.stringify(summary)}\n`);
  }
}

export function createInputStream(input) {
  if (input) {
    if (!fs.existsSync(input)) {
      throw new Error(`Input file not found: ${input}`);
    }

    return fs.createReadStream(input, { encoding: "utf8" });
  }

  if (process.stdin.isTTY) {
    throw new Error("No input provided. Pass a file path or pipe JSONL data via stdin.");
  }

  process.stdin.setEncoding("utf8");
  return process.stdin;
}

export function parseSummaryLine(line) {
  try {
    return JSON.parse(line.slice(SUMMARY_PREFIX.length));
  } catch {
    return null;
  }
}
