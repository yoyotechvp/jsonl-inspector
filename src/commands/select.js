import {
  createJsonLineWriter,
  createSummary,
  flushSummaries,
  forwardSummaries,
  processJsonLines
} from "../utils/jsonl.js";
import { getNestedValue, parseFieldList } from "../utils/fields.js";

export function registerSelectCommand(program) {
  program
    .command("select [input]")
    .description("Select specific fields from JSONL records")
    .requiredOption("--fields <fields>", "Comma-separated field list")
    .option("--pretty", "Pretty-print JSON output")
    .action(async (input, options) => {
      const fields = parseFieldList(options.fields);
      const writeJson = createJsonLineWriter(process.stdout, { pretty: Boolean(options.pretty) });
      let selectedCount = 0;

      const { invalidJsonCount, summaries } = await processJsonLines({
        input,
        onRecord: async (record) => {
          const selected = {};

          for (const field of fields) {
            selected[field] = getNestedValue(record, field);
          }

          selectedCount += 1;
          writeJson(selected);
        }
      });

      const ownSummary = createSummary({
        title: "Select Summary",
        actionLabel: "Selected records",
        count: selectedCount,
        invalidJsonCount
      });

      const allSummaries = [...summaries, ownSummary];

      if (process.stdout.isTTY) {
        flushSummaries({ output: process.stderr, summaries: allSummaries });
        return;
      }

      forwardSummaries(process.stdout, allSummaries);
    });
}
