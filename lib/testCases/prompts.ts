import { getBddPrompt } from "../prompts/bddPrompt";
import { getDetailedPrompt } from "../prompts/detailedPrompt";
import {
  getMaxTestsForFocus,
  getTestFocusInstructions,
  type TestFocus,
} from "../prompts/testFocus";
import type { TestCaseFormat } from "./types";

export function getGenerationPrompt(
  format: TestCaseFormat,
  sourceContext: string,
  focus: TestFocus
): string {
  return format === "bdd"
    ? getBddPrompt(sourceContext, focus)
    : getDetailedPrompt(sourceContext, focus);
}

function getSeniorReviewRules(
  format: TestCaseFormat
): string {
  switch (format) {

    // =================================================
    // TABLE TEST CASES
    // =================================================

    case "detailed":
      return `
The selected output format is TABLE TEST CASES.

PURPOSE:

Create a concise professional regression suite
that can be displayed as a table and later
exported to Excel.

The final JSON MUST preserve EXACTLY this structure:

{
  "testCases": [
    {
      "id": "TC_001",
      "title": "Clear regression test title",
      "priority": "P1",
      "testSteps": [
        "First tester action",
        "Second tester action"
      ],
      "expectedResult": "Main observable expected result",
      "status": "Not Executed",
      "bugId": ""
    }
  ]
}

TABLE TEST CASE RULES:

- Each test must have ONE clear objective.
- Keep test steps concise.
- Test steps must describe tester/user actions.
- Do not put expected results inside testSteps.
- expectedResult describes the main observable
  outcome of the test.
- Use only P1, P2, or P3 priority.
- status MUST always be "Not Executed".
- bugId MUST always be "".
- Never invent Pass, Fail, Blocked, or defects.

PRIORITY MEANING:

P1 = Core or business-critical regression coverage.
P2 = Important regression coverage.
P3 = Useful but lower-risk regression coverage.

Do NOT generate fields such as:

- description
- preconditions
- inputData
- actualResult
- testEnvironment
- executionStatus
- bugSeverity
- bugPriority
- notes

Those fields are no longer part of the
Table Test Case format.
`;

    // =================================================
    // BDD / GHERKIN
    // =================================================

    case "bdd":
      return `
The selected output format is BDD / GHERKIN.

PURPOSE:

Create concise, business-readable,
automation-friendly behavioral scenarios.

The final JSON MUST preserve EXACTLY this structure:

{
  "feature": "Clear user-facing feature name",
  "scenarios": [
    {
      "id": "BDD_001",
      "name": "Clear business-readable scenario name",
      "tags": [
        "@regression",
        "@positive"
      ],
      "given": [
        "starting condition"
      ],
      "when": [
        "important user action"
      ],
      "then": [
        "observable expected behavior"
      ]
    }
  ]
}

BDD RULES:

- Every scenario MUST contain @regression.
- Add @smoke only when appropriate.
- Add @positive for successful valid behavior.
- Add @negative for invalid/rejected behavior.
- Add @edge for meaningful boundaries.
- Use Given / When / Then correctly.
- Use And only through additional array items.
- Keep scenarios concise.
- Write from the user/business perspective.
- Do not write technical DOM implementation
  inside Gherkin steps.
`;

    default:
      return "";
  }
}

export function buildChunkedQaContext(analyses: readonly Record<string, unknown>[]): string {

  return `
=====================================================
PRE-ANALYZED APPLICATION QA EVIDENCE
=====================================================

The original application DOM was too large to send
to the generation model directly.

It was divided into semantic DOM chunks.

Each chunk was independently analyzed by a QA agent.

The JSON below contains QA-relevant evidence extracted
from those chunks.

IMPORTANT:

- Treat this evidence as the source of truth.
- Do not assume functionality not represented here.
- Information may originate from different pages,
  screens, modules, or sections of the application.
- Deduplicate equivalent functionality.
- Prefer user-facing and business-relevant behavior.
- Do not invent missing relationships between modules.
- Do not invent backend behavior.
- Do not invent exact messages.
- Do not invent redirects.
- Do not invent business rules.

CHUNK ANALYSES:

${JSON.stringify(
    analyses,
    null,
    2
  )}
`;
}

export function getReviewerPrompt(
  format: TestCaseFormat,
  sourceContext: string,
  focus: TestFocus,
  generatorData: Record<string, unknown>
): string {
  const maxTests = getMaxTestsForFocus(focus);
  const focusInstructions = getTestFocusInstructions(focus);
  const seniorReviewRules = getSeniorReviewRules(format);

  return `
You are an experienced Senior QA Engineer
and QA Automation Strategist.

You are reviewing a regression suite generated
by another AI QA Engineer.

You have:

1. Application QA evidence.
2. The generated QA suite.
3. The selected Test Focus.
4. The required output format.

The application evidence may be either:

- A cleaned DOM for smaller applications.

OR:

- Structured QA evidence extracted from semantic
  DOM chunks for larger applications.

Your responsibility is to produce the FINAL,
high-quality regression suite.

=====================================================
SELECTED TEST FOCUS
=====================================================

${focusInstructions}

=====================================================
MAXIMUM SUITE SIZE
=====================================================

The FINAL suite may contain a MAXIMUM of:

${maxTests}

${format === "bdd"
  ? "BDD scenarios"
  : "Table Test Cases"}

This is a maximum, NOT a target.

If the generated suite contains unnecessary tests,
REMOVE them.

If only 2 or 3 tests provide meaningful regression
protection, return only those tests.

Never keep filler tests simply to reach the maximum.

=====================================================
GENERAL REVIEW RULES
=====================================================

1. Review every generated test case or scenario.

2. Remove duplicate coverage.

3. Remove low-value coverage.

4. Remove cosmetic checks.

5. Remove implementation-detail checks.

6. Remove tests that provide little regression value.

7. Improve unclear test/scenario names.

8. Improve steps when necessary.

9. Improve expected results when necessary.

10. Correct priority or tags when necessary.

11. Remove unsupported assumptions.

12. Do not invent functionality that cannot reasonably
    be determined from the supplied evidence.

13. Do not assume:

    - Backend responses.
    - API responses.
    - Database behavior.
    - Redirect destinations.
    - Exact success messages.
    - Exact error messages.
    - Additional pages.
    - Roles.
    - Permissions.
    - Business rules.

    unless supported by the supplied evidence.

14. Prefer user-facing behavior.

15. Prefer business-critical functionality.

16. Prefer scenarios worth automating and
    maintaining long-term.

17. Keep the final suite concise.

18. Preserve the required JSON structure EXACTLY.

19. Respect the selected Test Focus.

20. Respect the maximum suite size.

21. Never invent filler coverage.

=====================================================
AUTOMATION VALUE
=====================================================

Think like a QA Automation Engineer building
the foundation of a regression framework.

Ask:

"Would this test be valuable enough to automate
and maintain?"

If the answer is no, remove it.

The purpose is NOT maximum test quantity.

The purpose is maximum regression value
with minimum unnecessary maintenance.

=====================================================
APPLICATION EVIDENCE
=====================================================

${sourceContext}

=====================================================
FORMAT RULES
=====================================================

${seniorReviewRules}

=====================================================
GENERATED QA SUITE
=====================================================

${JSON.stringify(
      generatorData,
      null,
      2
    )}

=====================================================
FINAL RESPONSE
=====================================================

Return ONLY valid JSON.

Do not return Markdown.

Do not use code fences.

Do not include explanations before or after JSON.
`;
}
