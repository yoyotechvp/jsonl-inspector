import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseFieldList, getNestedValue } from "../../src/utils/fields.js";

describe("parseFieldList", () => {
  it("should parse comma-separated fields", () => {
    assert.deepEqual(parseFieldList("a,b,c"), ["a", "b", "c"]);
  });

  it("should trim whitespace from fields", () => {
    assert.deepEqual(parseFieldList("  a  ,  b  ,  c  "), ["a", "b", "c"]);
  });

  it("should handle single field", () => {
    assert.deepEqual(parseFieldList("name"), ["name"]);
  });

  it("should handle fields with dots (nested paths)", () => {
    assert.deepEqual(parseFieldList("user.id,user.name"), ["user.id", "user.name"]);
  });

  it("should throw error for empty string", () => {
    assert.throws(() => parseFieldList(""), /At least one field/);
  });

  it("should throw error for whitespace-only string", () => {
    assert.throws(() => parseFieldList("   ,  , "), /At least one field/);
  });

  it("should handle numeric input by converting to string", () => {
    assert.deepEqual(parseFieldList(123), ["123"]);
  });
});

describe("getNestedValue", () => {
  it("should return top-level field value", () => {
    const record = { name: "Alice", age: 30 };
    assert.equal(getNestedValue(record, "name"), "Alice");
    assert.equal(getNestedValue(record, "age"), 30);
  });

  it("should return nested field value using dot notation", () => {
    const record = { user: { id: 123, profile: { email: "test@example.com" } } };
    assert.equal(getNestedValue(record, "user.id"), 123);
    assert.equal(getNestedValue(record, "user.profile.email"), "test@example.com");
  });

  it("should return undefined for non-existent top-level field", () => {
    const record = { name: "Alice" };
    assert.equal(getNestedValue(record, "age"), undefined);
  });

  it("should return undefined for non-existent nested field", () => {
    const record = { user: { id: 123 } };
    assert.equal(getNestedValue(record, "user.name"), undefined);
    assert.equal(getNestedValue(record, "user.profile.email"), undefined);
  });

  it("should return undefined when accessing property on null", () => {
    const record = { user: null };
    assert.equal(getNestedValue(record, "user.id"), undefined);
  });

  it("should return undefined when accessing property on undefined", () => {
    const record = { user: undefined };
    assert.equal(getNestedValue(record, "user.id"), undefined);
  });

  it("should handle null record", () => {
    assert.equal(getNestedValue(null, "name"), undefined);
  });

  it("should handle undefined record", () => {
    assert.equal(getNestedValue(undefined, "name"), undefined);
  });

  it("should handle array values", () => {
    const record = { items: [1, 2, 3] };
    assert.deepEqual(getNestedValue(record, "items"), [1, 2, 3]);
  });

  it("should handle boolean values", () => {
    const record = { active: true, deleted: false };
    assert.equal(getNestedValue(record, "active"), true);
    assert.equal(getNestedValue(record, "deleted"), false);
  });

  it("should handle numeric path by converting to string", () => {
    const record = { "123": "value" };
    assert.equal(getNestedValue(record, 123), "value");
  });
});
