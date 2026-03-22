import { describe, it } from "node:test";
import assert from "node:assert";
import { getNestedValue, parseFieldList } from "../../src/utils/fields.js";

describe("fields.js", () => {
  describe("parseFieldList", () => {
    it("should parse single field", () => {
      const result = parseFieldList("name");
      assert.deepStrictEqual(result, ["name"]);
    });

    it("should parse multiple fields", () => {
      const result = parseFieldList("time,level,message");
      assert.deepStrictEqual(result, ["time", "level", "message"]);
    });

    it("should trim whitespace around fields", () => {
      const result = parseFieldList("  time  ,  level  ,  message  ");
      assert.deepStrictEqual(result, ["time", "level", "message"]);
    });

    it("should handle nested field paths", () => {
      const result = parseFieldList("user.id,user.name");
      assert.deepStrictEqual(result, ["user.id", "user.name"]);
    });

    it("should throw error for empty string", () => {
      assert.throws(() => parseFieldList(""), /At least one field must be provided/);
    });

    it("should throw error for whitespace-only string", () => {
      assert.throws(() => parseFieldList("   "), /At least one field must be provided/);
    });

    it("should throw error for empty fields after splitting", () => {
      assert.throws(() => parseFieldList(",,"), /At least one field must be provided/);
    });

    it("should handle single field with surrounding whitespace", () => {
      const result = parseFieldList("  name  ");
      assert.deepStrictEqual(result, ["name"]);
    });

    it("should handle mixed valid and empty fields", () => {
      const result = parseFieldList("a,,b");
      assert.deepStrictEqual(result, ["a", "b"]);
    });
  });

  describe("getNestedValue", () => {
    const testRecord = {
      id: 1,
      name: "test",
      user: {
        id: 123,
        profile: {
          name: "Alice",
          age: 30
        }
      },
      tags: ["a", "b", "c"],
      metadata: {
        nested: {
          deep: {
            value: "found"
          }
        }
      },
      nullValue: null,
      zeroValue: 0,
      emptyString: "",
      falseValue: false
    };

    it("should get top-level field", () => {
      assert.strictEqual(getNestedValue(testRecord, "id"), 1);
      assert.strictEqual(getNestedValue(testRecord, "name"), "test");
    });

    it("should get nested field with dot notation", () => {
      assert.strictEqual(getNestedValue(testRecord, "user.id"), 123);
      assert.strictEqual(getNestedValue(testRecord, "user.profile.name"), "Alice");
    });

    it("should get deeply nested field", () => {
      assert.strictEqual(getNestedValue(testRecord, "metadata.nested.deep.value"), "found");
    });

    it("should return undefined for non-existent field", () => {
      assert.strictEqual(getNestedValue(testRecord, "nonexistent"), undefined);
    });

    it("should return undefined for non-existent nested path", () => {
      assert.strictEqual(getNestedValue(testRecord, "user.nonexistent"), undefined);
    });

    it("should return undefined for broken nested path", () => {
      assert.strictEqual(getNestedValue(testRecord, "nonexistent.field.path"), undefined);
    });

    it("should return null for null values", () => {
      assert.strictEqual(getNestedValue(testRecord, "nullValue"), null);
    });

    it("should return 0 for zero values", () => {
      assert.strictEqual(getNestedValue(testRecord, "zeroValue"), 0);
    });

    it("should return empty string for empty string values", () => {
      assert.strictEqual(getNestedValue(testRecord, "emptyString"), "");
    });

    it("should return false for false values", () => {
      assert.strictEqual(getNestedValue(testRecord, "falseValue"), false);
    });

    it("should return array for array field", () => {
      assert.deepStrictEqual(getNestedValue(testRecord, "tags"), ["a", "b", "c"]);
    });

    it("should return object for object field", () => {
      assert.deepStrictEqual(getNestedValue(testRecord, "user"), {
        id: 123,
        profile: {
          name: "Alice",
          age: 30
        }
      });
    });

    it("should handle empty path", () => {
      assert.strictEqual(getNestedValue(testRecord, ""), undefined);
    });

    it("should handle path with only dots", () => {
      assert.strictEqual(getNestedValue(testRecord, "."), undefined);
    });

    it("should handle null record", () => {
      assert.strictEqual(getNestedValue(null, "id"), undefined);
    });

    it("should handle undefined record", () => {
      assert.strictEqual(getNestedValue(undefined, "id"), undefined);
    });

    it("should handle path traversing through null", () => {
      const record = { user: null };
      assert.strictEqual(getNestedValue(record, "user.name"), undefined);
    });

    it("should handle path traversing through primitive", () => {
      const record = { user: "string" };
      assert.strictEqual(getNestedValue(record, "user.name"), undefined);
    });

    it("should handle numeric path segments", () => {
      const record = { items: [{ name: "first" }, { name: "second" }] };
      assert.strictEqual(getNestedValue(record, "items.0.name"), "first");
      assert.strictEqual(getNestedValue(record, "items.1.name"), "second");
    });
  });
});
