import "client-only";

import { parseConnectionBaseUrl } from "../connectionTest";
import { asRecord, postLlmJson, readTextCompletion, validateLlmRequest } from "./http";
import { LlmProviderError, type LlmCallOptions, type LlmRequest, type LlmResponse } from "./types";

export type OllamaConfig = {
  baseUrl: string;
  apiKey?: string;
};

export async function callOllamaLLM(
  config: OllamaConfig,
  request: LlmRequest,
  options: LlmCallOptions = {}
): Promise<LlmResponse> {
  if (typeof window === "undefined") {
    throw new LlmProviderError("ollama", "wrong_runtime", "Ollama chat must run in the user's browser.");
  }

  const url = parseConnectionBaseUrl(config.baseUrl);
  if (!url || url.search) {
    throw new LlmProviderError("ollama", "invalid_config", "Enter an HTTP or HTTPS Ollama Base URL without credentials or a query string.");
  }

  url.pathname = url.pathname.replace(/\/+$/, "") + "/api/chat";
  const model = validateLlmRequest("ollama", request);
  const apiKey = config.apiKey?.trim();
  const response = asRecord(await postLlmJson(
    "ollama",
    url,
    apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    {
      model,
      messages: request.messages,
      stream: false,
      options: {
        temperature: request.temperature,
        num_predict: request.maxTokens,
      },
    },
    options
  ));

  return readTextCompletion("ollama", model, asRecord(response?.message)?.content, response?.model);
}
