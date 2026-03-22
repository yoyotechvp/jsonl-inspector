import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runCli, getFixturePath, parseJsonLines, parseSummaryLines } from "../helper.js";

describe("filter command", () => {
  describe("basic filtering", () => {
    it("should filter records by string equality", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "name=Alice"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 1);
      assert.equal(records[0].name, "Alice");
    });

    it("should filter records by numeric equality", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "id=2"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 1);
      assert.equal(records[0].id, 2);
    });

    it("should filter records by boolean equality", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "active=true"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 3);
      records.forEach((r) => assert.equal(r.active, true));
    });
  });

  describe("comparison operators", () => {
    it("should filter with > operator", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "age>28"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(records.every((r) => r.age > 28));
    });

    it("should filter with < operator", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "age<30"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(records.every((r) => r.age < 30));
    });

    it("should filter with >= operator", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "age>=30"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(records.every((r) => r.age >= 30));
    });

    it("should filter with <= operator", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "age<=30"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(records.every((r) => r.age <= 30));
    });

    it("should filter with != operator", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "name!=Alice"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(records.every((r) => r.name !== "Alice"));
    });
  });

  describe("nested fields", () => {
    it("should filter by nested field", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "meta.level=admin"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(records.every((r) => r.meta.level === "admin"));
    });

    it("should filter by deeply nested field with numeric comparison", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "meta.count>10"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(records.every((r) => r.meta.count > 10));
    });
  });

  describe("floating point numbers", () => {
    it("should filter by float comparison", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "score>=85.0"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.ok(records.every((r) => r.score >= 85.0));
    });
  });

  describe("null handling", () => {
    it("should filter records with null field value", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "age=null"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 1);
      assert.equal(records[0].name, "Eve");
    });
  });

  describe("pretty output", () => {
    it("should output pretty JSON with --pretty flag", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("simple.jsonl"),
        "--where",
        "id=1",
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
        "filter",
        getFixturePath("mixed.jsonl"),
        "--where",
        "valid=true"
      ]);

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 1);
      assert.equal(records[0].valid, true);
    });
  });

  describe("empty results", () => {
    it("should return empty output when no matches", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("simple.jsonl"),
        "--where",
        "name=NonExistent"
      ]);

      assert.equal(result.exitCode, 0);
      const lines = result.stdout.trim().split("\n").filter((l) => l && !l.startsWith("__JSONL_SUMMARY__"));
      assert.equal(lines.length, 0);
    });
  });

  describe("stdin input", () => {
    it("should read from stdin when no file is provided", async () => {
      const stdin = '{"id":1,"level":"error"}\n{"id":2,"level":"info"}\n';
      const result = await runCli(
        ["filter", "--where", "level=error"],
        { stdin }
      );

      assert.equal(result.exitCode, 0);
      const records = parseJsonLines(result.stdout);
      assert.equal(records.length, 1);
      assert.equal(records[0].level, "error");
    });
  });

  describe("error handling", () => {
    it("should fail when --where is missing", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("simple.jsonl")
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("required") || result.stderr.includes("--where"));
    });

    it("should fail with invalid --where expression", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("simple.jsonl"),
        "--where",
        "invalid-expression"
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("Invalid"));
    });

    it("should fail when file does not exist", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("nonexistent.jsonl"),
        "--where",
        "id=1"
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("not found"));
    });
  });

  describe("summary forwarding", () => {
    it("should forward summary lines in pipe mode", async () => {
      const result = await runCli([
        "filter",
        getFixturePath("test.jsonl"),
        "--where",
        "active=true"
      ]);

      assert.equal(result.exitCode, 0);
      const summaries = parseSummaryLines(result.stdout);
      assert.ok(summaries.length > 0);
      const filterSummary = summaries.find((s) => s.title === "Filter Summary");
      assert.ok(filterSummary);
      assert.equal(filterSummary.count, 3);
    });
  });
});
