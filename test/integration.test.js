import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runCli, getFixturePath, parseJsonLines } from "./helper.js";

describe("pipeline integration", () => {
  it("should chain filter and select operations", async () => {
    const result1 = await runCli([
      "filter",
      getFixturePath("test.jsonl"),
      "--where",
      "active=true"
    ]);

    assert.equal(result1.exitCode, 0);

    const result2 = await runCli(
      ["select", "--fields", "id,name"],
      { stdin: result1.stdout }
    );

    assert.equal(result2.exitCode, 0);
    const records = parseJsonLines(result2.stdout);
    assert.equal(records.length, 3);

    records.forEach((r) => {
      assert.deepEqual(Object.keys(r).sort(), ["id", "name"]);
    });
  });

  it("should chain filter and stats operations", async () => {
    const result1 = await runCli([
      "filter",
      getFixturePath("test.jsonl"),
      "--where",
      "active=true"
    ]);

    assert.equal(result1.exitCode, 0);

    const result2 = await runCli(
      ["stats", "--field", "name"],
      { stdin: result1.stdout }
    );

    assert.equal(result2.exitCode, 0);
    const stats = JSON.parse(result2.stdout);
    assert.equal(stats.groups.length, 3);
  });

  it("should chain select and filter operations", async () => {
    const result1 = await runCli([
      "select",
      getFixturePath("test.jsonl"),
      "--fields",
      "id,name,active"
    ]);

    assert.equal(result1.exitCode, 0);

    const result2 = await runCli(
      ["filter", "--where", "active=true"],
      { stdin: result1.stdout }
    );

    assert.equal(result2.exitCode, 0);
    const records = parseJsonLines(result2.stdout);
    assert.equal(records.length, 3);
  });
});

describe("CLI error handling", () => {
  it("should fail with unknown command", async () => {
    const result = await runCli(["unknown"]);
    assert.notEqual(result.exitCode, 0);
  });

  it("should show help when no command provided", async () => {
    const result = await runCli([]);
    assert.ok(result.stdout.includes("Usage") || result.stderr.includes("Usage"));
  });

  it("should show version with --version", async () => {
    const result = await runCli(["--version"]);
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes("1.0.0"));
  });

  it("should show help with --help", async () => {
    const result = await runCli(["--help"]);
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes("jsonl"));
  });

  it("should show command help with filter --help", async () => {
    const result = await runCli(["filter", "--help"]);
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes("--where"));
  });

  it("should show command help with select --help", async () => {
    const result = await runCli(["select", "--help"]);
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes("--fields"));
  });

  it("should show command help with stats --help", async () => {
    const result = await runCli(["stats", "--help"]);
    assert.equal(result.exitCode, 0);
    assert.ok(result.stdout.includes("--field"));
  });

  it("should handle empty stdin input", async () => {
    const result = await runCli(["filter", "--where", "id=1"]);
    assert.equal(result.exitCode, 0);
    const records = parseJsonLines(result.stdout);
    assert.equal(records.length, 0);
  });
});

describe("edge cases with stdin", () => {
  it("should handle single record from stdin", async () => {
    const result = await runCli(
      ["select", "--fields", "id,name"],
      { stdin: '{"id":1,"name":"test"}\n' }
    );

    assert.equal(result.exitCode, 0);
    const records = parseJsonLines(result.stdout);
    assert.equal(records.length, 1);
    assert.equal(records[0].id, 1);
    assert.equal(records[0].name, "test");
  });

  it("should handle filter with stdin", async () => {
    const result = await runCli(
      ["filter", "--where", "level=error"],
      { stdin: '{"level":"error","msg":"test1"}\n{"level":"info","msg":"test2"}\n' }
    );

    assert.equal(result.exitCode, 0);
    const records = parseJsonLines(result.stdout);
    assert.equal(records.length, 1);
    assert.equal(records[0].level, "error");
  });

  it("should handle stats with stdin", async () => {
    const result = await runCli(
      ["stats", "--field", "group", "--op", "sum", "--value-field", "value"],
      { stdin: '{"group":"a","value":10}\n{"group":"a","value":20}\n{"group":"b","value":30}\n' }
    );

    assert.equal(result.exitCode, 0);
    const stats = JSON.parse(result.stdout);
    assert.equal(stats.groups.length, 2);

    const groupA = stats.groups.find((g) => g.key === "a");
    const groupB = stats.groups.find((g) => g.key === "b");
    assert.equal(groupA.result, 30);
    assert.equal(groupB.result, 30);
  });

  it("should skip invalid JSON from stdin", async () => {
    const result = await runCli(
      ["select", "--fields", "id"],
      { stdin: '{"id":1}\ninvalid json\n{"id":2}\n' }
    );

    assert.equal(result.exitCode, 0);
    const records = parseJsonLines(result.stdout);
    assert.equal(records.length, 2);
  });
});
