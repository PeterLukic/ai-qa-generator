import { check } from "./rules";
import type { EvalRule } from "./types";

function record(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function entries(output: unknown): readonly unknown[] | undefined {
  const result = record(output);
  const items = result?.format === "detailed" ? result.testCases :
    result?.format === "bdd" ? result.scenarios : undefined;
  return Array.isArray(items) ? items : undefined;
}

function entriesMatch(output: unknown, predicate: (entry: Record<string, unknown>) => boolean): boolean {
  // The format and entries rules report an invalid container directly.
  return entries(output)?.every((item) => {
    const entry = record(item);
    return entry !== undefined && predicate(entry);
  }) ?? true;
}

function hasStepLines(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString);
}

export function createTestCaseRules(maximumTests: number): readonly EvalRule<unknown>[] {
  if (!Number.isSafeInteger(maximumTests) || maximumTests < 0) {
    throw new RangeError("The maximum test count must be a non-negative integer.");
  }

  const priorities = new Set(["P1", "P2", "P3"]);
  return [
    check({
      id: "test-cases.success",
      description: "The result must have success set to true.",
    }, (output) => record(output)?.success === true),
    check({
      id: "test-cases.format",
      description: "The result format must be detailed or bdd.",
    }, (output) => {
      const format = record(output)?.format;
      return format === "detailed" || format === "bdd";
    }),
    check({
      id: "test-cases.entries",
      description: "Provide a testCases array for detailed output or a scenarios array for BDD.",
    }, (output) => entries(output) !== undefined),
    check({
      id: "test-cases.maximum",
      description: `The result may contain at most ${maximumTests} tests or scenarios.`,
    }, (output) => (entries(output)?.length ?? 0) <= maximumTests),
    check({
      id: "test-cases.ids",
      description: "Each test case or scenario must have a non-empty ID.",
    }, (output) => entriesMatch(output, (entry) => isNonEmptyString(entry.id))),
    check({
      id: "test-cases.titles",
      description: "Each detailed test case must have a title and each BDD scenario must have a name.",
    }, (output) => {
      const field = record(output)?.format === "bdd" ? "name" : "title";
      return entriesMatch(output, (entry) => isNonEmptyString(entry[field]));
    }),
    check({
      id: "test-cases.priorities",
      description: "Each detailed test case must have priority P1, P2, or P3.",
    }, (output) => record(output)?.format !== "detailed" ||
      entriesMatch(output, (entry) => typeof entry.priority === "string" && priorities.has(entry.priority))),
    check({
      id: "test-cases.steps",
      description: "Each detailed test case must have at least one non-empty step.",
    }, (output) => record(output)?.format !== "detailed" ||
      entriesMatch(output, (entry) => hasStepLines(entry.testSteps))),
    check({
      id: "test-cases.expected-results",
      description: "Each detailed test case must have a non-empty expected result.",
    }, (output) => record(output)?.format !== "detailed" ||
      entriesMatch(output, (entry) => isNonEmptyString(entry.expectedResult))),
    check({
      id: "test-cases.bdd-structure",
      description: "BDD output must have a feature and each scenario must have an array of non-empty tags.",
    }, (output) => {
      const result = record(output);
      return result?.format !== "bdd" || (isNonEmptyString(result.feature) &&
        entriesMatch(output, (entry) => Array.isArray(entry.tags) && entry.tags.every(isNonEmptyString)));
    }),
    check({
      id: "test-cases.bdd-steps",
      description: "Each BDD scenario must have non-empty Given, When, and Then steps.",
    }, (output) => record(output)?.format !== "bdd" ||
      entriesMatch(output, (entry) => hasStepLines(entry.given) && hasStepLines(entry.when) && hasStepLines(entry.then))),
  ];
}
