import type { DomChunk } from "../domChunker";
import type { LlmProvider } from "../llmConfig";
import type { TestFocus } from "../prompts/testFocus";

export type TestCaseFormat = "detailed" | "bdd";

export type TestCaseRequest = {
  dom: string;
  chunks: readonly DomChunk[];
  testFocus: TestFocus;
  testCaseFormat: TestCaseFormat;
};

export type TableTestCase = {
  id: string;
  title: string;
  priority: "P1" | "P2" | "P3";
  testSteps: string[];
  expectedResult: string;
  status: string;
  bugId: string;
};

export type BddScenario = {
  id: string;
  name: string;
  tags: string[];
  given: string[];
  when: string[];
  then: string[];
};

export type GeneratedResult = {
  success: true;
  testFocus: TestFocus;
  model: string;
  workflow: {
    provider: LlmProvider;
    processingMode: "direct" | "chunked";
    originalDomLength: number;
    chunkCount: number;
    analyzedChunks: number;
    sourceContextLength: number;
    testFocus: TestFocus;
    maximumTests: number;
    generatorModel: string;
    reviewerModel: string;
    generated: number;
    approved: number;
  };
} & (
  | { format: "detailed"; testCases: TableTestCase[]; feature?: never; scenarios?: never }
  | { format: "bdd"; feature: string; scenarios: BddScenario[]; testCases?: never }
);

export class TestCaseWorkflowError extends Error {
  constructor(message: string, readonly status: 400 | 500) {
    super(message);
    this.name = "TestCaseWorkflowError";
  }
}
