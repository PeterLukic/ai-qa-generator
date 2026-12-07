import { accountForm } from "../evals/pom/fixtures";
import { loginFixture } from "../evals/steps/fixtures";
import { orangeHrmCriticalLoginFixture } from "../evals/steps/orangehrmLogin";
import { checkoutFixture, searchFixture, transferFixture } from "../evals/steps/projects";
import { negativeLogin } from "../evals/testCases/fixtures";
import { benchmarkScenarios, type BenchmarkScenarioMetadata } from "../lib/benchmark/scenarios";
import type { EvalRule } from "../lib/evaluation";
import type { BenchmarkScenario } from "./types";

const rulesById = {
  "steps-search": searchFixture.rules,
  "steps-checkout": checkoutFixture.rules,
  "steps-transfer": transferFixture.rules,
  "steps-login": loginFixture.rules,
  "steps-orangehrm-login-critical": orangeHrmCriticalLoginFixture.rules,
  "testcases-login": negativeLogin.rules,
  "pom-playwright-form": accountForm.rules,
} satisfies {
  [Scenario in BenchmarkScenarioMetadata as Scenario["id"]]:
    readonly EvalRule<Scenario["workflow"] extends "testCases" ? unknown : string>[];
};

export const scenarios: ReadonlyMap<string, BenchmarkScenario> = new Map(
  benchmarkScenarios.map<[string, BenchmarkScenario]>(({ id, workflow, domain }) => [
    id,
    workflow === "testCases"
      ? { workflow, domain, rules: rulesById[id] }
      : { workflow, domain, rules: rulesById[id] },
  ]),
);
