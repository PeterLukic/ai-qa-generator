import "server-only";

import { Readable } from "node:stream";

import {
  buildCustomEndpoint,
  postPinnedCustom,
  prepareCustomGateway,
  resolvePublicGateway,
  type CustomGatewayConfig,
} from "./customTransport";
import { postLlmJson, readOpenAiCompletion, validateLlmRequest } from "./http";
import type { LlmCallOptions, LlmFetch, LlmRequest, LlmResponse } from "./types";

export type CustomConfig = CustomGatewayConfig;

const fetchCustomGateway: LlmFetch = async (target, init) => {
  const url = new URL(target);
  const signal = init.signal ?? undefined;
  const address = await resolvePublicGateway(url, signal);
  const headers = Object.fromEntries(new Headers(init.headers));
  const response = await postPinnedCustom(url, address, headers, init.body, signal);
  const status = response.statusCode ?? 502;

  // Only successful completions have a body the caller needs. Node HTTPS does not follow redirects.
  if (status < 200 || status >= 300 || status === 204 || status === 205) {
    response.destroy();
    return new Response(null, { status: status < 200 || status > 599 ? 502 : status });
  }

  const stream = Readable.toWeb(response) as ReadableStream<Uint8Array>;
  return new Response(stream, { status });
};

export async function callCustomLLM(
  config: CustomConfig,
  request: LlmRequest,
  options: LlmCallOptions = {}
): Promise<LlmResponse> {
  const model = validateLlmRequest("custom", request);
  const gateway = prepareCustomGateway(config);
  const url = buildCustomEndpoint(gateway.baseUrl, model, gateway.apiVersion);
  const response = await postLlmJson(
    "custom",
    url,
    gateway.headers,
    {
      messages: request.messages,
      temperature: request.temperature,
      max_completion_tokens: request.maxTokens,
    },
    { ...options, fetch: options.fetch ?? fetchCustomGateway }
  );

  return readOpenAiCompletion("custom", model, response);
}
