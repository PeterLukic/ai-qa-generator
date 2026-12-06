import type { LookupAddress } from "node:dns";
import { NextResponse } from "next/server";

import { CONNECTION_TEST_TIMEOUT_MS } from "@/lib/connectionTest";
import {
  buildCustomEndpoint,
  postPinnedCustom,
  prepareCustomGateway,
  resolvePublicGateway,
} from "@/lib/llm/customTransport";
import { LlmProviderError } from "@/lib/llm/types";
import type { LlmProviderSettings } from "@/lib/llmConfig";

export const runtime = "nodejs";

class ConnectionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

type CustomSettings = LlmProviderSettings["custom"];

function readSettings(body: unknown): CustomSettings {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ConnectionError("Enter the Enterprise / Custom API connection settings.", 400);
  }

  const fields = body as Record<string, unknown>;
  function read(name: keyof CustomSettings) {
    return typeof fields[name] === "string" ? fields[name].trim() : "";
  }

  return {
    baseUrl: read("baseUrl"),
    apiKey: read("apiKey"),
    apiVersion: read("apiVersion"),
    region: read("region"),
    chargeCode: read("chargeCode"),
    generatorModel: read("generatorModel"),
    reviewerModel: read("reviewerModel"),
  };
}

function upstreamError(status: number): ConnectionError {
  switch (status) {
    case 400:
      return new ConnectionError("Enterprise API rejected the test request. Check the API Version and deployment configuration.", 400);
    case 401:
    case 403:
      return new ConnectionError("Enterprise API authentication or authorization failed.", status);
    case 404:
      return new ConnectionError("Enterprise deployment or endpoint was not found.", 404);
    case 408:
    case 504:
      return new ConnectionError("Enterprise connection timed out.", 504);
    case 429:
      return new ConnectionError("Enterprise API rate limit reached. Try again later.", 429);
    default:
      if (status >= 500) return new ConnectionError("Enterprise API returned a server error.", 502);
      if (status >= 300 && status < 400) {
        return new ConnectionError("Enterprise API returned a redirect. Enter the final gateway Base URL.", 502);
      }
      return new ConnectionError(`Enterprise API rejected the connection test (HTTP ${status}).`, 502);
  }
}

async function testDeployment(
  url: URL,
  address: LookupAddress,
  headers: Record<string, string>,
  signal: AbortSignal
) {
  const payload = JSON.stringify({
    messages: [{ role: "user", content: "Reply with only the word OK." }],
    max_completion_tokens: 16,
  });

  const response = await postPinnedCustom(url, address, headers, payload, signal);

  const status = response.statusCode ?? 502;
  if (status < 200 || status >= 300) {
    response.destroy();
    throw upstreamError(status);
  }

  response.setEncoding("utf8");
  let text = "";
  for await (const chunk of response) {
    text += chunk;
    if (text.length > 64_000) {
      response.destroy();
      throw new ConnectionError("Enterprise API returned an unexpectedly large test response.", 502);
    }
  }

  try {
    const result = JSON.parse(text);
    if (Array.isArray(result?.choices) && result.choices.length > 0) return;
  } catch {
    // Do not surface response content or parse errors.
  }

  throw new ConnectionError("Enterprise API did not return a valid chat completion. Check the gateway endpoint.", 502);
}

async function testDeployments(settings: CustomSettings, signal: AbortSignal) {
  if (!settings.baseUrl || !settings.apiKey || !settings.generatorModel || !settings.reviewerModel) {
    throw new ConnectionError("Enter the Base URL, API Key, and both deployments to test the connection.", 400);
  }
  if (!settings.apiVersion) {
    throw new ConnectionError("API Version is required for the deployment-style connection test.", 400);
  }

  const { baseUrl, apiVersion, headers } = prepareCustomGateway(settings);
  const deployments = new Set([settings.generatorModel, settings.reviewerModel]);
  const endpoints = [...deployments].map((deployment) =>
    buildCustomEndpoint(baseUrl, deployment, apiVersion)
  );
  const address = await resolvePublicGateway(baseUrl, signal);

  for (const endpoint of endpoints) {
    await testDeployment(endpoint, address, headers, signal);
  }
}

export async function POST(request: Request) {
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, request.signal]);
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    const body: unknown = await request.json().catch(() => null);
    const settings = readSettings(body);
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        controller.abort();
        reject(new ConnectionError("Enterprise connection timed out.", 504));
      }, CONNECTION_TEST_TIMEOUT_MS);
    });

    await Promise.race([deadline, testDeployments(settings, signal)]);
    return NextResponse.json({
      success: true,
      message: "Enterprise / Custom API connection successful. Generator and Reviewer deployments are available.",
    });
  } catch (error) {
    const failure = controller.signal.aborted
      ? new ConnectionError("Enterprise connection timed out.", 504)
      : error;

    const knownFailure = failure instanceof ConnectionError || failure instanceof LlmProviderError;
    const status = knownFailure ? failure.status ?? 502 : 502;
    const message = knownFailure
      ? failure.message
      : "Unable to reach the Enterprise API. Check the Base URL and gateway connectivity.";

    return NextResponse.json({ success: false, error: message }, { status });
  } finally {
    clearTimeout(timeout);
  }
}
