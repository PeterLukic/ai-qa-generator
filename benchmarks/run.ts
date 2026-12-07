import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { evaluate } from "../lib/evaluation";
import { readSnapshots } from "./readSnapshots";
import { createReport, printReport, renderMarkdown, type BenchmarkResult } from "./report";
import { scenarios } from "./scenarios";
import type { BenchmarkSnapshot } from "./types";

function evaluateSnapshot({ output, ...snapshot }: BenchmarkSnapshot): BenchmarkResult {
  const scenario = scenarios.get(snapshot.scenarioId);
  if (!scenario) throw new Error(`${snapshot.id} references an unknown scenario: ${snapshot.scenarioId}.`);
  if (scenario.workflow !== snapshot.workflow || scenario.domain !== snapshot.domain) {
    throw new Error(`${snapshot.id} must use workflow ${scenario.workflow} and domain ${scenario.domain} for ${snapshot.scenarioId}.`);
  }

  if (scenario.workflow === "testCases") {
    return { ...snapshot, ...evaluate(output, scenario.rules) };
  }
  if (typeof output !== "string") throw new Error(`${snapshot.id} must provide source code as a string.`);
  return { ...snapshot, ...evaluate(output, scenario.rules) };
}

function run(args: readonly string[]): number {
  const options = ["--strict", "--json", "--real-only", "--report"];
  if (args.some((arg) => !options.includes(arg))) {
    throw new Error("Usage: npm run benchmark -- [--strict] [--json] [--real-only] [--report]");
  }

  const realOnly = args.includes("--real-only");
  const snapshots = readSnapshots(resolve("benchmarks", "snapshots"));
  if (snapshots.length === 0 && !realOnly) {
    throw new Error("No benchmark snapshot JSON files were found.");
  }
  const report = createReport(snapshots
    .filter((snapshot) => !realOnly || snapshot.synthetic !== true)
    .map(evaluateSnapshot));

  const writeReport = args.includes("--report");
  if (writeReport) {
    writeFileSync(resolve("benchmarks", "report.md"), renderMarkdown(report, new Date().toISOString()), "utf8");
  }
  if (args.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printReport(report);
    if (writeReport) console.log("\nReport written to benchmarks/report.md");
  }

  return args.includes("--strict") && report.totals.failed > 0 ? 1 : 0;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch (error) {
  console.error(`Benchmark error: ${error instanceof Error ? error.message : "Unexpected failure."}`);
  process.exitCode = 1;
}
