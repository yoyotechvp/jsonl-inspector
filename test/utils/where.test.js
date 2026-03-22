import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildWherePredicate, parseWhereExpression } from "../../src/utils/where.js";

describe("parseWhereExpression", () => {
  describe("operator parsing", () => {
    it("should parse = operator", () => {
      const result = parseWhereExpression("level=error");
      assert.deepEqual(result, { field: "level", operator: "=", value: "error" });
    });

    it("should parse != operator", () => {
      const result = parseWhereExpression("level!=error");
      assert.deepEqual(result, { field: "level", operator: "!=", value: "error" });
    });

    it("should parse > operator", () => {
      const result = parseWhereExpression("age>30");
      assert.deepEqual(result, { field: "age", operator: ">", value: 30 });
    });

    it("should parse < operator", () => {
      const result = parseWhereExpression("age<30");
      assert.deepEqual(result, { field: "age", operator: "<", value: 30 });
    });

    it("should parse >= operator", () => {
      const result = parseWhereExpression("age>=30");
      assert.deepEqual(result, { field: "age", operator: ">=", value: 30 });
    });

    it("should parse <= operator", () => {
      const result = parseWhereExpression("age<=30");
      assert.deepEqual(result, { field: "age", operator: "<=", value: 30 });
    });
  });

  describe("value parsing", () => {
    it("should parse numeric values", () => {
      assert.equal(parseWhereExpression("count=42").value, 42);
      assert.equal(parseWhereExpression("count=3.14").value, 3.14);
      assert.equal(parseWhereExpression("count=-10").value, -10);
    });

    it("should parse boolean values", () => {
      assert.equal(parseWhereExpression("active=true").value, true);
      assert.equal(parseWhereExpression("active=false").value, false);
    });

    it("should parse null value", () => {
      assert.equal(parseWhereExpression("value=null").value, null);
    });

    it("should parse double-quoted strings", () => {
      assert.equal(parseWhereExpression('name="hello world"').value, "hello world");
    });

    it("should parse single-quoted strings", () => {
      assert.equal(parseWhereExpression("name='hello world'").value, "hello world");
    });

    it("should treat unquoted non-literal as string", () => {
      assert.equal(parseWhereExpression("level=error").value, "error");
    });
  });

  describe("field parsing", () => {
    it("should parse nested field paths", () => {
      const result = parseWhereExpression("user.id=123");
      assert.equal(result.field, "user.id");
    });

    it("should handle whitespace around field and value", () => {
      const result = parseWhereExpression("  level  =  error  ");
      assert.deepEqual(result, { field: "level", operator: "=", value: "error" });
    });
  });

  describe("error handling", () => {
    it("should throw error for empty expression", () => {
      assert.throws(() => parseWhereExpression(""), /cannot be empty/);
    });

    it("should throw error for whitespace-only expression", () => {
      assert.throws(() => parseWhereExpression("   "), /cannot be empty/);
    });

    it("should throw error for null/undefined expression", () => {
      assert.throws(() => parseWhereExpression(null), /cannot be empty/);
      assert.throws(() => parseWhereExpression(undefined), /cannot be empty/);
    });

    it("should throw error for expression without operator", () => {
      assert.throws(() => parseWhereExpression("nooperator"), /Invalid/);
    });

    it("should throw error for expression with only operator", () => {
      assert.throws(() => parseWhereExpression("=value"), /Invalid/);
      assert.throws(() => parseWhereExpression("field="), /Invalid/);
    });
  });
});

describe("buildWherePredicate", () => {
  describe("equality operators", () => {
    it("should match with = operator for strings", () => {
      const predicate = buildWherePredicate("level=error");
      assert.equal(predicate({ level: "error" }), true);
      assert.equal(predicate({ level: "info" }), false);
    });

    it("should match with = operator for numbers", () => {
      const predicate = buildWherePredicate("count=10");
      assert.equal(predicate({ count: 10 }), true);
      assert.equal(predicate({ count: 5 }), false);
    });

    it("should match with = operator for booleans", () => {
      const predicate = buildWherePredicate("active=true");
      assert.equal(predicate({ active: true }), true);
      assert.equal(predicate({ active: false }), false);
    });

    it("should match with = operator for null", () => {
      const predicate = buildWherePredicate("value=null");
      assert.equal(predicate({ value: null }), true);
      assert.equal(predicate({ value: "null" }), false);
    });

    it("should match with != operator", () => {
      const predicate = buildWherePredicate("level!=error");
      assert.equal(predicate({ level: "error" }), false);
      assert.equal(predicate({ level: "info" }), true);
    });
  });

  describe("comparison operators", () => {
    it("should match with > operator", () => {
      const predicate = buildWherePredicate("age>30");
      assert.equal(predicate({ age: 31 }), true);
      assert.equal(predicate({ age: 30 }), false);
      assert.equal(predicate({ age: 29 }), false);
    });

    it("should match with < operator", () => {
      const predicate = buildWherePredicate("age<30");
      assert.equal(predicate({ age: 29 }), true);
      assert.equal(predicate({ age: 30 }), false);
      assert.equal(predicate({ age: 31 }), false);
    });

    it("should match with >= operator", () => {
      const predicate = buildWherePredicate("age>=30");
      assert.equal(predicate({ age: 31 }), true);
      assert.equal(predicate({ age: 30 }), true);
      assert.equal(predicate({ age: 29 }), false);
    });

    it("should match with <= operator", () => {
      const predicate = buildWherePredicate("age<=30");
      assert.equal(predicate({ age: 29 }), true);
      assert.equal(predicate({ age: 30 }), true);
      assert.equal(predicate({ age: 31 }), false);
    });

    it("should compare strings", () => {
      const predicate = buildWherePredicate("name>Alice");
      assert.equal(predicate({ name: "Bob" }), true);
      assert.equal(predicate({ name: "Alice" }), false);
    });
  });

  describe("type handling", () => {
    it("should return false when comparing different types", () => {
      const predicate = buildWherePredicate("age>30");
      assert.equal(predicate({ age: "40" }), false);
      assert.equal(predicate({ age: null }), false);
      assert.equal(predicate({ age: undefined }), false);
    });

    it("should return false when field is undefined", () => {
      const predicate = buildWherePredicate("missing=value");
      assert.equal(predicate({}), false);
    });

    it("should handle nested fields", () => {
      const predicate = buildWherePredicate("user.id=123");
      assert.equal(predicate({ user: { id: 123 } }), true);
      assert.equal(predicate({ user: { id: 456 } }), false);
      assert.equal(predicate({ user: null }), false);
    });
  });

  describe("edge cases", () => {
    it("should handle zero values", () => {
      const predicate = buildWherePredicate("count=0");
      assert.equal(predicate({ count: 0 }), true);
    });

    it("should handle empty string values", () => {
      const predicate = buildWherePredicate('name=""');
      assert.equal(predicate({ name: "" }), true);
    });

    it("should handle floating point numbers", () => {
      const predicate = buildWherePredicate("score>=85.5");
      assert.equal(predicate({ score: 85.5 }), true);
      assert.equal(predicate({ score: 85.6 }), true);
      assert.equal(predicate({ score: 85.4 }), false);
    });

    it("should handle negative numbers", () => {
      const predicate = buildWherePredicate("value<-5");
      assert.equal(predicate({ value: -6 }), true);
      assert.equal(predicate({ value: -5 }), false);
      assert.equal(predicate({ value: 0 }), false);
    });
  });
});
