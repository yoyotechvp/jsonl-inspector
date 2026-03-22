import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runCli, getFixturePath, parseJsonLines, parseSummaryLines } from "../helper.js";

describe("select command", () => {
  describe("basic field selection", () => {
    it("should select single field", async () => {
      const result = await runCli([
        "select",
        getFixturePath("simple.jsonl"),
        "--fields",
        "name"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 2);
      assert.deepEqual(Object.keys(records[0]), ["name"]);
      assert.equal(records[0].name, "test");
      assert.equal(records[1].name, "demo");
    });

    it("should select multiple fields", async () => {
      const result = await runCli([
        "select",
        getFixturePath("test.jsonl"),
        "--fields",
        "id,name,age"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 5);
      records.forEach((r) => {
        assert.deepEqual(Object.keys(r).sort(), ["age", "id", "name"]);
      });
    });

    it("should handle whitespace in field list", async () => {
      const result = await runCli([
        "select",
        getFixturePath("simple.jsonl"),
        "--fields",
        "  id  ,  name  "
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.deepEqual(Object.keys(records[0]).sort(), ["id", "name"]);
    });
  });

  describe("nested field selection", () => {
    it("should select nested field", async () => {
      const result = await runCli([
        "select",
        getFixturePath("test.jsonl"),
        "--fields",
        "meta.level"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 5);
      records.forEach((r) => {
        assert.ok("meta.level" in r);
      });
    });

    it("should select mixed top-level and nested fields", async () => {
      const result = await runCli([
        "select",
        getFixturePath("test.jsonl"),
        "--fields",
        "id,meta.level,meta.count"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 5);
      records.forEach((r) => {
        assert.deepEqual(Object.keys(r).sort(), ["id", "meta.count", "meta.level"]);
      });
    });
  });

  describe("missing fields", () => {
    it("should include undefined for missing fields", async () => {
      const result = await runCli([
        "select",
        getFixturePath("simple.jsonl"),
        "--fields",
        "id,nonexistent"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records[0].id, 1);
      assert.equal(records[0].nonexistent, undefined);
    });

    it("should include undefined for missing nested fields", async () => {
      const result = await runCli([
        "select",
        getFixturePath("simple.jsonl"),
        "--fields",
        "id,user.name"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records[0]["user.name"], undefined);
    });
  });

  describe("data types", () => {
    it("should preserve number values", async () => {
      const result = await runCli([
        "select",
        getFixturePath("test.jsonl"),
        "--fields",
        "id,age,score"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(typeof records[0].id, "number");
      assert.equal(typeof records[0].age, "number");
      assert.equal(typeof records[0].score, "number");
    });

    it("should preserve boolean values", async () => {
      const result = await runCli([
        "select",
        getFixturePath("test.jsonl"),
        "--fields",
        "active"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(typeof records[0].active, "boolean");
    });

    it("should preserve array values", async () => {
      const result = await runCli([
        "select",
        getFixturePath("test.jsonl"),
        "--fields",
        "tags"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(Array.isArray(records[0].tags));
    });

    it("should preserve null values", async () => {
      const result = await runCli([
        "select",
        getFixturePath("test.jsonl"),
        "--fields",
        "age"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      const eveRecord = records.find((r) => r.age === null);
      assert.ok(eveRecord);
      assert.strictEqual(eveRecord.age, null);
    });
  });

  describe("pretty output", () => {
    it("should output pretty JSON with --pretty flag", async () => {
      const result = await runCli([
        "select",
        getFixturePath("simple.jsonl"),
        "--fields",
        "id,name",
        "--pretty"
      ]);

      assert.equal(result.exitCode, 0);
      assert.ok(result.stdout.includes('\n  "id"'));
      assert.ok(result.stdout.includes('\n  "name"'));
    });
  });

  describe("invalid JSON handling", () => {
    it("should skip invalid JSON lines and continue", async () => {
      const result = await runCli([
        "select",
        getFixturePath("mixed.jsonl"),
        "--fields",
        "id"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 1);
      assert.equal(records[0].id, undefined);
    });
  });

  describe("stdin input", () => {
    it("should read from stdin when no file is provided", async () => {
      const stdin = '{"id":1,"name":"test","extra":"value"}\n{"id":2,"name":"demo"}\n';
      const result = await runCli(
        ["select", "--fields", "id,name"],
        { stdin }
      );

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 2);
      assert.deepEqual(Object.keys(records[0]).sort(), ["id", "name"]);
    });
  });

  describe("error handling", () => {
    it("should fail when --fields is missing", async () => {
      const result = await runCli([
        "select",
        getFixturePath("simple.jsonl")
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("required") || result.stderr.includes("--fields"));
    });

    it("should fail when --fields is empty", async () => {
      const result = await runCli([
        "select",
        getFixturePath("simple.jsonl"),
        "--fields",
        ""
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("field"));
    });

    it("should fail when file does not exist", async () => {
      const result = await runCli([
        "select",
        getFixturePath("nonexistent.jsonl"),
        "--fields",
        "id"
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("not found"));
    });
  });

  describe("summary forwarding", () => {
    it("should forward summary lines in pipe mode", async () => {
      const result = await runCli([
        "select",
        getFixturePath("test.jsonl"),
        "--fields",
        "id"
      ]);

      assert.equal(result.exitCode, 0);
      const summaries = parseSummaryLines(result.stdout);
      const selectSummary = summaries.find((s) => s.title === "Select Summary");
      assert.ok(selectSummary);
      assert.equal(selectSummary.count, 5);
    });
  });
});
