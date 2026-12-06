import "server-only";

import { postLlmJson, readOpenAiCompletion, validateLlmRequest } from "./http";
import { LlmProviderError, type LlmCallOptions, type LlmRequest, type LlmResponse } from "./types";

export type GroqConfig = {
  apiKey: string;
  reasoningEffort?: "low" | "medium" | "high";
  includeReasoning?: boolean;
};

export async function callGroq(
  config: GroqConfig,
  request: LlmRequest,
  options: LlmCallOptions = {}
): Promise<LlmResponse> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new LlmProviderError("groq", "invalid_config", "A Groq API key is required.");
  }

  const model = validateLlmRequest("groq", request);
  const response = await postLlmJson(
    "groq",
    "https://api.groq.com/openai/v1/chat/completions",
    { Authorization: `Bearer ${apiKey}` },
    {
      model,
      messages: request.messages,
      temperature: request.temperature,
      max_completion_tokens: request.maxTokens,
      reasoning_effort: config.reasoningEffort,
      include_reasoning: config.includeReasoning,
    },
    options
  );

  return readOpenAiCompletion("groq", model, response);
}
