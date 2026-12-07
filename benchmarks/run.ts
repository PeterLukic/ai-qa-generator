import { resolve } from "node:path";
import { evaluate, type EvalResult } from "../lib/evaluation";
import { readSnapshots } from "./readSnapshots";
import { scenarios } from "./scenarios";
import type { BenchmarkSnapshot } from "./types";

type BenchmarkResult = Omit<BenchmarkSnapshot, "output"> & EvalResult;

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

function summarize(results: readonly BenchmarkResult[]) {
  const runs = results.length;
  const passed = results.filter((result) => result.passed).length;
  const averageScore = results.reduce((sum, result) => sum + result.score, 0) / runs;
  return { runs, passed, failed: runs - passed, averageScore };
}

function groupBy(results: readonly BenchmarkResult[], field: "provider" | "workflow") {
  const groups = new Map<string, BenchmarkResult[]>();
  for (const result of results) {
    const key = result[field];
    const group = groups.get(key);
    if (group) group.push(result);
    else groups.set(key, [result]);
  }
  return Object.fromEntries([...groups].map(([key, group]) => [key, summarize(group)] as const));
}

function printGroups(heading: string, groups: Record<string, ReturnType<typeof summarize>>) {
  console.log(`\n${heading}`);
  for (const [label, { runs, passed, averageScore }] of Object.entries(groups)) {
    console.log(`  ${label}: ${runs} run(s), ${passed} passed, avg ${averageScore.toFixed(1)}%`);
  }
}

function run(args: readonly string[]): number {
  if (args.some((arg) => arg !== "--strict" && arg !== "--json")) {
    throw new Error("Usage: npm run benchmark -- [--strict] [--json]");
  }

  const results = readSnapshots(resolve("benchmarks", "snapshots")).map(evaluateSnapshot);
  const totals = summarize(results);
  const providers = groupBy(results, "provider");
  const workflows = groupBy(results, "workflow");

  if (args.includes("--json")) {
    console.log(JSON.stringify({ results, totals, providers, workflows }, null, 2));
  } else {
    for (const result of results) {
      const { passed, score, id, synthetic, workflow, provider, scenarioId, generatorModel, reviewerModel, findings } = result;
      console.log(`${passed ? "PASS" : "FAIL"}  ${id}  ${score.toFixed(1)}%${synthetic ? "  [sample]" : ""}`);
      console.log(`  ${workflow} | ${provider} | ${scenarioId}`);
      console.log(`  generator: ${generatorModel} | reviewer: ${reviewerModel}`);
      for (const { severity, ruleId, message } of findings) {
        console.log(`  ${severity} [${ruleId}] ${message}`);
      }
    }

    console.log(`\n${totals.passed}/${totals.runs} snapshots passed (${totals.failed} failed), avg ${totals.averageScore.toFixed(1)}%.`);
    printGroups("Provider summary", providers);
    printGroups("Workflow summary", workflows);
  }

  return args.includes("--strict") && totals.failed > 0 ? 1 : 0;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch (error) {
  console.error(`Benchmark error: ${error instanceof Error ? error.message : "Unexpected failure."}`);
  process.exitCode = 1;
}
