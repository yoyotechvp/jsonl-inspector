import { describe, test, expect, jest } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  processJsonLines,
  createInputStream,
  parseSummaryLine
} from '../../src/utils/jsonl.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DATA_PATH = path.resolve(__dirname, '../../tests/test-data');

describe('jsonl utils - processJsonLines', () => {
  test('should process valid JSON lines', async () => {
    const input = path.join(TEST_DATA_PATH, 'basic.jsonl');
    const records = [];
    
    const result = await processJsonLines({
      input,
      onRecord: async (record) => {
        records.push(record);
      }
    });
    
    expect(result.validJsonCount).toBe(5);
    expect(result.invalidJsonCount).toBe(0);
    expect(records.length).toBe(5);
    expect(records[0].level).toBe('error');
  });

  test('should count invalid JSON lines', async () => {
    const input = path.join(TEST_DATA_PATH, 'invalid.jsonl');
    const records = [];
    
    const result = await processJsonLines({
      input,
      onRecord: async (record) => {
        records.push(record);
      }
    });
    
    expect(result.validJsonCount).toBe(3);
    expect(result.invalidJsonCount).toBe(3);
    expect(records.length).toBe(3);
  });

  test('should handle empty file', async () => {
    const input = path.join(TEST_DATA_PATH, 'empty.jsonl');
    const records = [];
    
    const result = await processJsonLines({
      input,
      onRecord: async (record) => {
        records.push(record);
      }
    });
    
    expect(result.validJsonCount).toBe(0);
    expect(result.invalidJsonCount).toBe(0);
    expect(records.length).toBe(0);
  });

  test('should skip empty lines', async () => {
    const tempFile = path.join(TEST_DATA_PATH, 'temp-empty-lines.jsonl');
    fs.writeFileSync(tempFile, '\n\n{"level":"info"}\n\n{"level":"error"}\n', 'utf8');
    
    const records = [];
    const result = await processJsonLines({
      input: tempFile,
      onRecord: async (record) => {
        records.push(record);
      }
    });
    
    expect(result.validJsonCount).toBe(2);
    expect(result.invalidJsonCount).toBe(0);
    expect(records.length).toBe(2);
    
    fs.unlinkSync(tempFile);
  });

  test('should parse and collect summaries', async () => {
    const tempFile = path.join(TEST_DATA_PATH, 'temp-summary.jsonl');
    fs.writeFileSync(tempFile, 
      '{"level":"info"}\n' +
      '__JSONL_SUMMARY__{"title":"Test","actionLabel":"Test","count":1,"invalidJsonCount":0}\n' +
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
    expect(result.summaries.length).toBe(1);
    expect(result.summaries[0].title).toBe('Test');
    expect(records.length).toBe(2);
    
    fs.unlinkSync(tempFile);
  });
});

describe('jsonl utils - createInputStream', () => {
  test('should throw error for non-existent file', () => {
    expect(() => {
      createInputStream('nonexistent-file-12345.jsonl');
    }).toThrow('Input file not found');
  });

  test('should create read stream for existing file', () => {
    const input = path.join(TEST_DATA_PATH, 'basic.jsonl');
    const stream = createInputStream(input);
    expect(stream).toBeDefined();
    expect(stream.readable).toBe(true);
    stream.destroy();
  });
});

describe('jsonl utils - parseSummaryLine', () => {
  test('should parse valid summary line', () => {
    const line = '__JSONL_SUMMARY__{"title":"Test","actionLabel":"Action","count":5,"invalidJsonCount":1}';
    const summary = parseSummaryLine(line);
    expect(summary).toEqual({
      title: 'Test',
      actionLabel: 'Action',
      count: 5,
      invalidJsonCount: 1
    });
  });

  test('should return null for invalid summary JSON', () => {
    const line = '__JSONL_SUMMARY__invalid json';
    const result = parseSummaryLine(line);
    expect(result).toBeNull();
  });
});
