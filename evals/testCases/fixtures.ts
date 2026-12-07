import { createTestCaseRules, type EvalFixture } from "../../lib/evaluation";
import type { GeneratedResult } from "../../lib/testCases/types";

const maximumTests = 3;
const workflow: GeneratedResult["workflow"] = {
  provider: "groq",
  processingMode: "direct",
  originalDomLength: 100,
  chunkCount: 1,
  analyzedChunks: 1,
  sourceContextLength: 100,
  testFocus: "smoke",
  maximumTests,
  generatorModel: "fixture",
  reviewerModel: "fixture",
  generated: 1,
  approved: 1,
};

const baseResult = {
  success: true,
  testFocus: "smoke",
  model: "fixture",
  workflow,
} as const;

const detailedResult = {
  ...baseResult,
  format: "detailed",
  testCases: [{
    id: "TC-001",
    title: "Save a changed display name",
    priority: "P1",
    testSteps: ["Enter a different display name.", "Save changes."],
    expectedResult: "The updated display name appears in the account profile.",
    status: "",
    bugId: "",
  }],
} satisfies GeneratedResult;

const bddResult = {
  ...baseResult,
  format: "bdd",
  feature: "Account profile",
  scenarios: [{
    id: "SC-001",
    name: "Save a changed display name",
    tags: [],
    given: ["the account profile is open"],
    when: ["the user saves a different display name"],
    then: ["the profile shows the updated display name"],
  }],
} satisfies GeneratedResult;

const rules = createTestCaseRules(maximumTests);

export const testCaseFixtures: readonly EvalFixture<unknown>[] = [
  { name: "Test Cases / detailed account profile", output: detailedResult, rules },
  { name: "Test Cases / BDD account profile", output: bddResult, rules },
];
