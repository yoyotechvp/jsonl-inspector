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

// Helper function to get JSON records from CLI output (excluding summary lines)
const getJsonRecords = (output) => {
  return output
    .trim()
    .split("\n")
    .filter(line => line.startsWith("{") && !line.startsWith('{"title"'))
    .map(line => JSON.parse(line));
};

describe("select command", () => {
  describe("basic field selection", () => {
    it("should select single field", () => {
      const output = runCli(`select "${path.join(fixturesDir, "valid.jsonl")}" --fields "level"`);
      const records = getJsonRecords(output);
      
      assert.ok(records.length > 0);
      records.forEach(record => {
        assert.deepStrictEqual(Object.keys(record), ["level"]);
        assert.ok(["error", "info", "warn", "debug"].includes(record.level));
      });
    });

    it("should select multiple fields", () => {
      const output = runCli(`select "${path.join(fixturesDir, "valid.jsonl")}" --fields "time,level,message"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.deepStrictEqual(Object.keys(record), ["time", "level", "message"]);
        assert.ok(record.time);
        assert.ok(record.level);
        assert.ok(record.message);
      });
    });

    it("should select all specified fields in order", () => {
      const output = runCli(`select "${path.join(fixturesDir, "valid.jsonl")}" --fields "status,duration,service"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.deepStrictEqual(Object.keys(record), ["status", "duration", "service"]);
        assert.strictEqual(typeof record.status, "number");
        assert.strictEqual(typeof record.duration, "number");
        assert.strictEqual(typeof record.service, "string");
      });
    });
  });

  describe("nested field selection", () => {
    it("should select nested field", () => {
      const output = runCli(`select "${path.join(fixturesDir, "valid.jsonl")}" --fields "user.id,user.role"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.deepStrictEqual(Object.keys(record), ["user.id", "user.role"]);
        assert.strictEqual(typeof record["user.id"], "number");
        assert.strictEqual(typeof record["user.role"], "string");
      });
    });

    it("should select deeply nested field", () => {
      const output = runCli(`select "${path.join(fixturesDir, "valid.jsonl")}" --fields "request.id,request.method,request.path"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.deepStrictEqual(Object.keys(record), ["request.id", "request.method", "request.path"]);
        assert.ok(record["request.id"]);
        assert.ok(record["request.method"]);
        assert.ok(record["request.path"]);
      });
    });

    it("should return undefined for non-existent nested field", () => {
      const input = `{"user":{"id":1}}`;
      const output = runCli(`select --fields "user.nonexistent"`, input);
      const records = getJsonRecords(output);
      
      assert.strictEqual(records.length, 1);
      assert.strictEqual(records[0]["user.nonexistent"], undefined);
    });
  });

  describe("output options", () => {
    it("should output compact JSON by default", () => {
      const output = runCli(`select "${path.join(fixturesDir, "valid.jsonl")}" --fields "level,status"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.ok(record.level);
        assert.ok(typeof record.status === "number");
      });
    });

    it("should output pretty JSON with --pretty flag", () => {
      const output = runCli(`select "${path.join(fixturesDir, "valid.jsonl")}" --fields "level,status" --pretty`);
      
      assert.ok(output.includes("\n"));
      assert.ok(output.includes("  ")); // Has indentation
    });
  });

  describe("stdin input", () => {
    it("should accept input from stdin", () => {
      const input = `{"a":1,"b":2,"c":3}
{"a":4,"b":5,"c":6}`;
      
      const output = runCli(`select --fields "a,c"`, input);
      const records = getJsonRecords(output);
      
      assert.strictEqual(records.length, 2);
      records.forEach(record => {
        assert.deepStrictEqual(Object.keys(record), ["a", "c"]);
      });
    });
  });

  describe("invalid input handling", () => {
    it("should skip invalid JSON lines", () => {
      const output = runCliWithError(`select "${path.join(fixturesDir, "with-invalid.jsonl")}" --fields "level"`);
      const records = getJsonRecords(output);
      
      // Should have 3 valid JSON lines (2 invalid lines are skipped)
      assert.strictEqual(records.length, 3);
    });

    it("should throw error for non-existent file", () => {
      assert.throws(() => {
        runCli(`select "${path.join(fixturesDir, "non-existent.jsonl")}" --fields "level"`);
      }, /Input file not found/);
    });

    it("should throw error for missing --fields option", () => {
      assert.throws(() => {
        runCli(`select "${path.join(fixturesDir, "valid.jsonl")}"`);
      }, /required option/);
    });

    it("should throw error for empty fields", () => {
      assert.throws(() => {
        runCli(`select "${path.join(fixturesDir, "valid.jsonl")}" --fields ""`);
      }, /At least one field must be provided/);
    });
  });

  describe("edge cases", () => {
    it("should handle empty file", () => {
      const output = runCliWithError(`select "${path.join(fixturesDir, "empty.jsonl")}" --fields "level"`);
      
      // Empty file should produce no JSON output lines
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      assert.strictEqual(lines.length, 0);
    });

    it("should handle fields with spaces", () => {
      const input = `{"a":1,"b":2}`;
      const output = runCli(`select --fields "  a  ,  b  "`, input);
      const records = getJsonRecords(output);
      
      assert.deepStrictEqual(Object.keys(records[0]), ["a", "b"]);
    });

    it("should preserve null values", () => {
      const input = `{"a":null,"b":"value"}`;
      const output = runCli(`select --fields "a,b"`, input);
      const records = getJsonRecords(output);
      
      assert.strictEqual(records[0].a, null);
      assert.strictEqual(records[0].b, "value");
    });

    it("should preserve boolean values", () => {
      const input = `{"flag":true,"other":false}`;
      const output = runCli(`select --fields "flag,other"`, input);
      const records = getJsonRecords(output);
      
      assert.strictEqual(records[0].flag, true);
      assert.strictEqual(records[0].other, false);
    });

    it("should preserve numeric values including zero", () => {
      const input = `{"count":0,"total":100}`;
      const output = runCli(`select --fields "count,total"`, input);
      const records = getJsonRecords(output);
      
      assert.strictEqual(records[0].count, 0);
      assert.strictEqual(records[0].total, 100);
    });

    it("should preserve arrays and objects", () => {
      const input = `{"arr":[1,2,3],"obj":{"nested":"value"}}`;
      const output = runCli(`select --fields "arr,obj"`, input);
      const records = getJsonRecords(output);
      
      assert.deepStrictEqual(records[0].arr, [1, 2, 3]);
      assert.deepStrictEqual(records[0].obj, { nested: "value" });
    });
  });
});
