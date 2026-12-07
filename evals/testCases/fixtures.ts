import { createTestCaseRules, type EvalFixture } from "../../lib/evaluation";
import type { BddScenario, GeneratedResult, TableTestCase } from "../../lib/testCases/types";
import { mutation } from "../mutations";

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

function detailedFixture(name: string, test: Omit<TableTestCase, "status" | "bugId">, limit = maximumTests) {
  const output = {
    ...baseResult,
    format: "detailed",
    workflow: { ...workflow, maximumTests: limit },
    testCases: [{ ...test, status: "", bugId: "" }],
  } satisfies GeneratedResult;

  return { name, output, rules: createTestCaseRules(limit) };
}

function bddFixture(name: string, feature: string, scenario: BddScenario) {
  const output = { ...baseResult, format: "bdd", feature, scenarios: [scenario] } satisfies GeneratedResult;
  return { name, output, rules };
}

export const negativeLogin = detailedFixture("Test Cases / negative authentication", {
  id: "AUTH-001",
  title: "Reject an invalid password",
  priority: "P1",
  testSteps: ["Enter the username for the test account.", "Enter an invalid password from Test Data.", "Submit."],
  expectedResult: "Sign-in is denied and the login form remains open.",
});

const checkout = detailedFixture("Test Cases / checkout delivery selection", {
  id: "ORDER-001",
  title: "Recalculate the total when delivery changes",
  priority: "P2",
  testSteps: ["Open checkout with an item in the cart.", "Change the delivery option."],
  expectedResult: "The order summary reflects the selected delivery charge.",
});

const transfer = detailedFixture("Test Cases / banking transfer", {
  id: "TRANSFER-001",
  title: "Review a transfer before confirming",
  priority: "P1",
  testSteps: ["Select a saved beneficiary.", "Enter the transfer amount from Test Data.", "Open the review screen."],
  expectedResult: "The review screen shows the entered amount and selected beneficiary.",
}, 1);

const search = bddFixture("Test Cases / search with no results", "Search", {
  id: "SEARCH-001",
  name: "Show an empty state for an unmatched query",
  tags: ["@search"],
  given: ["the search page is open"],
  when: ["the user searches for a term with no matches"],
  then: ["the empty state is displayed", "the results list is empty"],
});

const edgeCase = detailedFixture("Test Cases / required field with whitespace-only input", {
  id: "FORM-001",
  title: "Reject a value containing only spaces",
  priority: "P2",
  testSteps: ["Enter spaces in the required field.", "Submit the form."],
  expectedResult: "The form stays open and marks the required field as invalid.",
});

export const testCaseFixtures: readonly EvalFixture<unknown>[] = [
  { name: "Test Cases / detailed account profile", output: detailedResult, rules },
  { name: "Test Cases / BDD account profile", output: bddResult, rules },
  negativeLogin, checkout, transfer, search, edgeCase,
];

export const testCaseMutations = [
  mutation(transfer, "test count exceeds limit", ["test-cases.maximum"], (output) => ({
    ...output,
    testCases: [...output.testCases, { ...output.testCases[0], id: "TRANSFER-002" }],
  })),
  mutation(edgeCase, "blank test steps", ["test-cases.steps"], (output) => ({
    ...output,
    testCases: [{ ...output.testCases[0], testSteps: [" "] }],
  })),
  mutation(search, "malformed BDD scenario", ["test-cases.bdd-structure", "test-cases.bdd-steps"], (output) => ({
    ...output,
    scenarios: [{ ...output.scenarios[0], tags: [" "], then: [] }],
  })),
];
