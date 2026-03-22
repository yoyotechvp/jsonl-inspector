import { describe, it, before, after } from "node:test";
import assert from "node:assert";
import { execSync } from "node:child_process";
import fs from "node:fs";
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

describe("filter command", () => {
  describe("basic filtering", () => {
    it("should filter by string equality", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "level=error"`);
      const records = getJsonRecords(output);
      
      assert.ok(records.length > 0);
      records.forEach(record => {
        assert.strictEqual(record.level, "error");
      });
    });

    it("should filter by numeric equality", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "status=200"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.strictEqual(record.status, 200);
      });
    });

    it("should filter by greater than", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "status>=500"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.ok(record.status >= 500);
      });
    });

    it("should filter by less than", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "duration<50"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.ok(record.duration < 50);
      });
    });

    it("should filter by not equal", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "level!=error"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.notStrictEqual(record.level, "error");
      });
    });

    it("should filter by boolean value", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "success=true"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.strictEqual(record.success, true);
      });
    });
  });

  describe("nested field filtering", () => {
    it("should filter by nested field", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "user.id=123"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.strictEqual(record.user.id, 123);
      });
    });

    it("should filter by deeply nested field", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "request.method=GET"`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.strictEqual(record.request.method, "GET");
      });
    });
  });

  describe("output options", () => {
    it("should output compact JSON by default", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "level=error"`);
      const jsonLines = output.trim().split("\n").filter(line => line.startsWith("{"));
      
      jsonLines.forEach(line => {
        assert.ok(!line.includes("\n  ")); // Not pretty printed
      });
    });

    it("should output pretty JSON with --pretty flag", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "level=error" --pretty`);
      const jsonLines = output.trim().split("\n").filter(line => line.startsWith("{") || line.startsWith("  "));
      
      assert.ok(jsonLines.some(line => line.includes("  "))); // Has indentation
    });
  });

  describe("stdin input", () => {
    it("should accept input from stdin", () => {
      const input = `{"level":"error","msg":"test1"}
{"level":"info","msg":"test2"}
{"level":"error","msg":"test3"}`;
      
      const output = runCli(`filter --where "level=error"`, input);
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      
      assert.strictEqual(lines.length, 2);
      lines.forEach(line => {
        const record = JSON.parse(line);
        assert.strictEqual(record.level, "error");
      });
    });
  });

  describe("invalid input handling", () => {
    it("should skip invalid JSON lines", () => {
      const output = runCliWithError(`filter "${path.join(fixturesDir, "with-invalid.jsonl")}" --where "level=error"`);
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      
      // Should have 1 valid JSON line (2 invalid lines are skipped)
      assert.strictEqual(lines.length, 1);
    });

    it("should throw error for non-existent file", () => {
      assert.throws(() => {
        runCli(`filter "${path.join(fixturesDir, "non-existent.jsonl")}" --where "level=error"`);
      }, /Input file not found/);
    });

    it("should throw error for missing --where option", () => {
      assert.throws(() => {
        runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}"`);
      }, /required option/);
    });
  });

  describe("edge cases", () => {
    it("should handle empty result", () => {
      const output = runCliWithError(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where "level=nonexistent"`);
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      
      assert.strictEqual(lines.length, 0);
    });

    it("should handle empty file", () => {
      const output = runCliWithError(`filter "${path.join(fixturesDir, "empty.jsonl")}" --where "level=error"`);
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      
      assert.strictEqual(lines.length, 0);
    });

    it("should handle quoted string values", () => {
      const output = runCli(`filter "${path.join(fixturesDir, "valid.jsonl")}" --where 'service="api"'`);
      const records = getJsonRecords(output);
      
      records.forEach(record => {
        assert.strictEqual(record.service, "api");
      });
    });

    it("should filter by null comparison", () => {
      const input = `{"value":null}
{"value":"not null"}`;
      
      const output = runCli(`filter --where "value=null"`, input);
      const records = getJsonRecords(output);
      
      assert.strictEqual(records.length, 1);
      assert.strictEqual(records[0].value, null);
    });
  });
});
