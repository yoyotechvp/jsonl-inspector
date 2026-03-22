#!/usr/bin/env node

import { Command } from "commander";
import { registerFilterCommand } from "./commands/filter.js";
import { registerSelectCommand } from "./commands/select.js";
import { registerStatsCommand } from "./commands/stats.js";

const program = new Command();

program
  .name("jsonl")
  .description("Query and analyze JSONL logs with streaming I/O")
  .version("1.0.0");

registerFilterCommand(program);
registerSelectCommand(program);
registerStatsCommand(program);

program.parseAsync(process.argv).catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
