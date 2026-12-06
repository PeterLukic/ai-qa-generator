import "client-only";

import { asRecord } from "../llm/http";
import { callOllamaLLM } from "../llm/ollama";
import type { LlmRequest } from "../llm/types";
import { loadLlmSettings } from "../llmConfig";
import { generateTestCases } from "./generateTestCases";
import { validateTestCaseProvider } from "./providerConfig";
import { TestCaseWorkflowError, type GeneratedResult, type TestCaseRequest } from "./types";

export async function generateTestCasesFromSettings(
  request: TestCaseRequest,
  signal?: AbortSignal
): Promise<GeneratedResult> {
  const { provider, providers } = loadLlmSettings(window.localStorage, window.sessionStorage);
  const config = validateTestCaseProvider(provider, providers[provider]);

  if (config.provider === "ollama") {
    const { generatorModel, reviewerModel, apiKey, baseUrl } = config;
    const callOllama = (request: LlmRequest) => callOllamaLLM({ apiKey, baseUrl }, request, { signal });
    return generateTestCases(request, {
      generatorModel,
      reviewerModel,
      callGenerator: callOllama,
      callReviewer: callOllama,
    });
  }

  const response = await fetch("/api/generate-tc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...request, ...config }),
    signal,
    redirect: "error",
  });
  const data = asRecord(await response.json().catch(() => null));
  if (!response.ok || data?.success !== true) {
    const message = typeof data?.error === "string" ? data.error : "Failed to generate regression test cases.";
    throw new TestCaseWorkflowError(message, 500);
  }
  return data as GeneratedResult;
}
