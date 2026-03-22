import { describe, test, expect } from '@jest/globals';
import { buildWherePredicate, parseWhereExpression } from '../../src/utils/where.js';

describe('where utils', () => {
  describe('parseWhereExpression', () => {
    test('should parse equality expression with string value', () => {
      const result = parseWhereExpression('level=error');
      expect(result).toEqual({
        field: 'level',
        operator: '=',
        value: 'error'
      });
    });

    test('should parse equality expression with numeric value', () => {
      const result = parseWhereExpression('status=500');
      expect(result).toEqual({
        field: 'status',
        operator: '=',
        value: 500
      });
    });

    test('should parse equality expression with boolean true', () => {
      const result = parseWhereExpression('success=true');
      expect(result).toEqual({
        field: 'success',
        operator: '=',
        value: true
      });
    });

    test('should parse equality expression with boolean false', () => {
      const result = parseWhereExpression('success=false');
      expect(result).toEqual({
        field: 'success',
        operator: '=',
        value: false
      });
    });

    test('should parse equality expression with null value', () => {
      const result = parseWhereExpression('field=null');
      expect(result).toEqual({
        field: 'field',
        operator: '=',
        value: null
      });
    });

    test('should parse quoted string value', () => {
      const result = parseWhereExpression('message="hello world"');
      expect(result).toEqual({
        field: 'message',
        operator: '=',
        value: 'hello world'
      });
    });

    test('should parse single quoted string value', () => {
      const result = parseWhereExpression("message='hello world'");
      expect(result).toEqual({
        field: 'message',
        operator: '=',
        value: 'hello world'
      });
    });

    test('should parse inequality (!=)', () => {
      const result = parseWhereExpression('level!=error');
      expect(result).toEqual({
        field: 'level',
        operator: '!=',
        value: 'error'
      });
    });

    test('should parse greater than (>)', () => {
      const result = parseWhereExpression('duration>100');
      expect(result).toEqual({
        field: 'duration',
        operator: '>',
        value: 100
      });
    });

    test('should parse less than (<)', () => {
      const result = parseWhereExpression('duration<50');
      expect(result).toEqual({
        field: 'duration',
        operator: '<',
        value: 50
      });
    });

    test('should parse greater than or equal (>=)', () => {
      const result = parseWhereExpression('status>=500');
      expect(result).toEqual({
        field: 'status',
        operator: '>=',
        value: 500
      });
    });

    test('should parse less than or equal (<=)', () => {
      const result = parseWhereExpression('status<=200');
      expect(result).toEqual({
        field: 'status',
        operator: '<=',
        value: 200
      });
    });

    test('should parse with nested field', () => {
      const result = parseWhereExpression('user.id=123');
      expect(result).toEqual({
        field: 'user.id',
        operator: '=',
        value: 123
      });
    });

    test('should parse with whitespace around operator', () => {
      const result = parseWhereExpression('level = error');
      expect(result).toEqual({
        field: 'level',
        operator: '=',
        value: 'error'
      });
    });

    test('should throw error for empty expression', () => {
      expect(() => parseWhereExpression('')).toThrow('cannot be empty');
    });

    test('should throw error for invalid expression without operator', () => {
      expect(() => parseWhereExpression('levelerror')).toThrow('Invalid --where expression');
    });

    test('should throw error for expression without value', () => {
      expect(() => parseWhereExpression('level=')).toThrow('Invalid --where expression');
    });

    test('should throw error for expression without field', () => {
      expect(() => parseWhereExpression('=error')).toThrow('Invalid --where expression');
    });
  });

  describe('buildWherePredicate', () => {
    const testRecord = {
      level: 'error',
      status: 500,
      duration: 120,
      success: false,
      message: 'test message',
      user: {
        id: 123,
        role: 'admin'
      }
    };

    describe('equality (=)', () => {
      test('should match equal string values', () => {
        const predicate = buildWherePredicate('level=error');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should not match unequal string values', () => {
        const predicate = buildWherePredicate('level=info');
        expect(predicate(testRecord)).toBe(false);
      });

      test('should match equal numeric values', () => {
        const predicate = buildWherePredicate('status=500');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should match equal boolean values', () => {
        const predicate = buildWherePredicate('success=false');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should match nested field value', () => {
        const predicate = buildWherePredicate('user.id=123');
        expect(predicate(testRecord)).toBe(true);
      });
    });

    describe('inequality (!=)', () => {
      test('should match unequal values', () => {
        const predicate = buildWherePredicate('level!=info');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should not match equal values', () => {
        const predicate = buildWherePredicate('level!=error');
        expect(predicate(testRecord)).toBe(false);
      });
    });

    describe('greater than (>)', () => {
      test('should match when left > right', () => {
        const predicate = buildWherePredicate('duration>100');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should not match when left < right', () => {
        const predicate = buildWherePredicate('duration>200');
        expect(predicate(testRecord)).toBe(false);
      });

      test('should not match when values are equal', () => {
        const predicate = buildWherePredicate('duration>120');
        expect(predicate(testRecord)).toBe(false);
      });

      test('should return false for different types', () => {
        const predicate = buildWherePredicate('level>100');
        expect(predicate(testRecord)).toBe(false);
      });
    });

    describe('less than (<)', () => {
      test('should match when left < right', () => {
        const predicate = buildWherePredicate('duration<200');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should not match when left > right', () => {
        const predicate = buildWherePredicate('duration<100');
        expect(predicate(testRecord)).toBe(false);
      });
    });

    describe('greater than or equal (>=)', () => {
      test('should match when left > right', () => {
        const predicate = buildWherePredicate('duration>=100');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should match when left == right', () => {
        const predicate = buildWherePredicate('duration>=120');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should not match when left < right', () => {
        const predicate = buildWherePredicate('duration>=200');
        expect(predicate(testRecord)).toBe(false);
      });
    });

    describe('less than or equal (<=)', () => {
      test('should match when left < right', () => {
        const predicate = buildWherePredicate('duration<=200');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should match when left == right', () => {
        const predicate = buildWherePredicate('duration<=120');
        expect(predicate(testRecord)).toBe(true);
      });

      test('should not match when left > right', () => {
        const predicate = buildWherePredicate('duration<=100');
        expect(predicate(testRecord)).toBe(false);
      });
    });

    describe('edge cases', () => {
      test('should return false for undefined field', () => {
        const predicate = buildWherePredicate('nonexistent=value');
        expect(predicate(testRecord)).toBe(false);
      });

      test('should return false for undefined nested field', () => {
        const predicate = buildWherePredicate('user.nonexistent=value');
        expect(predicate(testRecord)).toBe(false);
      });

      test('should handle numeric string comparison', () => {
        const record = { value: '100' };
        const predicate = buildWherePredicate('value=100');
        expect(predicate(record)).toBe(false);
      });
    });
  });
});
