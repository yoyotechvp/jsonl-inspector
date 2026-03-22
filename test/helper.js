import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliPath = path.join(__dirname, "..", "src", "index.js");
const fixturesDir = path.join(__dirname, "fixtures");

export function getFixturePath(filename) {
  return path.join(fixturesDir, filename);
}

export function runCli(args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn("node", [cliPath, ...args], {
      cwd: path.join(__dirname, ".."),
      env: { ...process.env, FORCE_COLOR: "0" }
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        resolve({
          exitCode: 1,
          stdout,
          stderr: stderr + "\nTimeout: process killed after 10 seconds"
        });
      }
    }, 10000);

    child.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    child.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    child.on("close", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        resolve({
          exitCode: code,
          stdout,
          stderr
        });
      }
    });

    child.on("error", (error) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(error);
      }
    });

    if (options.stdin) {
      child.stdin.write(options.stdin);
    }
    child.stdin.end();
  });
}

export function parseJsonLines(output) {
  return output
    .trim()
    .split("\n")
    .filter((line) => line && !line.startsWith("__JSONL_SUMMARY__"))
    .map((line) => JSON.parse(line));
}

export function parseSummaryLines(output) {
  return output
    .trim()
    .split("\n")
    .filter((line) => line.startsWith("__JSONL_SUMMARY__"))
    .map((line) => JSON.parse(line.slice("__JSONL_SUMMARY__".length)));
}
