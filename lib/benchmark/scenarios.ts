import type { BenchmarkWorkflow } from "./types";

export const benchmarkScenarios = [
  { id: "steps-search", workflow: "steps", domain: "search", label: "Search" },
  { id: "steps-checkout", workflow: "steps", domain: "checkout", label: "Checkout" },
  { id: "steps-transfer", workflow: "steps", domain: "banking", label: "Banking transfer" },
  { id: "steps-login", workflow: "steps", domain: "authentication", label: "Generic Login" },
  { id: "steps-orangehrm-login-critical", workflow: "steps", domain: "authentication", label: "OrangeHRM Login — Critical" },
  { id: "testcases-login", workflow: "testCases", domain: "authentication", label: "Negative authentication" },
  { id: "pom-playwright-form", workflow: "pom", domain: "profile", label: "TypeScript Playwright profile form" },
] as const satisfies readonly { id: string; workflow: BenchmarkWorkflow; domain: string; label: string }[];

export type BenchmarkScenarioMetadata = typeof benchmarkScenarios[number];
