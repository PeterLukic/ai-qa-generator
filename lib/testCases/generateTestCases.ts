import type { DomChunk } from "../domChunker";
import { asRecord } from "../llm/http";
import type { LlmRequest, LlmResponse } from "../llm/types";
import { getChunkAnalysisPrompt } from "../prompts/chunkAnalysisPrompt";
import { ALLOWED_TEST_FOCUS, getMaxTestsForFocus, type TestFocus } from "../prompts/testFocus";
import { buildChunkedQaContext, getGenerationPrompt, getReviewerPrompt } from "./prompts";
import {
  TestCaseWorkflowError,
  type BddScenario,
  type GeneratedResult,
  type TableTestCase,
} from "./types";

const LARGE_DOM_THRESHOLD = 24_000;
const MAX_CHUNKS = 30;
const MAX_CHUNK_LENGTH = 16_000;
const CHUNK_ANALYSIS_MAX_TOKENS = 1_800;
const GENERATION_MAX_TOKENS = 8_192;

type LlmCaller = (request: LlmRequest) => Promise<LlmResponse>;

type Agents = {
  generatorModel: string;
  reviewerModel: string;
  callGenerator: LlmCaller;
  callReviewer: LlmCaller;
};

function validateChunks(chunks: unknown): DomChunk[] {
  if (!Array.isArray(chunks)) {
    throw new TestCaseWorkflowError("Large DOM requires semantic DOM chunks.", 400);
  }
  if (!chunks.length) {
    throw new TestCaseWorkflowError("No DOM chunks were provided.", 400);
  }
  if (chunks.length > MAX_CHUNKS) {
    throw new TestCaseWorkflowError(`Too many DOM chunks. Maximum supported is ${MAX_CHUNKS}.`, 400);
  }

  return chunks.map((value: unknown) => {
    const chunk = asRecord(value);
    if (!chunk || typeof chunk.id !== "string" || !chunk.id) {
      throw new TestCaseWorkflowError("DOM chunk ID is missing.", 400);
    }
    if (typeof chunk.content !== "string" || !chunk.content) {
      throw new TestCaseWorkflowError(`DOM chunk ${chunk.id} has no content.`, 400);
    }
    if (chunk.content.length > MAX_CHUNK_LENGTH) {
      throw new TestCaseWorkflowError(`DOM chunk ${chunk.id} is too large.`, 400);
    }

    return {
      id: chunk.id,
      documentIndex: typeof chunk.documentIndex === "number" ? chunk.documentIndex : 1,
      content: chunk.content,
      length: chunk.content.length,
    };
  });
}

function parseModelJson(content: string, errorMessage: string): Record<string, unknown> {
  try {
    const cleaned = content
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    const data = asRecord(JSON.parse(cleaned));
    if (data) return data;
  } catch {
    // Keep provider output and parse details out of errors and logs.
  }
  throw new TestCaseWorkflowError(errorMessage, 500);
}

