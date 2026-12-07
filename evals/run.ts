import { evaluate, type EvalFixture } from "../lib/evaluation";
import type { EvalMutation } from "./mutations";
import { pomFixtures, pomMutations } from "./pom/fixtures";
import { stepMutations, stepsFixtures } from "./steps/fixtures";
import { testCaseFixtures, testCaseMutations } from "./testCases/fixtures";

function runFixtures<Output>(fixtures: readonly EvalFixture<Output>[]): number {
  let failures = 0;
  for (const fixture of fixtures) {
    const result = evaluate(fixture.output, fixture.rules);
    console.log(`${result.passed ? "PASS" : "FAIL"}  ${fixture.name}  ${result.score.toFixed(1)}%`);
    for (const { severity, ruleId, message } of result.findings) {
      console.log(`  ${severity} [${ruleId}] ${message}`);
    }
    if (!result.passed) failures++;
  }
  return failures;
}

const failures = runFixtures(stepsFixtures) + runFixtures(testCaseFixtures) + runFixtures(pomFixtures);
const total = stepsFixtures.length + testCaseFixtures.length + pomFixtures.length;
console.log(`\n${total - failures}/${total} fixtures passed.`);

function runMutations(mutations: readonly EvalMutation[]): number {
  let failures = 0;

  for (const mutation of mutations) {
    const result = mutation.evaluate();
    const errorIds = result.findings.filter(({ severity }) => severity === "error").map(({ ruleId }) => ruleId);
    const missingIds = mutation.expectedRuleIds.filter((ruleId) => !errorIds.includes(ruleId));
    if (result.passed || missingIds.length > 0) {
      failures++;
      console.log(`FAIL  ${mutation.name}  ${result.score.toFixed(1)}%`);
      console.log(`  Missing expected errors: ${missingIds.join(", ")}`);
      for (const { severity, ruleId, message } of result.findings) {
        console.log(`  ${severity} [${ruleId}] ${message}`);
      }
    }
  }

  console.log(`${mutations.length - failures}/${mutations.length} malformed outputs rejected by the expected rules.`);
  return failures;
}

const mutationFailures = runMutations([...stepMutations, ...testCaseMutations, ...pomMutations]);
process.exitCode = failures + mutationFailures > 0 ? 1 : 0;
