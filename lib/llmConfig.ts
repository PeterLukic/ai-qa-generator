export const LLM_PROVIDER_LABELS = {
  groq: "Groq",
  ollama: "Ollama",
  custom: "Enterprise / Custom API",
} as const;

export type LlmProvider = keyof typeof LLM_PROVIDER_LABELS;

export const GROQ_MODELS = [
  { value: "openai/gpt-oss-20b", label: "GPT-OSS 20B" },
  { value: "openai/gpt-oss-120b", label: "GPT-OSS 120B" },
] as const;

export type GroqModel = (typeof GROQ_MODELS)[number]["value"];

const DEFAULT_GROQ_MODELS = {
  generatorModel: "openai/gpt-oss-20b",
  reviewerModel: "openai/gpt-oss-120b",
} as const;

const DEFAULT_PROVIDER: LlmProvider = "groq";
const OLLAMA_DEFAULT_BASE_URL = "http://localhost:11434";
const ACTIVE_PROVIDER_KEY = "llmProvider";

// Keep Groq's legacy keys for the existing generation pages.
const STORAGE_KEYS = {
  groq: {
    apiKey: "groqApiKey",
    generatorModel: "generatorModel",
    reviewerModel: "reviewerModel",
  },
  ollama: {
    apiKey: "ollamaApiKey",
    baseUrl: "ollamaBaseUrl",
    generatorModel: "ollamaGeneratorModel",
    reviewerModel: "ollamaReviewerModel",
  },
  custom: {
    apiKey: "customApiKey",
    baseUrl: "customBaseUrl",
    apiVersion: "customApiVersion",
    region: "customRegion",
    chargeCode: "customChargeCode",
    generatorModel: "customGeneratorModel",
    reviewerModel: "customReviewerModel",
  },
} as const;

type ModelSettings<Model extends string = string> = {
  apiKey: string;
  generatorModel: Model;
  reviewerModel: Model;
};

type EndpointSettings = ModelSettings & { baseUrl: string };

export type LlmProviderSettings = {
  groq: ModelSettings<GroqModel>;
  ollama: EndpointSettings;
  custom: EndpointSettings & {
    apiVersion: string;
    region: string;
    chargeCode: string;
  };
};

export type LlmSettings = {
  provider: LlmProvider;
  providers: LlmProviderSettings;
};

export function isLlmProvider(value: string | null): value is LlmProvider {
  return value !== null && Object.hasOwn(LLM_PROVIDER_LABELS, value);
}

export function isGroqModel(value: string): value is GroqModel {
  return GROQ_MODELS.some((model) => model.value === value);
}

export function loadLlmSettings(
  local: Pick<Storage, "getItem">,
  session: Pick<Storage, "getItem">
): LlmSettings {
  function readModels(provider: LlmProvider): ModelSettings {
    const keys = STORAGE_KEYS[provider];

    return {
      apiKey: session.getItem(keys.apiKey) ?? "",
      generatorModel: local.getItem(keys.generatorModel) ?? "",
      reviewerModel: local.getItem(keys.reviewerModel) ?? "",
    };
  }

  const provider = local.getItem(ACTIVE_PROVIDER_KEY);
  const groq = readModels("groq");
  const { ollama, custom } = STORAGE_KEYS;

  return {
    provider: isLlmProvider(provider) ? provider : DEFAULT_PROVIDER,
    providers: {
      groq: {
        apiKey: groq.apiKey,
        generatorModel: isGroqModel(groq.generatorModel)
          ? groq.generatorModel
          : DEFAULT_GROQ_MODELS.generatorModel,
        reviewerModel: isGroqModel(groq.reviewerModel)
          ? groq.reviewerModel
          : DEFAULT_GROQ_MODELS.reviewerModel,
      },
      ollama: {
        ...readModels("ollama"),
        baseUrl: local.getItem(ollama.baseUrl) ?? OLLAMA_DEFAULT_BASE_URL,
      },
      custom: {
        ...readModels("custom"),
        baseUrl: local.getItem(custom.baseUrl) ?? "",
        apiVersion: local.getItem(custom.apiVersion) ?? "",
        region: local.getItem(custom.region) ?? "",
        chargeCode: local.getItem(custom.chargeCode) ?? "",
      },
    },
  };
}

export function saveLlmSettings(
  { provider, providers }: LlmSettings,
  local: Pick<Storage, "setItem">,
  session: Pick<Storage, "setItem">
): void {
  const keys = STORAGE_KEYS[provider];
  const config = providers[provider];

  session.setItem(keys.apiKey, config.apiKey.trim());
  local.setItem(keys.generatorModel, config.generatorModel.trim());
  local.setItem(keys.reviewerModel, config.reviewerModel.trim());

  if (provider === "ollama") {
    local.setItem(STORAGE_KEYS.ollama.baseUrl, providers.ollama.baseUrl.trim());
  } else if (provider === "custom") {
    const custom = providers.custom;
    const customKeys = STORAGE_KEYS.custom;

    local.setItem(customKeys.baseUrl, custom.baseUrl.trim());
    local.setItem(customKeys.apiVersion, custom.apiVersion.trim());
    local.setItem(customKeys.region, custom.region.trim());
    local.setItem(customKeys.chargeCode, custom.chargeCode.trim());
  }

  local.setItem(ACTIVE_PROVIDER_KEY, provider);
}
