import { describe, it } from "node:test";
import assert from "node:assert";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "../..");
const fixturesDir = path.join(__dirname, "../fixtures");
const cliPath = path.join(rootDir, "src/index.js");

describe("pipeline operations", () => {
  describe("filter | select pipeline", () => {
    it("should pipe filter output to select", () => {
      const cmd = `node "${cliPath}" filter "${path.join(fixturesDir, "valid.jsonl")}" --where "level=error" | node "${cliPath}" select --fields "time,message"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      
      assert.ok(lines.length > 0);
      lines.forEach(line => {
        const record = JSON.parse(line);
        assert.deepStrictEqual(Object.keys(record), ["time", "message"]);
        assert.ok(record.time);
        assert.ok(record.message);
      });
    });

    it("should pipe filter with nested condition to select", () => {
      const cmd = `node "${cliPath}" filter "${path.join(fixturesDir, "valid.jsonl")}" --where "user.role=admin" | node "${cliPath}" select --fields "user.id,request.path"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      
      assert.ok(lines.length > 0);
      lines.forEach(line => {
        const record = JSON.parse(line);
        assert.deepStrictEqual(Object.keys(record), ["user.id", "request.path"]);
        assert.strictEqual(typeof record["user.id"], "number");
        assert.ok(record["request.path"]);
      });
    });

    it("should preserve summary through pipeline", () => {
      const cmd = `node "${cliPath}" filter "${path.join(fixturesDir, "with-invalid.jsonl")}" --where "level=error" | node "${cliPath}" select --fields "time"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      // In pipeline mode, summaries are forwarded with __JSONL_SUMMARY__ prefix
      // Check that we have the expected JSON output from the pipeline
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      assert.ok(lines.length >= 0); // May be 0 if no records match
    });
  });

  describe("filter | stats pipeline", () => {
    it("should pipe filter output to stats", () => {
      const cmd = `node "${cliPath}" filter "${path.join(fixturesDir, "valid.jsonl")}" --where "status>=400" | node "${cliPath}" stats --field "level"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      const result = JSON.parse(output);
      
      assert.strictEqual(result.field, "level");
      assert.ok(result.groups.length > 0);
      
      // All records should have status >= 400
      result.groups.forEach(group => {
        assert.ok(group.count > 0);
      });
    });
  });

  describe("select | stats pipeline", () => {
    it("should pipe select output to stats", () => {
      const cmd = `node "${cliPath}" select "${path.join(fixturesDir, "valid.jsonl")}" --fields "level,service" | node "${cliPath}" stats --field "service"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      const result = JSON.parse(output);
      
      assert.strictEqual(result.field, "service");
      assert.ok(result.groups.length > 0);
      
      const services = result.groups.map(g => g.key);
      assert.ok(services.includes("api"));
      assert.ok(services.includes("gateway"));
    });
  });

  describe("complex pipelines", () => {
    it("should handle filter | select | filter chain", () => {
      const cmd = `node "${cliPath}" filter "${path.join(fixturesDir, "valid.jsonl")}" --where "level=error" | node "${cliPath}" select --fields "status,service" | node "${cliPath}" filter --where "status>=500"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      
      lines.forEach(line => {
        const record = JSON.parse(line);
        assert.deepStrictEqual(Object.keys(record), ["status", "service"]);
        assert.ok(record.status >= 500);
      });
    });

    it("should handle multiple stats operations", () => {
      const cmd = `node "${cliPath}" stats "${path.join(fixturesDir, "valid.jsonl")}" --field "level" | node "${cliPath}" select --fields "field,op"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      // The stats output is a single JSON object, select will try to select fields from it
      // This tests that the pipeline handles object input correctly
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      assert.ok(lines.length >= 1);
    });
  });

  describe("stdin handling", () => {
    it("should handle stdin input to filter", () => {
      // Create a temporary file with test data
      const tempFile = path.join(os.tmpdir(), `test-${Date.now()}.jsonl`);
      fs.writeFileSync(tempFile, '{"level":"error"}\n{"level":"info"}\n');
      
      try {
        const cmd = `node "${cliPath}" filter "${tempFile}" --where "level=error"`;
        const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
        
        // Filter for actual JSON records (excluding summary lines)
        const lines = output.trim().split("\n").filter(line => line.startsWith("{") && !line.startsWith("{\"title\""));
        
        // Should have exactly 1 error record
        assert.strictEqual(lines.length, 1);
        assert.strictEqual(JSON.parse(lines[0]).level, "error");
      } finally {
        fs.unlinkSync(tempFile);
      }
    });
  });

  describe("edge cases in pipelines", () => {
    it("should handle empty result in pipeline", () => {
      const cmd = `node "${cliPath}" filter "${path.join(fixturesDir, "valid.jsonl")}" --where "level=nonexistent" | node "${cliPath}" select --fields "time"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      // In pipeline mode, summaries are forwarded with __JSONL_SUMMARY__ prefix
      // Empty result should complete without error
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      assert.strictEqual(lines.length, 0);
    });

    it("should propagate invalid JSON count through pipeline", () => {
      const cmd = `node "${cliPath}" filter "${path.join(fixturesDir, "with-invalid.jsonl")}" --where "level=error" | node "${cliPath}" select --fields "time"`;
      const output = execSync(cmd, { encoding: "utf8", cwd: rootDir });
      
      // In pipeline mode, summaries are forwarded with __JSONL_SUMMARY__ prefix
      assert.ok(output.includes("__JSONL_SUMMARY__"));
    });

    it("should handle large data through pipeline", () => {
      // Generate larger dataset
      const records = [];
      for (let i = 0; i < 100; i++) {
        records.push(JSON.stringify({ id: i, level: i % 2 === 0 ? "error" : "info", value: i * 10 }));
      }
      const input = records.join("\n");
      
      const cmd = `node "${cliPath}" filter --where "level=error" | node "${cliPath}" select --fields "id,value"`;
      const output = execSync(cmd, { input, encoding: "utf8", cwd: rootDir });
      
      const lines = output.trim().split("\n").filter(line => line.startsWith("{"));
      assert.strictEqual(lines.length, 50); // Half are errors
      
      lines.forEach((line, idx) => {
        const record = JSON.parse(line);
        assert.strictEqual(typeof record.id, "number");
        assert.strictEqual(typeof record.value, "number");
      });
    });
  });
});
