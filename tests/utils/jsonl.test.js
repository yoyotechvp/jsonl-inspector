import { describe, test, expect, jest } from '@jest/globals';
import {
  createJsonLineWriter,
  createSummary,
  flushSummaries,
  forwardSummaries
} from '../../src/utils/jsonl.js';

describe('jsonl utils', () => {
  describe('createJsonLineWriter', () => {
    test('should create writer that outputs compact JSON', () => {
      const mockOutput = {
        write: jest.fn()
      };
      
      const writeJson = createJsonLineWriter(mockOutput);
      writeJson({ level: 'error', message: 'test' });
      
      expect(mockOutput.write).toHaveBeenCalledWith('{"level":"error","message":"test"}\n');
    });

    test('should create writer that outputs pretty JSON with pretty=true', () => {
      const mockOutput = {
        write: jest.fn()
      };
      
      const writeJson = createJsonLineWriter(mockOutput, { pretty: true });
      writeJson({ level: 'error', message: 'test' });
      
      expect(mockOutput.write).toHaveBeenCalledWith('{\n  "level": "error",\n  "message": "test"\n}\n');
    });
  });

  describe('createSummary', () => {
    test('should create summary object', () => {
      const summary = createSummary({
        title: 'Test Summary',
        actionLabel: 'Processed records',
        count: 10,
        invalidJsonCount: 2
      });
      
      expect(summary).toEqual({
        title: 'Test Summary',
        actionLabel: 'Processed records',
        count: 10,
        invalidJsonCount: 2
      });
    });
  });

  describe('flushSummaries', () => {
    test('should write summaries to output', () => {
      const mockOutput = {
        write: jest.fn()
      };
      
      const summaries = [
        {
          title: 'Summary 1',
          actionLabel: 'Action 1',
          count: 5,
          invalidJsonCount: 1
        }
      ];
      
      flushSummaries({ output: mockOutput, summaries });
      
      expect(mockOutput.write).toHaveBeenCalled();
      const writeCall = mockOutput.write.mock.calls[0][0];
      expect(writeCall).toContain('=== Summary 1 ===');
      expect(writeCall).toContain('Action 1: 5');
      expect(writeCall).toContain('Invalid JSON skipped: 1');
    });
  });

  describe('forwardSummaries', () => {
    test('should forward summaries with special prefix', () => {
      const mockOutput = {
        write: jest.fn()
      };
      
      const summaries = [
        {
          title: 'Summary 1',
          actionLabel: 'Action 1',
          count: 5,
          invalidJsonCount: 1
        }
      ];
      
      forwardSummaries(mockOutput, summaries);
      
      expect(mockOutput.write).toHaveBeenCalled();
      const writeCall = mockOutput.write.mock.calls[0][0];
      expect(writeCall).toContain('__JSONL_SUMMARY__');
      expect(writeCall).toContain('"title":"Summary 1"');
    });
  });
});
