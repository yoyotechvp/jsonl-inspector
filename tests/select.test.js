import { describe, test, expect } from '@jest/globals';
import { runCLI, testData, parseJsonlOutput } from './utils/test-helper.js';

describe('select command', () => {
  describe('basic field selection', () => {
    test('should select single field', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', 'level']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(5);
      records.forEach(r => {
        expect(Object.keys(r)).toEqual(['level']);
        expect(r.level).toBeDefined();
      });
    });

    test('should select multiple fields', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', 'time,level,message']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(5);
      records.forEach(r => {
        expect(Object.keys(r)).toEqual(['time', 'level', 'message']);
      });
    });

    test('should select nested fields', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', 'level,user.id']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(5);
      records.forEach(r => {
        expect(Object.keys(r)).toEqual(['level', 'user.id']);
      });
    });
  });

  describe('field value extraction', () => {
    test('should preserve correct field values', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', 'level,service,duration']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(5);
      
      expect(records[0].level).toBe('error');
      expect(records[0].service).toBe('api');
      expect(records[0].duration).toBe(120);
      
      expect(records[1].level).toBe('info');
      expect(records[1].service).toBe('api');
      expect(records[1].duration).toBe(48);
    });

    test('should return undefined for non-existent fields', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', 'level,nonexistent']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(5);
      records.forEach(r => {
        expect(r.level).toBeDefined();
        expect(r.nonexistent).toBeUndefined();
      });
    });
  });

  describe('edge cases', () => {
    test('should handle empty input file', async () => {
      const result = await runCLI(['select', testData.empty, '--fields', 'level']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(0);
    });

    test('should skip invalid JSON lines', async () => {
      const result = await runCLI(['select', testData.invalid, '--fields', 'level']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(3);
    });

    test('should handle fields with whitespace in comma-separated list', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', 'level , service , duration']);
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(5);
      records.forEach(r => {
        expect(Object.keys(r)).toEqual(['level', 'service', 'duration']);
      });
    });
  });

  describe('input from stdin', () => {
    test('should read from stdin when no input file provided', async () => {
      const input = `{"level":"error","message":"test1","extra":"value"}\n{"level":"info","message":"test2","extra":"value"}\n`;
      const result = await runCLI(['select', '--fields', 'level,message'], { input });
      expect(result.code).toBe(0);
      
      const records = parseJsonlOutput(result.stdout);
      expect(records.length).toBe(2);
      records.forEach(r => {
        expect(Object.keys(r)).toEqual(['level', 'message']);
        expect(r.extra).toBeUndefined();
      });
    });
  });

  describe('error handling', () => {
    test('should fail with non-existent file', async () => {
      const result = await runCLI(['select', 'nonexistent.jsonl', '--fields', 'level']);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('Input file not found');
    });

    test('should fail without --fields option', async () => {
      const result = await runCLI(['select', testData.basic]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('required option');
    });

    test('should fail with empty --fields', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', '']);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('At least one field must be provided');
    });

    test('should fail with only commas in --fields', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', ',,']);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('At least one field must be provided');
    });
  });

  describe('pretty output', () => {
    test('should output pretty-printed JSON with --pretty', async () => {
      const result = await runCLI(['select', testData.basic, '--fields', 'level', '--pretty']);
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('{\n');
    });
  });
});
