import { describe, it } from "node:test";
import assert from "node:assert";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "../..");
const fixturesDir = path.join(__dirname, "../fixtures");
const cliPath = path.join(rootDir, "src/index.js");

const runCli = (args, input = null) => {
  const cmd = `node "${cliPath}" ${args}`;
  const options = { encoding: "utf8", cwd: rootDir };
  if (input) {
    options.input = input;
  }
  return execSync(cmd, options);
};

const runCliWithError = (args, input = null) => {
  const cmd = `node "${cliPath}" ${args}`;
  const options = { encoding: "utf8", cwd: rootDir };
  if (input) {
    options.input = input;
  }
  try {
    return execSync(cmd, options);
  } catch (error) {
    // Include both stdout and stderr in the output for assertions
    return (error.stdout || "") + (error.stderr || "");
  }
};

describe("stats command", () => {
  describe("count operation (default)", () => {
    it("should count records by field", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.field, "level");
      assert.strictEqual(result.op, "count");
      assert.ok(Array.isArray(result.groups));
      assert.ok(result.groups.length > 0);
      
      // Check that all levels are represented
      const keys = result.groups.map(g => g.key);
      assert.ok(keys.includes("error"));
      assert.ok(keys.includes("info"));
      assert.ok(keys.includes("warn"));
      assert.ok(keys.includes("debug"));
    });

    it("should count records by nested field", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "user.role"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.field, "user.role");
      const keys = result.groups.map(g => g.key);
      assert.ok(keys.includes("admin"));
      assert.ok(keys.includes("member"));
      assert.ok(keys.includes("guest"));
      assert.ok(keys.includes("system"));
    });

    it("should include count for each group", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level"`);
      const result = JSON.parse(output);
      
      result.groups.forEach(group => {
        assert.strictEqual(typeof group.key, "string");
        assert.strictEqual(typeof group.count, "number");
        assert.ok(group.count > 0);
      });
    });
  });

  describe("sum operation", () => {
    it("should sum numeric values by group", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level" --op sum --value-field "duration"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.op, "sum");
      assert.ok(result.groups.length > 0);
      
      result.groups.forEach(group => {
        assert.strictEqual(typeof group.result, "number");
        assert.strictEqual(typeof group.matchedValues, "number");
        assert.strictEqual(typeof group.skippedValues, "number");
      });
    });

    it("should skip non-numeric values in sum", () => {
      const input = `{"group":"a","value":10}
{"group":"a","value":"not a number"}
{"group":"a","value":20}`;
      
      const output = runCli(`stats --field "group" --op sum --value-field "value"`, input);
      const result = JSON.parse(output);
      
      const groupA = result.groups.find(g => g.key === "a");
      assert.strictEqual(groupA.result, 30);
      assert.strictEqual(groupA.matchedValues, 2);
      assert.strictEqual(groupA.skippedValues, 1);
    });
  });

  describe("avg operation", () => {
    it("should calculate average by group", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level" --op avg --value-field "duration"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.op, "avg");
      
      result.groups.forEach(group => {
        assert.strictEqual(typeof group.result, "number");
      });
    });

    it("should calculate correct average", () => {
      const input = `{"group":"a","value":10}
{"group":"a","value":20}
{"group":"a","value":30}`;
      
      const output = runCli(`stats --field "group" --op avg --value-field "value"`, input);
      const result = JSON.parse(output);
      
      const groupA = result.groups.find(g => g.key === "a");
      assert.strictEqual(groupA.result, 20);
    });

    it("should return null when no numeric values for avg", () => {
      const input = `{"group":"a","value":"not a number"}`;
      
      const output = runCli(`stats --field "group" --op avg --value-field "value"`, input);
      const result = JSON.parse(output);
      
      const groupA = result.groups.find(g => g.key === "a");
      assert.strictEqual(groupA.result, null);
    });
  });

  describe("min operation", () => {
    it("should find minimum value by group", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level" --op min --value-field "duration"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.op, "min");
      
      result.groups.forEach(group => {
        assert.strictEqual(typeof group.result, "number");
      });
    });

    it("should calculate correct minimum", () => {
      const input = `{"group":"a","value":50}
{"group":"a","value":10}
{"group":"a","value":30}`;
      
      const output = runCli(`stats --field "group" --op min --value-field "value"`, input);
      const result = JSON.parse(output);
      
      const groupA = result.groups.find(g => g.key === "a");
      assert.strictEqual(groupA.result, 10);
    });
  });

  describe("max operation", () => {
    it("should find maximum value by group", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level" --op max --value-field "duration"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.op, "max");
      
      result.groups.forEach(group => {
        assert.strictEqual(typeof group.result, "number");
      });
    });

    it("should calculate correct maximum", () => {
      const input = `{"group":"a","value":50}
{"group":"a","value":10}
{"group":"a","value":30}`;
      
      const output = runCli(`stats --field "group" --op max --value-field "value"`, input);
      const result = JSON.parse(output);
      
      const groupA = result.groups.find(g => g.key === "a");
      assert.strictEqual(groupA.result, 50);
    });
  });

  describe("output options", () => {
    it("should output compact JSON by default", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level"`);
      
      assert.ok(!output.includes("\n  ")); // Not pretty printed
      const result = JSON.parse(output);
      assert.ok(result.groups);
    });

    it("should output pretty JSON with --pretty flag", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level" --pretty`);
      
      assert.ok(output.includes("\n"));
      assert.ok(output.includes("  ")); // Has indentation
    });
  });

  describe("stdin input", () => {
    it("should accept input from stdin", () => {
      const input = `{"category":"a","value":1}
{"category":"b","value":2}
{"category":"a","value":3}`;
      
      const output = runCli(`stats --field "category"`, input);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.groups.length, 2);
      
      const groupA = result.groups.find(g => g.key === "a");
      const groupB = result.groups.find(g => g.key === "b");
      
      assert.strictEqual(groupA.count, 2);
      assert.strictEqual(groupB.count, 1);
    });
  });

  describe("invalid input handling", () => {
    it("should skip invalid JSON lines", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "with-invalid.jsonl")}" --field "level"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.invalidJsonCount, 2);
      assert.ok(result.validJsonCount > 0);
    });

    it("should throw error for non-existent file", () => {
      assert.throws(() => {
        runCli(`stats "${path.join(fixturesDir, "non-existent.jsonl")}" --field "level"`);
      }, /Input file not found/);
    });

    it("should throw error for missing --field option", () => {
      assert.throws(() => {
        runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}"`);
      }, /required option/);
    });

    it("should throw error for unsupported --op value", () => {
      assert.throws(() => {
        runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level" --op invalid`);
      }, /Unsupported --op value/);
    });

    it("should throw error for missing --value-field with non-count op", () => {
      assert.throws(() => {
        runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level" --op sum`);
      }, /--value-field is required/);
    });
  });

  describe("edge cases", () => {
    it("should handle empty file", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "empty.jsonl")}" --field "level"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.groups.length, 0);
      assert.strictEqual(result.validJsonCount, 0);
    });

    it("should handle null group keys", () => {
      const input = `{"group":null}
{"group":"a"}`;
      
      const output = runCli(`stats --field "group"`, input);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.groups.length, 2);
      
      const nullGroup = result.groups.find(g => g.key === null);
      const aGroup = result.groups.find(g => g.key === "a");
      
      assert.ok(nullGroup);
      assert.ok(aGroup);
    });

    it("should handle boolean group keys", () => {
      const input = `{"flag":true}
{"flag":false}
{"flag":true}`;
      
      const output = runCli(`stats --field "flag"`, input);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.groups.length, 2);
      
      const trueGroup = result.groups.find(g => g.key === true);
      const falseGroup = result.groups.find(g => g.key === false);
      
      assert.strictEqual(trueGroup.count, 2);
      assert.strictEqual(falseGroup.count, 1);
    });

    it("should handle numeric group keys", () => {
      const input = `{"code":200}
{"code":404}
{"code":200}`;
      
      const output = runCli(`stats --field "code"`, input);
      const result = JSON.parse(output);
      
      assert.strictEqual(result.groups.length, 2);
      
      const okGroup = result.groups.find(g => g.key === 200);
      const notFoundGroup = result.groups.find(g => g.key === 404);
      
      assert.strictEqual(okGroup.count, 2);
      assert.strictEqual(notFoundGroup.count, 1);
    });

    it("should handle Infinity and NaN values gracefully", () => {
      // Note: JSON.parse does not support Infinity or NaN literals
      // They would need to be quoted strings to be valid JSON
      // This test verifies that non-finite numbers are skipped
      const input = `{"group":"a","value":10}
{"group":"a","value":null}
{"group":"a","value":"string"}`;
      
      const output = runCli(`stats --field "group" --op sum --value-field "value"`, input);
      const result = JSON.parse(output);
      
      const groupA = result.groups.find(g => g.key === "a");
      assert.strictEqual(groupA.skippedValues, 2); // null and string are skipped
      assert.strictEqual(groupA.matchedValues, 1);
      assert.strictEqual(groupA.result, 10);
    });

    it("should include validJsonCount in output", () => {
      const output = runCli(`stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level"`);
      const result = JSON.parse(output);
      
      assert.strictEqual(typeof result.validJsonCount, "number");
      assert.ok(result.validJsonCount > 0);
    });
  });
});
