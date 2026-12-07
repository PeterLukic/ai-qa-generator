import { getProviderGenerationError } from "../llm/generationConfig";
import { LlmProviderError, type LlmRequest, type LlmResponse } from "../llm/types";
import type { LlmProvider } from "../llmConfig";
import { getStepsPrompt, type StepsPromptInput } from "../prompts/stepsPrompt";
import { getStepsReviewerPrompt } from "../prompts/stepsReviewerPrompt";

export type StepsResult = {
  success: true;
  model: string;
  code: string;
  context: {
    existingSteps: boolean;
    pageManager: boolean;
    testData: boolean;
    utilities: boolean;
  };
  workflow: {
    provider: LlmProvider;
    generatorModel: string;
    reviewerModel: string;
  };
};

export class StepsWorkflowError extends Error {
  constructor(message: string, readonly status: 400 | 500) {
    super(message);
    this.name = "StepsWorkflowError";
  }
}

export function getStepsGenerationError(error: unknown): string {
  if (error instanceof StepsWorkflowError) return error.message;
  return getProviderGenerationError(error) ?? "Failed to generate step definitions.";
}

type LlmCaller = (request: LlmRequest) => Promise<LlmResponse>;

type StepsAgents = {
  generatorModel: string;
  reviewerModel: string;
  callGenerator: LlmCaller;
  callReviewer: LlmCaller;
};

const OPTIONAL_STRING_FIELDS = [
  "existingStepsContent",
  "pageManagerContent",
  "testDataContent",
  "utilitiesContent",
  "featureFileName",
  "pomFileName",
  "existingStepsFileName",
  "pageManagerFileName",
  "testDataFileName",
  "utilitiesFileName",
] as const;

function validateInput(input: Partial<Record<keyof StepsPromptInput, unknown>>): StepsPromptInput {
  const { featureContent, pomContent } = input;
  if (typeof featureContent !== "string" || !featureContent.trim()) {
    throw new StepsWorkflowError("BDD feature content is required.", 400);
  }
  if (typeof pomContent !== "string" || !pomContent.trim()) {
    throw new StepsWorkflowError("Page Object Model content is required.", 400);
  }

  const promptInput: StepsPromptInput = { featureContent, pomContent };
  for (const field of OPTIONAL_STRING_FIELDS) {
    const value = input[field];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string") {
      throw new StepsWorkflowError(`${field} must be a string when supplied.`, 400);
    }
    if (value.trim()) promptInput[field] = value;
  }

  if (promptInput.testDataContent) {
    try {
      JSON.parse(promptInput.testDataContent);
    } catch {
      throw new StepsWorkflowError("Test Data must contain valid JSON.", 400);
    }
  }

  return promptInput;
}

async function requestSource(
  call: LlmCaller,
  model: string,
  prompt: string,
  agent: "Generator" | "Reviewer"
): Promise<{ code: string; provider: LlmProvider }> {
  const noCode = () => new StepsWorkflowError(`${agent} model did not return usable TypeScript source code.`, 500);
  let response: LlmResponse;
  try {
    response = await call({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      maxTokens: 8192,
    });
  } catch (error) {
    if (error instanceof LlmProviderError && error.code === "invalid_response") throw noCode();
    throw error;
  }

  const code = response.content
    .trim()
    .replace(/^```(?:typescript|ts)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  if (!code) throw noCode();
  return { code, provider: response.provider };
}

export async function generateSteps(
  input: Partial<Record<keyof StepsPromptInput, unknown>>,
  { generatorModel, reviewerModel, callGenerator, callReviewer }: StepsAgents
): Promise<StepsResult> {
  const promptInput = validateInput(input);
  const generated = await requestSource(callGenerator, generatorModel, getStepsPrompt(promptInput), "Generator");
  const reviewed = await requestSource(
    callReviewer,
    reviewerModel,
    getStepsReviewerPrompt({ ...promptInput, generatedCode: generated.code }),
    "Reviewer"
  );

  return {
    success: true,
    model: `${generatorModel} + ${reviewerModel}`,
    code: reviewed.code,
    workflow: { provider: reviewed.provider, generatorModel, reviewerModel },
    context: {
      existingSteps: Boolean(promptInput.existingStepsContent),
      pageManager: Boolean(promptInput.pageManagerContent),
      testData: Boolean(promptInput.testDataContent),
      utilities: Boolean(promptInput.utilitiesContent),
    },
  };
}
