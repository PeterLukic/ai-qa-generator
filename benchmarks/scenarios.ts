import { accountForm } from "../evals/pom/fixtures";
import { checkoutFixture, searchFixture, transferFixture } from "../evals/steps/projects";
import { negativeLogin } from "../evals/testCases/fixtures";
import type { BenchmarkScenario } from "./types";

export const scenarios: ReadonlyMap<string, BenchmarkScenario> = new Map<string, BenchmarkScenario>([
  ["steps-search", { workflow: "steps", domain: "search", rules: searchFixture.rules }],
  ["steps-checkout", { workflow: "steps", domain: "checkout", rules: checkoutFixture.rules }],
  ["steps-transfer", { workflow: "steps", domain: "banking", rules: transferFixture.rules }],
  ["testcases-login", { workflow: "testCases", domain: "authentication", rules: negativeLogin.rules }],
  ["pom-playwright-form", { workflow: "pom", domain: "profile", rules: accountForm.rules }],
]);
