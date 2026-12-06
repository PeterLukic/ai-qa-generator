import type { LlmProvider } from "../llmConfig";
import {
  LlmProviderError,
  type LlmCallOptions,
  type LlmRequest,
  type LlmResponse,
} from "./types";

export function validateLlmRequest(provider: LlmProvider, request: LlmRequest): string {
  const model = typeof request.model === "string" ? request.model.trim() : "";
  const { messages, temperature, maxTokens } = request;

  if (!model || !Array.isArray(messages) || messages.length === 0) {
    throw new LlmProviderError(provider, "invalid_request", "A model and at least one message are required.");
  }
  if (messages.some((message) =>
    !message || typeof message.content !== "string" ||
    !["system", "user", "assistant"].includes(message.role)
  )) {
    throw new LlmProviderError(provider, "invalid_request", "Messages must have a supported role and text content.");
  }
  if (temperature !== undefined && !Number.isFinite(temperature)) {
    throw new LlmProviderError(provider, "invalid_request", "Temperature must be a finite number.");
  }
  if (maxTokens !== undefined && (!Number.isSafeInteger(maxTokens) || maxTokens < 1)) {
    throw new LlmProviderError(provider, "invalid_request", "The token limit must be a positive integer.");
  }

  return model;
}

function httpError(provider: LlmProvider, status: number): LlmProviderError {
  switch (status) {
    case 400:
      return new LlmProviderError(provider, "invalid_request", "The provider rejected the request.", status);
    case 401:
    case 403:
      return new LlmProviderError(provider, "unauthorized", "Provider authentication or authorization failed.", status);
    case 404:
      return new LlmProviderError(provider, "not_found", "The model, deployment, or endpoint was not found.", status);
    case 408:
    case 504:
      return new LlmProviderError(provider, "timeout", "The provider request timed out.", status);
    case 413:
      return new LlmProviderError(provider, "request_too_large", "The request exceeds the provider's size limit.", status);
    case 429:
      return new LlmProviderError(provider, "rate_limit", "The provider rate limit was reached.", status);
    default:
      return new LlmProviderError(provider, "upstream_error", "The provider returned an unsuccessful response.", status);
  }
}

function cancellationError(provider: LlmProvider, signal?: AbortSignal, error?: unknown) {
  const reason: unknown = signal?.aborted ? signal.reason : error;
  const name = reason instanceof Error ? reason.name : undefined;

  if (name === "TimeoutError") {
    return new LlmProviderError(provider, "timeout", "The provider request timed out.");
  }
  if (signal?.aborted || name === "AbortError") {
    return new LlmProviderError(provider, "aborted", "The provider request was cancelled.");
  }
}

export async function postLlmJson(
  provider: LlmProvider,
  url: string | URL,
  headers: Record<string, string>,
  payload: object,
  { signal, fetch: fetcher = globalThis.fetch }: LlmCallOptions
): Promise<unknown> {
  const cancelled = cancellationError(provider, signal);
  if (cancelled) throw cancelled;

  let requestHeaders: Headers;
  try {
    requestHeaders = new Headers({ "Content-Type": "application/json", ...headers });
  } catch {
    throw new LlmProviderError(provider, "invalid_config", "Provider credentials or gateway headers are invalid.");
  }

  let response: Response;
  try {
    response = await fetcher(url, {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify(payload),
      signal,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
    });
  } catch (error) {
    const cancelled = cancellationError(provider, signal, error);
    if (cancelled) throw cancelled;
    if (error instanceof LlmProviderError) throw error;

    const message = provider === "ollama"
      ? "Unable to reach Ollama from this browser. Check the Base URL and allowed origin."
      : "Unable to reach the provider.";
    throw new LlmProviderError(provider, "network_error", message);
  }

  try {
    if (signal?.aborted) throw cancellationError(provider, signal);
    if (!response.ok) throw httpError(provider, response.status);

    const result: unknown = await response.json();
    if (signal?.aborted) throw cancellationError(provider, signal);
    return result;
  } catch (error) {
    void response.body?.cancel().catch(() => undefined);
    if (error instanceof LlmProviderError) throw error;
    throw cancellationError(provider, signal, error) ??
      new LlmProviderError(provider, "invalid_response", "The provider did not return valid JSON.");
  }
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
}

export function readTextCompletion(
  provider: LlmProvider,
  requestedModel: string,
  content: unknown,
  model: unknown
): LlmResponse {
  if (typeof content !== "string" || !content.trim()) {
    throw new LlmProviderError(provider, "invalid_response", "The provider returned no text content.");
  }

  return {
    provider,
    model: typeof model === "string" && model.trim() ? model : requestedModel,
    content,
  };
}

export function readOpenAiCompletion(
  provider: LlmProvider,
  requestedModel: string,
  response: unknown
): LlmResponse {
  const data = asRecord(response);
  const choice = Array.isArray(data?.choices) ? asRecord(data.choices[0]) : undefined;

  return readTextCompletion(provider, requestedModel, asRecord(choice?.message)?.content, data?.model);
}
