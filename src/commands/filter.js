import { buildWherePredicate } from "../utils/where.js";
import {
  createJsonLineWriter,
  createSummary,
  flushSummaries,
  forwardSummaries,
  processJsonLines
} from "../utils/jsonl.js";

export function registerFilterCommand(program) {
  program
    .command("filter [input]")
    .description("Filter JSONL records by a field condition")
    .requiredOption("--where <expression>", "Condition such as level=error or status>=500")
    .option("--pretty", "Pretty-print JSON output")
    .action(async (input, options) => {
      const predicate = buildWherePredicate(options.where);
      const writeJson = createJsonLineWriter(process.stdout, { pretty: Boolean(options.pretty) });
      let matchedCount = 0;

      const { invalidJsonCount, summaries } = await processJsonLines({
        input,
        onRecord: async (record) => {
          if (predicate(record)) {
            matchedCount += 1;
            writeJson(record);
          }
        }
      });

      const ownSummary = createSummary({
        title: "Filter Summary",
        actionLabel: "Matched records",
        count: matchedCount,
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
