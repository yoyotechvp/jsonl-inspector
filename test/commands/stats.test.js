import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runCli, getFixturePath } from "../helper.js";

function parseStatsOutput(output) {
  return JSON.parse(output.trim());
}

describe("stats command", () => {
  describe("count operation (default)", () => {
    it("should count records by field value", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "active"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.field, "active");
      assert.equal(stats.op, "count");
      assert.equal(stats.validJsonCount, 5);
      assert.equal(stats.invalidJsonCount, 1);

      const trueGroup = stats.groups.find((g) => g.key === true);
      const falseGroup = stats.groups.find((g) => g.key === false);
      assert.equal(trueGroup.count, 3);
      assert.equal(falseGroup.count, 2);
    });

    it("should count by string field", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "name"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.groups.length, 5);
      stats.groups.forEach((g) => {
        assert.equal(g.count, 1);
      });
    });

    it("should count by nested field", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "meta.level"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      const adminGroup = stats.groups.find((g) => g.key === "admin");
      const userGroup = stats.groups.find((g) => g.key === "user");
      const guestGroup = stats.groups.find((g) => g.key === "guest");

      assert.equal(adminGroup.count, 2);
      assert.equal(userGroup.count, 2);
      assert.equal(guestGroup.count, 1);
    });
  });

  describe("sum operation", () => {
    it("should sum numeric values by group", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("numbers.jsonl"),
        "--field",
        "id",
        "--op",
        "sum",
        "--value-field",
        "value"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.op, "sum");

      const group1 = stats.groups.find((g) => g.key === 1);
      const group2 = stats.groups.find((g) => g.key === 2);
      const group3 = stats.groups.find((g) => g.key === 3);

      assert.equal(group1.result, 10);
      assert.equal(group2.result, 20);
      assert.equal(group3.result, 30);
    });
  });

  describe("avg operation", () => {
    it("should calculate average by group", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "meta.level",
        "--op",
        "avg",
        "--value-field",
        "score"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.op, "avg");

      const adminGroup = stats.groups.find((g) => g.key === "admin");
      assert.ok(adminGroup.result > 0);
      assert.equal(adminGroup.matchedValues, 2);
    });
  });

  describe("min operation", () => {
    it("should find minimum value by group", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "active",
        "--op",
        "min",
        "--value-field",
        "age"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.op, "min");

      const trueGroup = stats.groups.find((g) => g.key === true);
      const falseGroup = stats.groups.find((g) => g.key === false);

      assert.equal(trueGroup.result, 28);
      assert.equal(falseGroup.result, 25);
    });
  });

  describe("max operation", () => {
    it("should find maximum value by group", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "active",
        "--op",
        "max",
        "--value-field",
        "age"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.op, "max");

      const trueGroup = stats.groups.find((g) => g.key === true);
      const falseGroup = stats.groups.find((g) => g.key === false);

      assert.equal(trueGroup.result, 35);
      assert.equal(falseGroup.result, 25);
    });
  });

  describe("non-numeric value handling", () => {
    it("should skip non-numeric values and count them", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "name",
        "--op",
        "sum",
        "--value-field",
        "age"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);

      const aliceGroup = stats.groups.find((g) => g.key === "Alice");
      const eveGroup = stats.groups.find((g) => g.key === "Eve");

      assert.equal(aliceGroup.matchedValues, 1);
      assert.equal(aliceGroup.skippedValues, 0);
      assert.equal(eveGroup.matchedValues, 0);
      assert.equal(eveGroup.skippedValues, 1);
    });

    it("should handle null values in value field", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "active",
        "--op",
        "avg",
        "--value-field",
        "age"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);

      const falseGroup = stats.groups.find((g) => g.key === false);
      assert.ok(falseGroup.skippedValues >= 1);
    });

    it("should return null result when no valid numeric values", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "active",
        "--op",
        "sum",
        "--value-field",
        "name"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);

      stats.groups.forEach((g) => {
        assert.equal(g.result, null);
        assert.equal(g.matchedValues, 0);
      });
    });
  });

  describe("pretty output", () => {
    it("should output pretty JSON with --pretty flag", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("simple.jsonl"),
        "--field",
        "id",
        "--pretty"
      ]);

      assert.equal(result.exitCode, 0);
      assert.ok(result.stdout.includes('\n  "field"'));
      assert.ok(result.stdout.includes('\n  "groups"'));
    });
  });

  describe("invalid JSON handling", () => {
    it("should skip invalid JSON lines and count them", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("mixed.jsonl"),
        "--field",
        "id"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.validJsonCount, 1);
      assert.equal(stats.invalidJsonCount, 3);
    });
  });

  describe("stdin input", () => {
    it("should read from stdin when no file is provided", async () => {
      const stdin = '{"level":"error","count":1}\n{"level":"error","count":2}\n{"level":"info","count":3}\n';
      const result = await runCli(
        ["stats", "--field", "level", "--op", "sum", "--value-field", "count"],
        { stdin }
      );

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.groups.length, 2);

      const errorGroup = stats.groups.find((g) => g.key === "error");
      const infoGroup = stats.groups.find((g) => g.key === "info");
      assert.equal(errorGroup.result, 3);
      assert.equal(infoGroup.result, 3);
    });
  });

  describe("error handling", () => {
    it("should fail when --field is missing", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("simple.jsonl")
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("required") || result.stderr.includes("--field"));
    });

    it("should fail when --value-field is missing for non-count operations", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("simple.jsonl"),
        "--field",
        "id",
        "--op",
        "sum"
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("--value-field"));
    });

    it("should fail with unsupported --op value", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("simple.jsonl"),
        "--field",
        "id",
        "--op",
        "invalid"
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("Unsupported"));
    });

    it("should fail when file does not exist", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("nonexistent.jsonl"),
        "--field",
        "id"
      ]);

      assert.notEqual(result.exitCode, 0);
      assert.ok(result.stderr.includes("not found"));
    });
  });

  describe("edge cases", () => {
    it("should handle empty file", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("empty.jsonl"),
        "--field",
        "id"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.validJsonCount, 0);
      assert.equal(stats.groups.length, 0);
    });

    it("should handle undefined field values", async () => {
      const stdin = '{"id":1}\n{"id":2}\n{"other":"value"}\n';
      const result = await runCli(
        ["stats", "--field", "id"],
        { stdin }
      );

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      assert.equal(stats.groups.length, 3);
    });

    it("should handle floating point numbers", async () => {
      const result = await runCli([
        "stats",
        getFixturePath("test.jsonl"),
        "--field",
        "active",
        "--op",
        "avg",
        "--value-field",
        "score"
      ]);

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      const trueGroup = stats.groups.find((g) => g.key === true);
      assert.ok(Number.isFinite(trueGroup.result));
    });

    it("should handle very large and small numbers", async () => {
      const stdin = '{"group":"a","value":1e15}\n{"group":"a","value":-1e15}\n{"group":"a","value":10}\n';
      const result = await runCli(
        ["stats", "--field", "group", "--op", "sum", "--value-field", "value"],
        { stdin }
      );

      assert.equal(result.exitCode, 0);
      const stats = parseStatsOutput(result.stdout);
      const groupA = stats.groups.find((g) => g.key === "a");
      assert.equal(groupA.result, 10);
      assert.equal(groupA.matchedValues, 3);
      assert.equal(groupA.skippedValues, 0);
    });
  });
});
