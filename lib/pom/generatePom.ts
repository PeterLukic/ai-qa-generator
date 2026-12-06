import { getProviderGenerationError } from "../llm/generationConfig";
import type { LlmRequest, LlmResponse } from "../llm/types";
import type { LlmProvider } from "../llmConfig";
import {
  getFrameworksForLanguage,
  getPomFileExtension,
  getPomStackLabel,
  LANGUAGE_OPTIONS,
  type PomFramework,
  type PomLanguage,
} from "../pomConfig";
import { getPomPrompt, getPomReviewerPrompt } from "../prompts/pomPrompt";

export type PomRequest = {
  dom: string;
  className: string;
  language: PomLanguage;
  framework: PomFramework;
};

export type PomResult = Omit<PomRequest, "dom"> & {
  success: true;
  stackLabel: string;
  fileExtension: string;
  model: string;
  workflow: {
    provider: LlmProvider;
    generatorModel: string;
    reviewerModel: string;
  };
  code: string;
};

export class PomWorkflowError extends Error {
  constructor(message: string, readonly status: 400 | 500) {
    super(message);
    this.name = "PomWorkflowError";
  }
}

export function getPomGenerationError(error: unknown): string {
  if (error instanceof PomWorkflowError) return error.message;
  return getProviderGenerationError(error) ?? "Failed to generate Page Object Model.";
}

type LlmCaller = (request: LlmRequest) => Promise<LlmResponse>;

type PomAgents = {
  generatorModel: string;
  reviewerModel: string;
  callGenerator: LlmCaller;
  callReviewer: LlmCaller;
};

function buildRequest(model: string, content: string): LlmRequest {
  return { model, messages: [{ role: "user", content }], temperature: 0.2, maxTokens: 8192 };
}

function cleanCode(content: string, agent: "Generator" | "Reviewer"): string {
  const code = content
    .trim()
    .replace(/^```(?:typescript|ts|javascript|js|python|py|java|csharp|cs|c#)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  if (!code) throw new PomWorkflowError(`${agent} model returned no Page Object source code.`, 500);
  return code;
}

export async function generatePom(
  input: Partial<Record<keyof PomRequest, unknown>>,
  { generatorModel, reviewerModel, callGenerator, callReviewer }: PomAgents
): Promise<PomResult> {
  if (typeof input.dom !== "string" || !input.dom.trim()) {
    throw new PomWorkflowError("DOM content is required.", 400);
  }
  if (typeof input.className !== "string" || !input.className.trim()) {
    throw new PomWorkflowError("Page Object class name is required.", 400);
  }

  const language = LANGUAGE_OPTIONS.find((option) => option.value === input.language)?.value;
  if (!language) throw new PomWorkflowError("Invalid programming language.", 400);
  const framework = getFrameworksForLanguage(language).find((option) => option === input.framework);
  if (!framework) throw new PomWorkflowError("The selected language and framework combination is not supported.", 400);

  const dom = input.dom;
  const className = input.className.trim();
  const generated = await callGenerator(buildRequest(
    generatorModel,
    getPomPrompt(dom, className, language, framework)
  ));
  const generatedCode = cleanCode(generated.content, "Generator");

  const reviewed = await callReviewer(buildRequest(
    reviewerModel,
    getPomReviewerPrompt(dom, generatedCode, className, language, framework)
  ));

  return {
    success: true,
    className,
    language,
    framework,
    stackLabel: getPomStackLabel(language, framework),
    fileExtension: getPomFileExtension(language),
    model: `${generatorModel} + ${reviewerModel}`,
    workflow: { provider: reviewed.provider, generatorModel, reviewerModel },
    code: cleanCode(reviewed.content, "Reviewer"),
  };
}