function buildRequest(model: string, content: string, maxTokens = GENERATION_MAX_TOKENS): LlmRequest {
  return {
    model,
    messages: [{ role: "user", content }],
    temperature: 0.2,
    maxTokens,
  };
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function readTableTestCase(value: unknown): TableTestCase {
  const item = asRecord(value);
  if (
    !item ||
    typeof item.id !== "string" ||
    typeof item.title !== "string" ||
    (item.priority !== "P1" && item.priority !== "P2" && item.priority !== "P3") ||
    !isStringList(item.testSteps) ||
    typeof item.expectedResult !== "string"
  ) {
    throw new TestCaseWorkflowError("Reviewer model returned an invalid Table Test Case.", 500);
  }
  return {
    id: item.id,
    title: item.title,
    priority: item.priority,
    testSteps: item.testSteps,
    expectedResult: item.expectedResult,
    status: "Not Executed",
    bugId: "",
  };
}

function readBddScenario(value: unknown): BddScenario {
  const item = asRecord(value);
  if (
    !item ||
    typeof item.id !== "string" ||
    typeof item.name !== "string" ||
    !isStringList(item.tags) ||
    !isStringList(item.given) ||
    !isStringList(item.when) ||
    !isStringList(item.then)
  ) {
    throw new TestCaseWorkflowError("Reviewer model returned an invalid BDD scenario.", 500);
  }
  return { id: item.id, name: item.name, tags: item.tags, given: item.given, when: item.when, then: item.then };
}

export async function generateTestCases(
  {
    dom,
    chunks,
    testFocus = "critical",
    testCaseFormat = "detailed",
  }: { dom?: unknown; chunks?: unknown; testFocus?: unknown; testCaseFormat?: unknown },
  { generatorModel, reviewerModel, callGenerator, callReviewer }: Agents
): Promise<GeneratedResult> {
  if (typeof dom !== "string" || !dom.trim()) {
    throw new TestCaseWorkflowError("DOM content is required.", 400);
  }
  if (testCaseFormat !== "detailed" && testCaseFormat !== "bdd") {
    throw new TestCaseWorkflowError("Invalid test case format.", 400);
  }
  if (typeof testFocus !== "string" || !ALLOWED_TEST_FOCUS.includes(testFocus as TestFocus)) {
    throw new TestCaseWorkflowError("Invalid Test Focus.", 400);
  }

  const format = testCaseFormat;
  const focus = testFocus as TestFocus;
  const maximumTests = getMaxTestsForFocus(focus);
  const processingMode: GeneratedResult["workflow"]["processingMode"] =
    dom.length > LARGE_DOM_THRESHOLD ? "chunked" : "direct";
  const domChunks = processingMode === "chunked" ? validateChunks(chunks) : [];
  let sourceContext = dom;

  if (domChunks.length) {
    const analyses: Record<string, unknown>[] = [];
    for (const chunk of domChunks) {
      const response = await callGenerator(buildRequest(
        generatorModel,
        getChunkAnalysisPrompt(chunk.content, chunk.id),
        CHUNK_ANALYSIS_MAX_TOKENS
      ));
      analyses.push(parseModelJson(response.content, `AI analysis failed for DOM chunk ${chunk.id}.`));
    }
    sourceContext = buildChunkedQaContext(analyses);
  }

  const generatorResponse = await callGenerator(buildRequest(
    generatorModel,
    getGenerationPrompt(format, sourceContext, focus)
  ));
  const generatorData = parseModelJson(generatorResponse.content, "Generator model returned invalid JSON.");

  const reviewerResponse = await callReviewer(buildRequest(
    reviewerModel,
    getReviewerPrompt(format, sourceContext, focus, generatorData)
  ));
  const reviewerData = parseModelJson(reviewerResponse.content, "Reviewer model returned invalid JSON.");

  const resultKey = format === "bdd" ? "scenarios" : "testCases";
  const generated = generatorData[resultKey];
  const approved = reviewerData[resultKey];
  if (!Array.isArray(approved)) {
    throw new TestCaseWorkflowError("Reviewer model returned the wrong test case format.", 500);
  }
  const limited = approved.slice(0, maximumTests);
  const result = {
    success: true as const,
    testFocus: focus,
    model: `${generatorModel} + ${reviewerModel}`,
    workflow: {
      provider: reviewerResponse.provider,
      processingMode,
      originalDomLength: dom.length,
      chunkCount: domChunks.length,
      analyzedChunks: domChunks.length,
      sourceContextLength: sourceContext.length,
      testFocus: focus,
      maximumTests,
      generatorModel,
      reviewerModel,
      generated: Array.isArray(generated) ? generated.length : 0,
      approved: limited.length,
    },
  };

  if (format === "bdd") {
    if (typeof reviewerData.feature !== "string") {
      throw new TestCaseWorkflowError("Reviewer model did not return a BDD feature name.", 500);
    }
    return { ...result, format, feature: reviewerData.feature, scenarios: limited.map(readBddScenario) };
  }
  return { ...result, format, testCases: limited.map(readTableTestCase) };
}
