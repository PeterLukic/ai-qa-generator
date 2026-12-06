import type { LlmProvider } from "../llmConfig";

export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type LlmRequest = {
  model: string;
  messages: readonly LlmMessage[];
  temperature?: number;
  maxTokens?: number;
};

export type LlmResponse = {
  provider: LlmProvider;
  content: string;
  model?: string;
};

export type LlmFetch = (url: string | URL, init: RequestInit & { body: string }) => Promise<Response>;

export type LlmCallOptions = {
  signal?: AbortSignal;
  /** An optional fetch override for tests or a trusted transport. */
  fetch?: LlmFetch;
};

export type LlmErrorCode =
  | "invalid_config"
  | "invalid_request"
  | "invalid_response"
  | "unauthorized"
  | "not_found"
  | "request_too_large"
  | "rate_limit"
  | "network_error"
  | "upstream_error"
  | "timeout"
  | "aborted"
  | "wrong_runtime";

export class LlmProviderError extends Error {
  constructor(
    readonly provider: LlmProvider,
    readonly code: LlmErrorCode,
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = "LlmProviderError";
  }
}
