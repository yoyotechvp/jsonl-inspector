import { describe, test, expect, jest } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { processJsonLines, createInputStream, createJsonLineWriter } from '../src/utils/jsonl.js';
import { parseWhereExpression, buildWherePredicate, compareValues } from '../src/utils/where.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DATA_PATH = path.resolve(__dirname, './test-data');

describe('coverage improvements', () => {
  describe('jsonl.js - uncovered branches', () => {
    test('processJsonLines should re-throw non-SyntaxError', async () => {
      const tempFile = path.join(TEST_DATA_PATH, 'temp-error-test.jsonl');
      fs.writeFileSync(tempFile, '{ "broken": json }\n', 'utf8');
      
      const originalParse = JSON.parse;
      let parseCallCount = 0;
      
      JSON.parse = (str) => {
        parseCallCount++;
        if (parseCallCount === 1) {
          throw new TypeError('Custom non-syntax error');
        }
        return originalParse(str);
      };
      
      try {
        await processJsonLines({
          input: tempFile,
          onRecord: async () => {}
        });
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toBe('Custom non-syntax error');
      } finally {
        JSON.parse = originalParse;
        if (fs.existsSync(tempFile)) {
          fs.unlinkSync(tempFile);
        }
      }
    });

    test('createJsonLineWriter should handle pretty print', () => {
      const mockOutput = {
        write: jest.fn()
      };
      
      const writer = createJsonLineWriter(mockOutput, { pretty: true });
      writer({ test: 'value' });
      
      expect(mockOutput.write).toHaveBeenCalled();
      const output = mockOutput.write.mock.calls[0][0];
      expect(output).toContain('\n');
    });

    test('createJsonLineWriter should handle non-pretty print', () => {
      const mockOutput = {
        write: jest.fn()
      };
      
      const writer = createJsonLineWriter(mockOutput);
      writer({ test: 'value' });
      
      expect(mockOutput.write).toHaveBeenCalled();
      const output = mockOutput.write.mock.calls[0][0];
      expect(output.trim()).toBe('{"test":"value"}');
    });
  });

  describe('where.js - uncovered branches', () => {
    test('buildWherePredicate should handle unknown operator edge case', () => {
      const predicate = buildWherePredicate('field=value');
      const result = predicate({ field: 'value' });
      expect(result).toBe(true);
    });
  });

  describe('stdin handling', () => {
    const originalIsTTY = process.stdin.isTTY;
    const originalSetEncoding = process.stdin.setEncoding;
    
    beforeEach(() => {
      process.stdin.setEncoding = jest.fn(() => process.stdin);
    });
    
    afterEach(() => {
      process.stdin.isTTY = originalIsTTY;
      process.stdin.setEncoding = originalSetEncoding;
    });

    test('should throw error when TTY and no input', () => {
      process.stdin.isTTY = true;
      
      expect(() => {
        createInputStream(undefined);
      }).toThrow('No input provided');
    });

    test('should return stdin when not TTY', () => {
      process.stdin.isTTY = false;
      
      const stream = createInputStream(undefined);
      expect(stream).toBe(process.stdin);
      expect(process.stdin.setEncoding).toHaveBeenCalledWith('utf8');
    });
  });

  describe('edge cases for full coverage', () => {
    test('parseWhereExpression should handle quoted values with spaces', () => {
      const result = parseWhereExpression('message="hello world"');
      expect(result.value).toBe('hello world');
    });

    test('parseWhereExpression should handle single quoted values', () => {
      const result = parseWhereExpression("message='hello world'");
      expect(result.value).toBe('hello world');
    });

    test('buildWherePredicate inequality with different types returns false', () => {
      const predicate = buildWherePredicate('count>100');
      const result = predicate({ count: 'not-a-number' });
      expect(result).toBe(false);
    });

    test('buildWherePredicate handles undefined left value', () => {
      const predicate = buildWherePredicate('nonexistent=value');
      const result = predicate({ some: 'field' });
      expect(result).toBe(false);
    });

    test('compareValues returns false for unknown operator', () => {
      const result = compareValues('a', '~', 'b');
      expect(result).toBe(false);
    });

    test('compareValues returns false for invalid operator', () => {
      const result = compareValues('a', 'invalid', 'b');
      expect(result).toBe(false);
    });

    test('processJsonLines handles invalid summary line gracefully', async () => {
      const tempFile = path.join(TEST_DATA_PATH, 'temp-invalid-summary.jsonl');
      fs.writeFileSync(tempFile, 
        '{"level":"info"}\n' +
        '__JSONL_SUMMARY__invalid-json\n' +
        '{"level":"error"}\n',
        'utf8'
      );
      
      const records = [];
      const result = await processJsonLines({
        input: tempFile,
        onRecord: async (record) => {
          records.push(record);
        }
      });
      
      expect(result.validJsonCount).toBe(2);
      expect(result.summaries.length).toBe(0);
      expect(records.length).toBe(2);
      
      fs.unlinkSync(tempFile);
    });

    test('parseWhereExpression handles undefined expression', () => {
      expect(() => {
        parseWhereExpression(undefined);
      }).toThrow('cannot be empty');
    });

    test('parseWhereExpression handles null expression', () => {
      expect(() => {
        parseWhereExpression(null);
      }).toThrow('cannot be empty');
    });
  });
});
