import { evaluate, type EvalFixture } from "../lib/evaluation";
import { pomFixtures } from "./pom/fixtures";
import { stepsFixtures } from "./steps/fixtures";
import { testCaseFixtures } from "./testCases/fixtures";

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
process.exitCode = failures > 0 ? 1 : 0;
