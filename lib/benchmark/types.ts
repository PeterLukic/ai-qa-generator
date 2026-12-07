import type { LlmProvider } from "../llmConfig";

export const benchmarkProviders = ["groq", "ollama", "custom"] as const satisfies readonly LlmProvider[];
export const benchmarkWorkflows = ["steps", "testCases", "pom"] as const;

export type BenchmarkWorkflow = typeof benchmarkWorkflows[number];

export type BenchmarkSnapshot = {
  id: string;
  workflow: BenchmarkWorkflow;
  domain: string;
  provider: typeof benchmarkProviders[number];
  generatorModel: string;
  reviewerModel: string;
  scenarioId: string;
  createdAt?: string;
  notes?: string;
  synthetic?: boolean;
  output: unknown;
};
