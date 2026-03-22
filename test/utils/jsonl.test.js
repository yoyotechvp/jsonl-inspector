import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  processJsonLines,
  createJsonLineWriter,
  createSummary,
  flushSummaries,
  forwardSummaries
} from "../../src/utils/jsonl.js";

describe("processJsonLines", () => {
  const fixturesDir = path.join(import.meta.dirname, "..", "fixtures");

  describe("file input", () => {
    it("should process valid JSONL file", async () => {
      const records = [];
      const result = await processJsonLines({
        input: path.join(fixturesDir, "simple.jsonl"),
        onRecord: async (record) => {
          records.push(record);
        }
      });

      assert.equal(result.validJsonCount, 2);
      assert.equal(result.invalidJsonCount, 0);
      assert.equal(records.length, 2);
      assert.deepEqual(records[0], { id: 1, name: "test" });
      assert.deepEqual(records[1], { id: 2, name: "demo" });
    });

    it("should count invalid JSON lines", async () => {
      const records = [];
      const result = await processJsonLines({
        input: path.join(fixturesDir, "mixed.jsonl"),
        onRecord: async (record) => {
          records.push(record);
        }
      });

      assert.equal(result.validJsonCount, 1);
      assert.equal(result.invalidJsonCount, 3);
      assert.equal(records.length, 1);
    });

    it("should handle empty file", async () => {
      const records = [];
      const result = await processJsonLines({
        input: path.join(fixturesDir, "empty.jsonl"),
        onRecord: async (record) => {
          records.push(record);
        }
      });

      assert.equal(result.validJsonCount, 0);
      assert.equal(result.invalidJsonCount, 0);
      assert.equal(records.length, 0);
    });

    it("should throw error for non-existent file", async () => {
      await assert.rejects(
        async () => {
          await processJsonLines({
            input: path.join(fixturesDir, "nonexistent.jsonl"),
            onRecord: async () => {}
          });
        },
        /Input file not found/
      );
    });

    it("should process test.jsonl with various data types", async () => {
      const records = [];
      const result = await processJsonLines({
        input: path.join(fixturesDir, "test.jsonl"),
        onRecord: async (record) => {
          records.push(record);
        }
      });

      assert.equal(result.validJsonCount, 5);
      assert.equal(result.invalidJsonCount, 1);
      assert.equal(records.length, 5);
    });

    it("should process numbers.jsonl", async () => {
      const records = [];
      const result = await processJsonLines({
        input: path.join(fixturesDir, "numbers.jsonl"),
        onRecord: async (record) => {
          records.push(record);
        }
      });

      assert.equal(result.validJsonCount, 3);
      assert.equal(result.invalidJsonCount, 0);
      assert.equal(records.length, 3);
    });
  });

  describe("onRecord callback", () => {
    it("should call onRecord for each valid record", async () => {
      const callOrder = [];
      await processJsonLines({
        input: path.join(fixturesDir, "numbers.jsonl"),
        onRecord: async (record) => {
          callOrder.push(record.id);
        }
      });

      assert.deepEqual(callOrder, [1, 2, 3]);
    });

    it("should pass parsed record to onRecord", async () => {
      let receivedRecord = null;
      await processJsonLines({
        input: path.join(fixturesDir, "simple.jsonl"),
        onRecord: async (record) => {
          receivedRecord = record;
        }
      });

      assert.ok(receivedRecord);
      assert.equal(typeof receivedRecord.id, "number");
      assert.equal(typeof receivedRecord.name, "string");
    });
  });

  describe("return value", () => {
    it("should return counts and summaries", async () => {
      const result = await processJsonLines({
        input: path.join(fixturesDir, "simple.jsonl"),
        onRecord: async () => {}
      });

      assert.ok("validJsonCount" in result);
      assert.ok("invalidJsonCount" in result);
      assert.ok("summaries" in result);
      assert.ok(Array.isArray(result.summaries));
    });
  });
});

