import { NextResponse } from "next/server";

import { callCustomLLM } from "@/lib/llm/custom";
import { validateGenerationProvider } from "@/lib/llm/generationConfig";
import { callGroq } from "@/lib/llm/groq";
import { asRecord } from "@/lib/llm/http";
import { LlmProviderError, type LlmRequest } from "@/lib/llm/types";
import { generateSteps, getStepsGenerationError, StepsWorkflowError } from "@/lib/steps/generateSteps";

export const runtime = "nodejs";

function getErrorStatus(error: unknown): number {
  if (error instanceof StepsWorkflowError) return error.status;
  if (!(error instanceof LlmProviderError)) return 500;
  if (error.code === "invalid_config") return 400;
  if (error.code === "timeout") return 504;
  if (error.status && error.status >= 400 && error.status <= 599) return error.status;
  return 502;
}

export async function POST(request: Request) {
  try {
    const body = asRecord(await request.json().catch(() => null));
    if (!body) throw new StepsWorkflowError("Invalid request body.", 400);

    // Older clients omitted the provider and always used Groq.
    const provider = body.provider === undefined ? "groq" : body.provider;
    if (provider === "ollama") {
      throw new StepsWorkflowError("Ollama generation must run in your browser.", 400);
    }
    if (provider !== "groq" && provider !== "custom") {
      throw new StepsWorkflowError("Select Groq or Enterprise / Custom API for server-side generation.", 400);
    }

    const config = validateGenerationProvider(provider, body);
    const { generatorModel, reviewerModel, apiKey } = config;
    const options = { signal: request.signal };
    const callHosted = config.provider === "groq"
      ? (request: LlmRequest) => callGroq({ apiKey, reasoningEffort: "low", includeReasoning: false }, request, options)
      : (request: LlmRequest) => callCustomLLM(config, request, options);

    const result = await generateSteps(body, {
      generatorModel,
      reviewerModel,
      callGenerator: callHosted,
      callReviewer: callHosted,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: getStepsGenerationError(error) }, { status: getErrorStatus(error) });
  }
}
