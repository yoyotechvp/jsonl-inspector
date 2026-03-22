import { describe, test, expect } from '@jest/globals';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, '../../src/index.js');
const TEST_DATA_PATH = path.resolve(__dirname, '../test-data');

function getTestDataPath(filename) {
  return path.join(TEST_DATA_PATH, filename);
}

function parseJsonlOutput(output) {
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

function runPipeline(firstCommandArgs, secondCommandArgs, inputFile) {
  return new Promise((resolve, reject) => {
    const inputPath = getTestDataPath(inputFile);
    
    const first = spawn(process.execPath, [CLI_PATH, ...firstCommandArgs, inputPath], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    const second = spawn(process.execPath, [CLI_PATH, ...secondCommandArgs], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    first.stdout.pipe(second.stdin);
    
    let stdout = '';
    let stderr = '';
    let firstStderr = '';
    
    second.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    second.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    first.stderr.on('data', (data) => {
      firstStderr += data.toString();
    });
    
    let firstCode = null;
    let secondCode = null;
    
    first.on('close', (code) => {
      firstCode = code;
      if (secondCode !== null) {
        resolve({ firstCode, secondCode, stdout, stderr, firstStderr });
      }
    });
    
    second.on('close', (code) => {
      secondCode = code;
      if (firstCode !== null) {
        resolve({ firstCode, secondCode, stdout, stderr, firstStderr });
      }
    });
    
    first.on('error', reject);
    second.on('error', reject);
  });
}

describe('pipeline integration', () => {
  describe('filter | select pipeline', () => {
    test('should filter then select fields', async () => {
      const result = await runPipeline(
        ['filter', '--where', 'level=error'],
        ['select', '--fields', 'time,level,message'],
        'basic.jsonl'
      );
      
      expect(result.secondCode).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      
      records.forEach(r => {
        expect(Object.keys(r)).toEqual(['time', 'level', 'message']);
        expect(r.level).toBe('error');
      });
    });

    test('should filter by status then select service and duration', async () => {
      const result = await runPipeline(
        ['filter', '--where', 'status>=500'],
        ['select', '--fields', 'service,duration'],
        'basic.jsonl'
      );
      
      expect(result.secondCode).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      
      records.forEach(r => {
        expect(Object.keys(r)).toEqual(['service', 'duration']);
        expect(r.service).toBeDefined();
        expect(r.duration).toBeDefined();
      });
    });
  });

  describe('filter | stats pipeline', () => {
    test('should filter then run stats on results', async () => {
      const result = await runPipeline(
        ['filter', '--where', 'service=api'],
        ['stats', '--field', 'level'],
        'basic.jsonl'
      );
      
      expect(result.secondCode).toBe(0);
      
      const lines = result.stdout.trim().split('\n').filter(line => line.trim());
      const lastLine = lines[lines.length - 1];
      const output = JSON.parse(lastLine);
      
      expect(output.field).toBe('level');
      expect(output.validJsonCount).toBe(2);
      
      const levelCounts = output.groups.reduce((acc, g) => {
        acc[g.key] = g.count;
        return acc;
      }, {});
      
      expect(levelCounts.error).toBe(1);
      expect(levelCounts.info).toBe(1);
    });
  });

  describe('multiple filter pipeline', () => {
    test('should apply multiple filters in sequence', async () => {
      const result = await runPipeline(
        ['filter', '--where', 'success=false'],
        ['filter', '--where', 'service=gateway'],
        'basic.jsonl'
      );
      
      expect(result.secondCode).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      
      records.forEach(r => {
        expect(r.success).toBe(false);
        expect(r.service).toBe('gateway');
      });
    });
  });

  describe('pipeline edge cases', () => {
    test('should handle empty results from first command', async () => {
      const result = await runPipeline(
        ['filter', '--where', 'level=nonexistent'],
        ['select', '--fields', 'level'],
        'basic.jsonl'
      );
      
      expect(result.secondCode).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(0);
    });

    test('should handle invalid JSON lines through pipeline', async () => {
      const result = await runPipeline(
        ['filter', '--where', 'level=error'],
        ['select', '--fields', 'level,message'],
        'invalid.jsonl'
      );
      
      expect(result.secondCode).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(1);
      expect(records[0].level).toBe('error');
    });
  });

  describe('summary forwarding', () => {
    test('should forward summaries through pipeline', async () => {
      const result = await runPipeline(
        ['filter', '--where', 'level=error'],
        ['select', '--fields', 'level'],
        'basic.jsonl'
      );
      
      expect(result.secondCode).toBe(0);
      
      const allLines = result.stdout.trim().split('\n');
      const summaryLines = allLines.filter(line => line.startsWith('__JSONL_SUMMARY__'));
      
      expect(summaryLines.length).toBeGreaterThan(0);
    });
  });
});