describe("createJsonLineWriter", () => {
  it("should write compact JSON by default", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const writer = createJsonLineWriter(mockOutput);
    writer({ id: 1, name: "test" });

    assert.equal(chunks.length, 1);
    assert.equal(chunks[0], '{"id":1,"name":"test"}\n');
  });

  it("should write pretty JSON when pretty option is true", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const writer = createJsonLineWriter(mockOutput, { pretty: true });
    writer({ id: 1, name: "test" });

    assert.equal(chunks.length, 1);
    assert.ok(chunks[0].includes('\n  "id"'));
    assert.ok(chunks[0].includes('\n  "name"'));
  });

  it("should write multiple records", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const writer = createJsonLineWriter(mockOutput);
    writer({ id: 1 });
    writer({ id: 2 });
    writer({ id: 3 });

    assert.equal(chunks.length, 3);
  });

  it("should handle null values", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const writer = createJsonLineWriter(mockOutput);
    writer({ value: null });

    assert.equal(chunks[0], '{"value":null}\n');
  });

  it("should handle nested objects", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const writer = createJsonLineWriter(mockOutput);
    writer({ user: { id: 1, name: "test" } });

    const parsed = JSON.parse(chunks[0]);
    assert.deepEqual(parsed.user, { id: 1, name: "test" });
  });
});

describe("createSummary", () => {
  it("should create summary object", () => {
    const summary = createSummary({
      title: "Test Summary",
      actionLabel: "Processed",
      count: 100,
      invalidJsonCount: 5
    });

    assert.deepEqual(summary, {
      title: "Test Summary",
      actionLabel: "Processed",
      count: 100,
      invalidJsonCount: 5
    });
  });

  it("should handle zero counts", () => {
    const summary = createSummary({
      title: "Empty",
      actionLabel: "Records",
      count: 0,
      invalidJsonCount: 0
    });

    assert.equal(summary.count, 0);
    assert.equal(summary.invalidJsonCount, 0);
  });
});

describe("flushSummaries", () => {
  it("should write summaries to output", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const summaries = [
      { title: "Summary 1", actionLabel: "Records", count: 10, invalidJsonCount: 1 },
      { title: "Summary 2", actionLabel: "Filtered", count: 5, invalidJsonCount: 0 }
    ];

    flushSummaries({ output: mockOutput, summaries });

    const output = chunks.join("");
    assert.ok(output.includes("=== Summary 1 ==="));
    assert.ok(output.includes("Records: 10"));
    assert.ok(output.includes("Invalid JSON skipped: 1"));
    assert.ok(output.includes("=== Summary 2 ==="));
    assert.ok(output.includes("Filtered: 5"));
  });

  it("should handle empty summaries array", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    flushSummaries({ output: mockOutput, summaries: [] });
    assert.equal(chunks.length, 0);
  });

  it("should write each summary as separate block", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const summaries = [
      { title: "A", actionLabel: "X", count: 1, invalidJsonCount: 0 },
      { title: "B", actionLabel: "Y", count: 2, invalidJsonCount: 1 }
    ];

    flushSummaries({ output: mockOutput, summaries });
    assert.equal(chunks.length, 2);
  });
});

describe("forwardSummaries", () => {
  it("should write summaries with prefix to output", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const summaries = [
      { title: "Test", actionLabel: "Records", count: 10, invalidJsonCount: 1 }
    ];

    forwardSummaries(mockOutput, summaries);

    assert.equal(chunks.length, 1);
    assert.ok(chunks[0].startsWith("__JSONL_SUMMARY__"));
    assert.ok(chunks[0].includes('"title":"Test"'));
  });

  it("should handle empty summaries array", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    forwardSummaries(mockOutput, []);
    assert.equal(chunks.length, 0);
  });

  it("should write valid JSON after prefix", () => {
    const chunks = [];
    const mockOutput = {
      write: (chunk) => chunks.push(chunk)
    };

    const summaries = [
      { title: "Test", actionLabel: "Records", count: 10, invalidJsonCount: 1 }
    ];

    forwardSummaries(mockOutput, summaries);

    const jsonPart = chunks[0].slice("__JSONL_SUMMARY__".length);
    const parsed = JSON.parse(jsonPart);
    assert.deepEqual(parsed, summaries[0]);
  });
});
