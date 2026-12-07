import type { EvalRule } from "../lib/evaluation";

export { benchmarkProviders, benchmarkWorkflows } from "../lib/benchmark/types";
export type { BenchmarkSnapshot, BenchmarkWorkflow } from "../lib/benchmark/types";

export type BenchmarkScenario = { domain: string } & (
  | { workflow: "steps" | "pom"; rules: readonly EvalRule<string>[] }
  | { workflow: "testCases"; rules: readonly EvalRule<unknown>[] }
);
