import { describe, test, expect } from '@jest/globals';
import { runCLI, testData, parseJsonOutput } from './utils/test-helper.js';

describe('stats command', () => {
  describe('count operation (default)', () => {
    test('should count records by string field', async () => {
      const result = await runCLI(['stats', testData.basic, '--field', 'level']);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.field).toBe('level');
      expect(output.op).toBe('count');
      expect(output.validJsonCount).toBe(5);
      expect(output.invalidJsonCount).toBe(0);
      
      const levelCounts = output.groups.reduce((acc, g) => {
        acc[g.key] = g.count;
        return acc;
      }, {});
      
      expect(levelCounts.error).toBe(2);
      expect(levelCounts.info).toBe(1);
      expect(levelCounts.warn).toBe(1);
      expect(levelCounts.debug).toBe(1);
    });

    test('should count records by nested field', async () => {
      const result = await runCLI(['stats', testData.basic, '--field', 'user.role']);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.field).toBe('user.role');
      
      const roleCounts = output.groups.reduce((acc, g) => {
        acc[g.key] = g.count;
        return acc;
      }, {});
      
      expect(roleCounts.admin).toBe(2);
      expect(roleCounts.member).toBe(1);
      expect(roleCounts.guest).toBe(1);
      expect(roleCounts.system).toBe(1);
    });
  });

  describe('sum operation', () => {
    test('should sum numeric values', async () => {
      const result = await runCLI([
        'stats', 
        testData.numeric, 
        '--field', 'name', 
        '--op', 'sum', 
        '--value-field', 'value'
      ]);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.op).toBe('sum');
      
      const sumResults = output.groups.reduce((acc, g) => {
        acc[g.key] = g.result;
        return acc;
      }, {});
      
      expect(sumResults.a).toBe(25);
      expect(sumResults.b).toBe(45);
      expect(sumResults.c).toBe(5);
    });

    test('should sum different numeric field', async () => {
      const result = await runCLI([
        'stats', 
        testData.numeric, 
        '--field', 'name', 
        '--op', 'sum', 
        '--value-field', 'count'
      ]);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      const sumResults = output.groups.reduce((acc, g) => {
        acc[g.key] = g.result;
        return acc;
      }, {});
      
      expect(sumResults.a).toBe(7);
      expect(sumResults.b).toBe(7);
      expect(sumResults.c).toBe(8);
    });
  });

  describe('avg operation', () => {
    test('should calculate average of numeric values', async () => {
      const result = await runCLI([
        'stats', 
        testData.numeric, 
        '--field', 'name', 
        '--op', 'avg', 
        '--value-field', 'value'
      ]);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.op).toBe('avg');
      
      const avgResults = output.groups.reduce((acc, g) => {
        acc[g.key] = g.result;
        return acc;
      }, {});
      
      expect(avgResults.a).toBe(12.5);
      expect(avgResults.b).toBe(22.5);
      expect(avgResults.c).toBe(5);
    });
  });

  describe('min operation', () => {
    test('should find minimum value', async () => {
      const result = await runCLI([
        'stats', 
        testData.numeric, 
        '--field', 'name', 
        '--op', 'min', 
        '--value-field', 'value'
      ]);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.op).toBe('min');
      
      const minResults = output.groups.reduce((acc, g) => {
        acc[g.key] = g.result;
        return acc;
      }, {});
      
      expect(minResults.a).toBe(10);
      expect(minResults.b).toBe(20);
      expect(minResults.c).toBe(5);
    });
  });

  describe('max operation', () => {
    test('should find maximum value', async () => {
      const result = await runCLI([
        'stats', 
        testData.numeric, 
        '--field', 'name', 
        '--op', 'max', 
        '--value-field', 'value'
      ]);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.op).toBe('max');
      
      const maxResults = output.groups.reduce((acc, g) => {
        acc[g.key] = g.result;
        return acc;
      }, {});
      
      expect(maxResults.a).toBe(15);
      expect(maxResults.b).toBe(25);
      expect(maxResults.c).toBe(5);
    });
  });

  describe('edge cases', () => {
    test('should handle empty input file', async () => {
      const result = await runCLI(['stats', testData.empty, '--field', 'level']);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.validJsonCount).toBe(0);
      expect(output.groups.length).toBe(0);
    });

    test('should skip invalid JSON lines', async () => {
      const result = await runCLI(['stats', testData.invalid, '--field', 'level']);
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.validJsonCount).toBe(3);
      expect(output.invalidJsonCount).toBe(3);
    });

    test('should handle non-numeric values for numeric operations', async () => {
      const input = `{"name":"a","value":10}\n{"name":"a","value":"not-a-number"}\n{"name":"a","value":20}\n`;
      const result = await runCLI([
        'stats', 
        '--field', 'name', 
        '--op', 'sum', 
        '--value-field', 'value'
      ], { input });
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      const group = output.groups.find(g => g.key === 'a');
      expect(group.matchedValues).toBe(2);
      expect(group.skippedValues).toBe(1);
      expect(group.result).toBe(30);
    });

    test('should return null for avg when no valid numeric values', async () => {
      const input = `{"name":"a","value":"not-a-number"}\n{"name":"a","value":"also-not-a-number"}\n`;
      const result = await runCLI([
        'stats', 
        '--field', 'name', 
        '--op', 'avg', 
        '--value-field', 'value'
      ], { input });
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      const group = output.groups.find(g => g.key === 'a');
      expect(group.matchedValues).toBe(0);
      expect(group.skippedValues).toBe(2);
      expect(group.result).toBeNull();
    });
  });

  describe('input from stdin', () => {
    test('should read from stdin when no input file provided', async () => {
      const input = `{"category":"A","value":10}\n{"category":"B","value":20}\n{"category":"A","value":30}\n`;
      const result = await runCLI(['stats', '--field', 'category'], { input });
      expect(result.code).toBe(0);
      
      const output = parseJsonOutput(result.stdout);
      expect(output.validJsonCount).toBe(3);
      
      const counts = output.groups.reduce((acc, g) => {
        acc[g.key] = g.count;
        return acc;
      }, {});
      
      expect(counts.A).toBe(2);
      expect(counts.B).toBe(1);
    });
  });

  describe('error handling', () => {
    test('should fail with non-existent file', async () => {
      const result = await runCLI(['stats', 'nonexistent.jsonl', '--field', 'level']);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('Input file not found');
    });

    test('should fail without --field option', async () => {
      const result = await runCLI(['stats', testData.basic]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('required option');
    });

    test('should fail with unsupported operation', async () => {
      const result = await runCLI([
        'stats', 
        testData.basic, 
        '--field', 'level', 
        '--op', 'invalid'
      ]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('Unsupported --op value');
    });

    test('should fail when --value-field missing for non-count operation', async () => {
      const result = await runCLI([
        'stats', 
        testData.basic, 
        '--field', 'level', 
        '--op', 'sum'
      ]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('--value-field is required');
    });
  });

  describe('pretty output', () => {
    test('should output pretty-printed JSON with --pretty', async () => {
      const result = await runCLI(['stats', testData.basic, '--field', 'level', '--pretty']);
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('{\n');
    });
  });
});
