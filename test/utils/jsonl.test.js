import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  processJsonLines,
  createJsonLineWriter,
  createSummary,
  flushSummaries,
  forwardSummaries
} from "../../src/utils/jsonl.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(__dirname, "../fixtures");

describe("jsonl.js", () => {
  describe("processJsonLines", () => {
    it("should process valid JSON lines from file", async () => {
      const records = [];
      const result = await processJsonLines({
        input: path.join(fixturesDir, "valid.jsonl"),
        onRecord: async (record) => {
          records.push(record);
        }
      });

      assert.strictEqual(records.length, 10);
      assert.strictEqual(result.validJsonCount, 10);
      assert.strictEqual(result.invalidJsonCount, 0);
    });

    it("should skip invalid JSON lines", async () => {
      const records = [];
      const result = await processJsonLines({
        input: path.join(fixturesDir, "with-invalid.jsonl"),
        onRecord: async (record) => {
          records.push(record);
        }
      });

      assert.strictEqual(records.length, 3);
      assert.strictEqual(result.validJsonCount, 3);
      assert.strictEqual(result.invalidJsonCount, 2);
    });

    it("should handle empty file", async () => {
      const records = [];
      const result = await processJsonLines({
        input: path.join(fixturesDir, "empty.jsonl"),
        onRecord: async (record) => {
          records.push(record);
        }
      });

      assert.strictEqual(records.length, 0);
      assert.strictEqual(result.validJsonCount, 0);
      assert.strictEqual(result.invalidJsonCount, 0);
    });

    it("should throw error for non-existent file", async () => {
      await assert.rejects(
        processJsonLines({
          input: path.join(fixturesDir, "non-existent.jsonl"),
          onRecord: async () => {}
        }),
        /Input file not found/
      );
    });

    it("should throw error when no input provided in TTY mode", async () => {
      // Save original isTTY value
      const originalIsTTY = process.stdin.isTTY;
      
      try {
        // Mock TTY mode
        process.stdin.isTTY = true;
        
        await assert.rejects(
          processJsonLines({
            onRecord: async () => {}
          }),
          /No input provided/
        );
      } finally {
        // Restore original value
        process.stdin.isTTY = originalIsTTY;
      }
    });

    it("should parse summary lines from input", async () => {
      const summaryContent = `{"test": "data"}
__JSONL_SUMMARY__{"title": "Previous Summary", "actionLabel": "Records", "count": 5, "invalidJsonCount": 0}
{"another": "record"}
`;
      const tempFile = path.join(fixturesDir, "temp-with-summary.jsonl");
      fs.writeFileSync(tempFile, summaryContent);

      try {
        const records = [];
        const result = await processJsonLines({
          input: tempFile,
          onRecord: async (record) => {
            records.push(record);
          }
        });

        assert.strictEqual(records.length, 2);
        assert.strictEqual(result.summaries.length, 1);
        assert.deepStrictEqual(result.summaries[0], {
          title: "Previous Summary",
          actionLabel: "Records",
          count: 5,
          invalidJsonCount: 0
        });
      } finally {
        fs.unlinkSync(tempFile);
      }
    });

    it("should skip malformed summary lines", async () => {
      const summaryContent = `{"test": "data"}
__JSONL_SUMMARY__{invalid json}
{"another": "record"}
`;
      const tempFile = path.join(fixturesDir, "temp-malformed-summary.jsonl");
      fs.writeFileSync(tempFile, summaryContent);

      try {
        const records = [];
        const result = await processJsonLines({
          input: tempFile,
          onRecord: async (record) => {
            records.push(record);
          }
        });

        assert.strictEqual(records.length, 2);
        assert.strictEqual(result.summaries.length, 0);
      } finally {
        fs.unlinkSync(tempFile);
      }
    });

    it("should skip empty lines", async () => {
      const content = `{"a": 1}

{"b": 2}
   
{"c": 3}
`;
      const tempFile = path.join(fixturesDir, "temp-empty-lines.jsonl");
      fs.writeFileSync(tempFile, content);

      try {
        const records = [];
        const result = await processJsonLines({
          input: tempFile,
          onRecord: async (record) => {
            records.push(record);
          }
        });

        assert.strictEqual(records.length, 3);
        assert.strictEqual(result.validJsonCount, 3);
      } finally {
        fs.unlinkSync(tempFile);
      }
    });
  });

  describe("createJsonLineWriter", () => {
    it("should write compact JSON by default", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const writer = createJsonLineWriter(mockOutput);
      writer({ a: 1, b: 2 });

      assert.strictEqual(chunks.length, 1);
      assert.strictEqual(chunks[0], '{"a":1,"b":2}\n');
    });

    it("should write pretty-printed JSON when pretty option is true", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const writer = createJsonLineWriter(mockOutput, { pretty: true });
      writer({ a: 1 });

      assert.strictEqual(chunks.length, 1);
      assert.ok(chunks[0].includes('\n'));
      assert.ok(chunks[0].includes('  '));
    });

    it("should handle nested objects", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const writer = createJsonLineWriter(mockOutput);
      writer({ nested: { a: 1 } });

      assert.strictEqual(chunks[0], '{"nested":{"a":1}}\n');
    });

    it("should handle arrays", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const writer = createJsonLineWriter(mockOutput);
      writer([1, 2, 3]);

      assert.strictEqual(chunks[0], '[1,2,3]\n');
    });

    it("should handle null", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const writer = createJsonLineWriter(mockOutput);
      writer(null);

      assert.strictEqual(chunks[0], 'null\n');
    });

    it("should handle strings", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const writer = createJsonLineWriter(mockOutput);
      writer("hello");

      assert.strictEqual(chunks[0], '"hello"\n');
    });
  });

  describe("createSummary", () => {
    it("should create summary object", () => {
      const summary = createSummary({
        title: "Test Summary",
        actionLabel: "Processed",
        count: 10,
        invalidJsonCount: 2
      });

      assert.deepStrictEqual(summary, {
        title: "Test Summary",
        actionLabel: "Processed",
        count: 10,
        invalidJsonCount: 2
      });
    });
  });

  describe("flushSummaries", () => {
    it("should write summaries to output", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const summaries = [
        { title: "Summary 1", actionLabel: "Records", count: 5, invalidJsonCount: 0 },
        { title: "Summary 2", actionLabel: "Matched", count: 3, invalidJsonCount: 1 }
      ];

      flushSummaries({ output: mockOutput, summaries });

      assert.ok(chunks.length > 0);
      const output = chunks.join('');
      assert.ok(output.includes("Summary 1"));
      assert.ok(output.includes("Summary 2"));
      assert.ok(output.includes("Records: 5"));
      assert.ok(output.includes("Matched: 3"));
    });
  });

  describe("forwardSummaries", () => {
    it("should write summaries with prefix", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const summaries = [
        { title: "Summary 1", actionLabel: "Records", count: 5, invalidJsonCount: 0 }
      ];

      forwardSummaries(mockOutput, summaries);

      assert.strictEqual(chunks.length, 1);
      assert.ok(chunks[0].startsWith("__JSONL_SUMMARY__"));
      assert.ok(chunks[0].includes('"Summary 1"'));
    });

    it("should write multiple summaries", () => {
      const chunks = [];
      const mockOutput = {
        write: (chunk) => chunks.push(chunk)
      };

      const summaries = [
        { title: "Summary 1", actionLabel: "Records", count: 5, invalidJsonCount: 0 },
        { title: "Summary 2", actionLabel: "Matched", count: 3, invalidJsonCount: 1 }
      ];

      forwardSummaries(mockOutput, summaries);

      assert.strictEqual(chunks.length, 2);
      assert.ok(chunks[0].startsWith("__JSONL_SUMMARY__"));
      assert.ok(chunks[1].startsWith("__JSONL_SUMMARY__"));
    });
  });
});
