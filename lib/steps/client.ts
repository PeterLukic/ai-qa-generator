import "client-only";

import { validateGenerationProvider } from "../llm/generationConfig";
import { asRecord } from "../llm/http";
import { callOllamaLLM } from "../llm/ollama";
import type { LlmRequest } from "../llm/types";
import { loadLlmSettings } from "../llmConfig";
import type { StepsPromptInput } from "../prompts/stepsPrompt";
import { generateSteps, StepsWorkflowError, type StepsResult } from "./generateSteps";

export async function generateStepsFromSettings(
  request: StepsPromptInput,
  signal?: AbortSignal
): Promise<StepsResult> {
  const { provider, providers } = loadLlmSettings(window.localStorage, window.sessionStorage);
  const config = validateGenerationProvider(provider, providers[provider]);

  if (config.provider === "ollama") {
    const { generatorModel, reviewerModel, apiKey, baseUrl } = config;
    const callOllama = (request: LlmRequest) => callOllamaLLM({ apiKey, baseUrl }, request, { signal });
    return generateSteps(request, {
      generatorModel,
      reviewerModel,
      callGenerator: callOllama,
      callReviewer: callOllama,
    });
  }

  const response = await fetch("/api/generate-steps", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...request, ...config }),
    signal,
    redirect: "error",
  });
  const data = asRecord(await response.json().catch(() => null));
  if (!response.ok || data?.success !== true) {
    const message = typeof data?.error === "string" ? data.error : "Failed to generate step definitions.";
    throw new StepsWorkflowError(message, 500);
  }
  return data as StepsResult;
}
