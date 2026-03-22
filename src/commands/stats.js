import { processJsonLines } from "../utils/jsonl.js";
import { getNestedValue } from "../utils/fields.js";

const SUPPORTED_OPERATIONS = new Set(["count", "sum", "avg", "min", "max"]);

export function registerStatsCommand(program) {
  program
    .command("stats [input]")
    .description("Aggregate JSONL records by field")
    .requiredOption("--field <field>", "Field to group by")
    .option("--op <operation>", "count | sum | avg | min | max", "count")
    .option("--value-field <field>", "Numeric field used by sum/avg/min/max")
    .option("--pretty", "Pretty-print JSON output")
    .action(async (input, options) => {
      const op = String(options.op ?? "count").toLowerCase();
      validateStatsOptions(op, options.valueField);

      const aggregates = new Map();
      const { invalidJsonCount, validJsonCount } = await processJsonLines({
        input,
        onRecord: async (record) => {
          const rawKey = getNestedValue(record, options.field);
          const key = normalizeGroupKey(rawKey);
          const entry = aggregates.get(key) ?? createAggregateBucket(rawKey);

          entry.count += 1;

          if (op !== "count") {
            const numericValue = getNestedValue(record, options.valueField);
            if (typeof numericValue === "number" && Number.isFinite(numericValue)) {
              updateAggregate(entry, op, numericValue);
            } else {
              entry.skippedValues += 1;
            }
          }

          aggregates.set(key, entry);
        }
      });

      const output = {
        field: options.field,
        op,
        validJsonCount,
        invalidJsonCount,
        groups: Array.from(aggregates.entries()).map(([key, entry]) => {
          const group = {
            key: entry.rawKey,
            count: entry.count
          };

          if (op !== "count") {
            group.valueField = options.valueField;
            group.matchedValues = entry.numericCount;
            group.skippedValues = entry.skippedValues;
            group.result = finalizeAggregate(entry, op);
          }

          return group;
        })
      };

      const indentation = options.pretty ? 2 : 0;
      process.stdout.write(`${JSON.stringify(output, null, indentation)}\n`);
    });
}

function validateStatsOptions(op, valueField) {
  if (!SUPPORTED_OPERATIONS.has(op)) {
    throw new Error(`Unsupported --op value: ${op}`);
  }

  if (op !== "count" && !valueField) {
    throw new Error("--value-field is required when --op is not count");
  }
}

function normalizeGroupKey(value) {
  return JSON.stringify(value);
}

function createAggregateBucket(rawKey) {
  return {
    rawKey,
    count: 0,
    numericCount: 0,
    skippedValues: 0,
    sum: 0,
    min: undefined,
    max: undefined
  };
}

function updateAggregate(entry, op, value) {
  entry.numericCount += 1;
  entry.sum += value;
  entry.min = entry.min === undefined ? value : Math.min(entry.min, value);
  entry.max = entry.max === undefined ? value : Math.max(entry.max, value);
}

function finalizeAggregate(entry, op) {
  if (entry.numericCount === 0) {
    return null;
  }

  switch (op) {
    case "sum":
      return entry.sum;
    case "avg":
      return entry.sum / entry.numericCount;
    case "min":
      return entry.min;
    case "max":
      return entry.max;
    default:
      return entry.count;
  }
}
