import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, '../../src/index.js');
const TEST_DATA_PATH = path.resolve(__dirname, '../test-data');

export function runCLI(args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI_PATH, ...args], {
      cwd: options.cwd || process.cwd(),
      env: { ...process.env, ...options.env },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    if (options.input) {
      child.stdin.write(options.input);
      child.stdin.end();
    }

    child.on('error', reject);

    child.on('close', (code) => {
      resolve({
        code,
        stdout,
        stderr,
        output: stdout + stderr
      });
    });
  });
}

export function getTestDataPath(filename) {
  return path.join(TEST_DATA_PATH, filename);
}

export function parseJsonlOutput(output) {
  const lines = output.trim().split('\n').filter(line => {
    const trimmed = line.trim();
    return trimmed && !trimmed.startsWith('__JSONL_SUMMARY__');
  });
  
  try {
    return lines.map(line => JSON.parse(line));
  } catch (e) {
    throw new Error(`Failed to parse JSONL output: ${e.message}\nOutput was: ${output}`);
  }
}

export function parseJsonOutput(output) {
  const lines = output.trim().split('\n').filter(line => line.trim());
  const lastLine = lines[lines.length - 1];
  try {
    return JSON.parse(lastLine);
  } catch (e) {
    throw new Error(`Failed to parse JSON output: ${e.message}\nLast line was: ${lastLine}`);
  }
}

export const testData = {
  basic: getTestDataPath('basic.jsonl'),
  invalid: getTestDataPath('invalid.jsonl'),
  empty: getTestDataPath('empty.jsonl'),
  numeric: getTestDataPath('numeric.jsonl'),
  sample: path.resolve(__dirname, '../../sample.jsonl')
};
