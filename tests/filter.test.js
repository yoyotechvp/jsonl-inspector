import { describe, test, expect } from '@jest/globals';
import { runCLI, testData, parseJsonlOutput } from './utils/test-helper.js';

describe('filter command', () => {
  describe('basic filtering', () => {
    test('should filter records by equality condition (string)', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'level=error']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      records.forEach(r => expect(r.level).toBe('error'));
    });

    test('should filter records by equality condition (number)', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'status=500']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(1);
      expect(records[0].status).toBe(500);
    });

    test('should filter records by inequality (!=)', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'level!=error']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(3);
      records.forEach(r => expect(r.level).not.toBe('error'));
    });

    test('should filter records by greater than (>)', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'duration>100']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      records.forEach(r => expect(r.duration).toBeGreaterThan(100));
    });

    test('should filter records by less than (<)', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'duration<50']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(3);
      records.forEach(r => expect(r.duration).toBeLessThan(50));
    });

    test('should filter records by greater than or equal (>=)', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'status>=500']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      records.forEach(r => expect(r.status).toBeGreaterThanOrEqual(500));
    });

    test('should filter records by less than or equal (<=)', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'status<=200']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      records.forEach(r => expect(r.status).toBeLessThanOrEqual(200));
    });
  });

  describe('nested field filtering', () => {
    test('should filter by nested field (user.id)', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'user.id=123']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      records.forEach(r => expect(r.user.id).toBe(123));
    });

    test('should filter by nested field with numeric comparison', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'user.id>400']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      records.forEach(r => expect(r.user.id).toBeGreaterThan(400));
    });
  });

  describe('boolean filtering', () => {
    test('should filter by boolean true value', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'success=true']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      records.forEach(r => expect(r.success).toBe(true));
    });

    test('should filter by boolean false value', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'success=false']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(3);
      records.forEach(r => expect(r.success).toBe(false));
    });
  });

  describe('edge cases', () => {
    test('should return empty results when no matches', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'level=nonexistent']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(0);
    });

    test('should handle empty input file', async () => {
      const result = await runCLI(['filter', testData.empty, '--where', 'level=error']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(0);
    });

    test('should skip invalid JSON lines', async () => {
      const result = await runCLI(['filter', testData.invalid, '--where', 'level=error']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(1);
      expect(records[0].level).toBe('error');
    });
  });

  describe('input from stdin', () => {
    test('should read from stdin when no input file provided', async () => {
      const input = `{"level":"error","message":"test1"}\n{"level":"info","message":"test2"}\n`;
      const result = await runCLI(['filter', '--where', 'level=error'], { input });
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(1);
      expect(records[0].level).toBe('error');
    });
  });

  describe('error handling', () => {
    test('should fail with non-existent file', async () => {
      const result = await runCLI(['filter', 'nonexistent.jsonl', '--where', 'level=error']);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('Input file not found');
    });

    test('should fail without --where option', async () => {
      const result = await runCLI(['filter', testData.basic]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('required option');
    });

    test('should fail with invalid operator', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'level~error']);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('Invalid --where expression');
    });

    test('should fail with empty --where expression', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', '']);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('cannot be empty');
    });
  });

  describe('pretty output', () => {
    test('should output pretty-printed JSON with --pretty', async () => {
      const result = await runCLI(['filter', testData.basic, '--where', 'level=error', '--pretty']);
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('{\n');
    });
  });
});
