import { describe, test, expect } from '@jest/globals';
import { parseFieldList, getNestedValue } from '../../src/utils/fields.js';

describe('fields utils', () => {
  describe('parseFieldList', () => {
    test('should parse single field', () => {
      const result = parseFieldList('level');
      expect(result).toEqual(['level']);
    });

    test('should parse multiple fields', () => {
      const result = parseFieldList('time,level,message');
      expect(result).toEqual(['time', 'level', 'message']);
    });

    test('should trim whitespace around fields', () => {
      const result = parseFieldList(' time , level , message ');
      expect(result).toEqual(['time', 'level', 'message']);
    });

    test('should filter out empty fields', () => {
      const result = parseFieldList(',level,,message,');
      expect(result).toEqual(['level', 'message']);
    });

    test('should throw error for empty list', () => {
      expect(() => parseFieldList('')).toThrow('At least one field must be provided');
    });

    test('should throw error for only commas', () => {
      expect(() => parseFieldList(',,,')).toThrow('At least one field must be provided');
    });

    test('should handle nested field notation', () => {
      const result = parseFieldList('user.id,user.role,level');
      expect(result).toEqual(['user.id', 'user.role', 'level']);
    });
  });

  describe('getNestedValue', () => {
    const testRecord = {
      level: 'error',
      status: 500,
      success: false,
      user: {
        id: 123,
        role: 'admin',
        profile: {
          name: 'John Doe'
        }
      },
      request: {
        id: 'req-001'
      }
    };

    test('should get top-level value', () => {
      expect(getNestedValue(testRecord, 'level')).toBe('error');
      expect(getNestedValue(testRecord, 'status')).toBe(500);
      expect(getNestedValue(testRecord, 'success')).toBe(false);
    });

    test('should get nested value', () => {
      expect(getNestedValue(testRecord, 'user.id')).toBe(123);
      expect(getNestedValue(testRecord, 'user.role')).toBe('admin');
    });

    test('should get deeply nested value', () => {
      expect(getNestedValue(testRecord, 'user.profile.name')).toBe('John Doe');
    });

    test('should return undefined for non-existent top-level field', () => {
      expect(getNestedValue(testRecord, 'nonexistent')).toBeUndefined();
    });

    test('should return undefined for non-existent nested field', () => {
      expect(getNestedValue(testRecord, 'user.nonexistent')).toBeUndefined();
      expect(getNestedValue(testRecord, 'nonexistent.field')).toBeUndefined();
    });

    test('should return undefined when intermediate value is null', () => {
      const record = { user: null };
      expect(getNestedValue(record, 'user.id')).toBeUndefined();
    });

    test('should return undefined when intermediate value is undefined', () => {
      const record = { user: undefined };
      expect(getNestedValue(record, 'user.id')).toBeUndefined();
    });

    test('should return undefined for empty object chain', () => {
      const record = {};
      expect(getNestedValue(record, 'any.field')).toBeUndefined();
    });

    test('should handle numeric path segments', () => {
      const record = { items: [{ name: 'first' }, { name: 'second' }] };
      expect(getNestedValue(record, 'items.0.name')).toBe('first');
      expect(getNestedValue(record, 'items.1.name')).toBe('second');
    });
  });
});
