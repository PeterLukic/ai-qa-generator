import { parseConnectionBaseUrl } from "../connectionTest";
import { LlmProviderError } from "./types";
import { isGroqModel, LLM_PROVIDER_LABELS, type LlmProvider, type LlmProviderSettings } from "../llmConfig";

class GenerationSettingsError extends LlmProviderError {}

type GenerationProviderConfig = {
  [Provider in LlmProvider]: { provider: Provider } & LlmProviderSettings[Provider];
}[LlmProvider];

export function validateGenerationProvider<Provider extends LlmProvider>(
  provider: Provider,
  fields: Record<string, unknown>
): Extract<GenerationProviderConfig, { provider: Provider }>;
export function validateGenerationProvider(
  provider: LlmProvider,
  fields: Record<string, unknown>
): GenerationProviderConfig {
  function read(name: string) {
    const value = fields[name];
    return typeof value === "string" ? value.trim() : "";
  }
  function missing(message: string): never {
    throw new GenerationSettingsError(provider, "invalid_config", `${message} Please configure it in Settings.`, 400);
  }

  const label = LLM_PROVIDER_LABELS[provider];
  const apiKey = read("apiKey");
  const generatorModel = read("generatorModel");
  const reviewerModel = read("reviewerModel");
  if (provider !== "ollama" && !apiKey) {
    missing(`${label} API key is not configured.`);
  }
  if (!generatorModel || !reviewerModel) {
    throw new GenerationSettingsError(
      provider,
      "invalid_config",
      `${label} Generator and Reviewer ${provider === "custom" ? "deployments" : "models"} are required. Please configure them in Settings.`,
      400
    );
  }

  if (provider === "groq") {
    if (!isGroqModel(generatorModel) || !isGroqModel(reviewerModel)) {
      throw new GenerationSettingsError(provider, "invalid_config", "A selected Groq model is not supported. Please update the models in Settings.", 400);
    }
    return { provider, apiKey, generatorModel, reviewerModel };
  }

  const baseUrl = read("baseUrl");
  const parsedUrl = parseConnectionBaseUrl(baseUrl);
  if (!parsedUrl || (provider === "ollama" && parsedUrl.search) || (provider === "custom" && parsedUrl.protocol !== "https:")) {
    const protocol = provider === "custom" ? "HTTPS" : "HTTP or HTTPS";
    missing(`${label} requires a valid ${protocol} Base URL.`);
  }
  if (provider === "ollama") return { provider, baseUrl, apiKey, generatorModel, reviewerModel };

  const apiVersion = read("apiVersion");
  if (!apiVersion) missing("Enterprise / Custom API version is not configured.");
  return {
    provider,
    baseUrl,
    apiKey,
    apiVersion,
    region: read("region"),
    chargeCode: read("chargeCode"),
    generatorModel,
    reviewerModel,
  };
}

export function getProviderGenerationError(error: unknown): string | undefined {
  if (error instanceof GenerationSettingsError) return error.message;
  if (error instanceof LlmProviderError) {
    if (error.provider === "ollama" && error.code === "network_error") {
      return "Unable to reach Ollama from this browser. Check that Ollama is running, the Base URL in Settings is correct, and Ollama allows this browser origin.";
    }
    if (error.provider === "ollama" && error.code === "not_found") {
      return "The selected Ollama model or endpoint is unavailable. Check the installed models and Base URL in Settings.";
    }
    if (error.code === "unauthorized") {
      return `${LLM_PROVIDER_LABELS[error.provider]} denied access. Check the credentials and permissions in Settings.`;
    }
    if (error.code === "invalid_config") {
      return `${error.message} Check the provider configuration in Settings.`;
    }
    return error.message;
  }
}
