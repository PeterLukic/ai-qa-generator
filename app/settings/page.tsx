"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

import { CONNECTION_TEST_TIMEOUT_MS, discoverOllamaModels } from "@/lib/connectionTest";

import {
  GROQ_MODELS,
  isGroqModel,
  isLlmProvider,
  LLM_PROVIDER_LABELS,
  loadLlmSettings,
  saveLlmSettings,
  type GroqModel,
  type LlmProvider,
  type LlmProviderSettings,
} from "@/lib/llmConfig";

const fieldClass =
  "w-full rounded-lg border border-gray-300 p-3 text-gray-900 outline-none focus:border-blue-500";
const labelClass = "block text-sm font-medium text-gray-900";
const sectionClass = "space-y-4 border-t border-gray-200 pt-6";
const fieldGridClass = "grid gap-4 sm:grid-cols-2";

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "url";
  required?: boolean;
};

function TextField({ label, value, onChange, type = "text", required }: TextFieldProps) {
  return (
    <label className={labelClass}>
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        className={"mt-2 " + fieldClass}
      />
    </label>
  );
}

function ApiKeyField({
  provider,
  value,
  onChange,
}: {
  provider: LlmProvider;
  value: string;
  onChange: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? "Hide API key" : "Show API key";

  return (
    <div>
      <label htmlFor="llm-api-key" className={labelClass}>
        {provider === "groq" ? "Groq API Key" : "API Key"}
        {provider === "ollama" && (
          <span className="ml-1 font-normal text-gray-500">(Optional)</span>
        )}
      </label>

      <div className="relative mt-2">
        <input
          id="llm-api-key"
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="off"
          required={provider !== "ollama"}
          className={fieldClass + " pr-16"}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={toggleLabel}
          title={toggleLabel}
          aria-controls="llm-api-key"
          className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg transition hover:bg-blue-50"
        >
          <Image
            src="/password.png"
            alt=""
            width={32}
            height={32}
            className={visible ? "opacity-100" : "opacity-80"}
          />
        </button>
      </div>
    </div>
  );
}

function GroqModelField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: GroqModel;
  onChange: (model: GroqModel) => void;
}) {
  return (
    <label className={labelClass}>
      {label}
      <select
        value={value}
        onChange={(event) => {
          if (isGroqModel(event.target.value)) onChange(event.target.value);
        }}
        required
        className={"mt-2 " + fieldClass}
      >
        {GROQ_MODELS.map((model) => (
          <option key={model.value} value={model.value}>
            {model.label}
          </option>
        ))}
      </select>
    </label>
  );
}

type Feedback = { status: "success" | "error"; message: string };

const TESTING_LABELS: Record<LlmProvider, string> = {
  groq: "Testing Groq Connection...",
  ollama: "Testing Ollama Connection...",
  custom: "Testing Enterprise Connection...",
};

function OllamaModelField({
  label,
  value,
  models,
  onChange,
}: {
  label: string;
  value: string;
  models: string[];
  onChange: (value: string) => void;
}) {
  if (!models.length) return <TextField label={label} value={value} onChange={onChange} required />;

  const selected = models.includes(value.trim()) ? value.trim() : "";

  return (
    <label className={labelClass}>
      {label}
      <select
        value={selected}
        onChange={(event) => onChange(event.target.value)}
        className={"mt-2 " + fieldClass}
      >
        <option value="" disabled>Select a discovered model</option>
        {models.map((model) => <option key={model} value={model}>{model}</option>)}
      </select>
      {value.trim() && !selected && (
        <span className="mt-2 block break-words font-normal text-amber-800">
          {value} is not in the discovered list. Your current model is kept.
        </span>
      )}
    </label>
  );
}

function FeedbackMessage({ feedback }: { feedback: Feedback }) {
  const success = feedback.status === "success";

  return (
    <p
      role={success ? "status" : "alert"}
      className={
        "mt-4 rounded-lg p-4 text-sm " +
        (success ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700")
      }
    >
      {feedback.message}
    </p>
  );
}

async function testBackend(
  path: "/api/test-groq" | "/api/test-custom",
  settings: { apiKey: string; model: GroqModel } | LlmProviderSettings["custom"],
  signal: AbortSignal
) {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
      signal,
    });
  } catch {
    throw new Error("Unable to reach the connection test service. Check your connection and try again.");
  }

  const result: { success?: boolean; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || result?.success !== true) {
    const message = typeof result?.error === "string" ? result.error : "The connection test failed.";
    // Keep even unexpected server messages from echoing the submitted key.
    const key = settings.apiKey.trim();
    throw new Error(key && message.includes(key) ? "The connection test failed." : message);
  }
}

function ProviderForm() {
  const [settings, setSettings] = useState(() =>
    loadLlmSettings(window.localStorage, window.sessionStorage)
  );
  const [saveFeedback, setSaveFeedback] = useState<Feedback | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [connectionFeedback, setConnectionFeedback] = useState<Feedback | null>(null);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const activeTest = useRef<AbortController | null>(null);

  const { provider, providers } = settings;
  const config = providers[provider];
  const { groq, ollama, custom } = providers;
  const canSave = Boolean(
    config.generatorModel.trim() &&
    config.reviewerModel.trim() &&
    (provider === "groq" || providers[provider].baseUrl.trim()) &&
    (provider === "ollama" || config.apiKey.trim())
  );

  useEffect(() => () => {
    activeTest.current?.abort();
    activeTest.current = null;
  }, []);

  function clearConnectionTest() {
    activeTest.current?.abort();
    activeTest.current = null;
    setIsTesting(false);
    setConnectionFeedback(null);
  }

  function updateConfig<P extends LlmProvider>(
    provider: P,
    changes: Partial<LlmProviderSettings[P]>
  ) {
    setSettings((current) => ({
      ...current,
      providers: {
        ...current.providers,
        [provider]: { ...current.providers[provider], ...changes },
      },
    }));
    setSaveFeedback(null);
    clearConnectionTest();
    if (provider === "ollama" && ("baseUrl" in changes || "apiKey" in changes)) {
      setOllamaModels([]);
    }
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;

    try {
      saveLlmSettings(settings, window.localStorage, window.sessionStorage);
      setSaveFeedback({ status: "success", message: "Settings saved successfully." });
    } catch {
      setSaveFeedback({ status: "error", message: "Unable to save settings in this browser." });
    }
  }

  async function testConnection() {
    if (activeTest.current || (provider === "groq" && !groq.apiKey.trim())) return;

    const controller = new AbortController();
    const { signal } = controller;
    const timeout = setTimeout(() => controller.abort(), CONNECTION_TEST_TIMEOUT_MS);
    activeTest.current = controller;
    setIsTesting(true);
    setConnectionFeedback(null);

    try {
      let message: string;
      let discoveredModels: string[] | undefined;

      if (provider === "groq") {
        const apiKey = groq.apiKey.trim();
        for (const model of new Set([groq.generatorModel, groq.reviewerModel])) {
          await testBackend("/api/test-groq", { apiKey, model }, signal);
        }
        message = "Groq connection successful. Generator and Reviewer models are available.";
      } else if (provider === "ollama") {
        discoveredModels = await discoverOllamaModels(ollama.baseUrl, ollama.apiKey, signal);
        const count = discoveredModels.length;
        message = `Ollama connected. ${count} ${count === 1 ? "model" : "models"} available.`;
      } else {
        await testBackend("/api/test-custom", custom, signal);
        message = "Enterprise / Custom API connection successful. Generator and Reviewer deployments are available.";
      }

      signal.throwIfAborted();
      if (activeTest.current !== controller) return;
      if (discoveredModels) setOllamaModels(discoveredModels);
      setConnectionFeedback({ status: "success", message });
    } catch (error) {
      if (activeTest.current !== controller) return;
      const message = signal.aborted
        ? `${LLM_PROVIDER_LABELS[provider]} connection timed out.`
        : error instanceof Error ? error.message : "The connection test failed.";
      setConnectionFeedback({ status: "error", message });
    } finally {
      clearTimeout(timeout);
      if (activeTest.current === controller) {
        activeTest.current = null;
        setIsTesting(false);
      }
    }
  }

  const summary = [["Provider", LLM_PROVIDER_LABELS[provider]]];

  if (provider !== "groq") summary.push(["Base URL", providers[provider].baseUrl]);
  if (provider === "custom") {
    summary.push(
      ["API Version", custom.apiVersion],
      ["Region / Zone", custom.region],
      ["Charge Code", custom.chargeCode]
    );
  }
  summary.push(
    ["Generator", config.generatorModel],
    ["Reviewer", config.reviewerModel],
    ["API Key", config.apiKey.trim() ? "Configured" : "Not configured"]
  );

  return (
    <form onSubmit={saveSettings} className="space-y-6 rounded-2xl bg-white p-5 shadow sm:p-8">
      <div>
        <label className={labelClass}>
          LLM Provider
          <select
            value={provider}
            onChange={(event) => {
              const selected = event.target.value;
              if (!isLlmProvider(selected)) return;
              setSettings((current) => ({ ...current, provider: selected }));
              setSaveFeedback(null);
              clearConnectionTest();
            }}
            className={"mt-2 " + fieldClass}
          >
            {Object.entries(LLM_PROVIDER_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        {provider !== "groq" && (
          <p className="mt-2 text-sm text-gray-600">
            Create Test Cases and POM use your saved provider. Step Definitions use your saved Groq settings.
          </p>
        )}
      </div>

      <section className={sectionClass} aria-labelledby="connection-heading">
        <h2 id="connection-heading" className="font-semibold text-gray-900">
          Connection
        </h2>
        <div className={provider === "groq" ? "" : fieldGridClass}>
          {provider !== "groq" && (
            <TextField
              label="Base URL"
              type="url"
              value={providers[provider].baseUrl}
              onChange={(baseUrl) => updateConfig(provider, { baseUrl })}
              required
            />
          )}
          <ApiKeyField
            key={provider}
            provider={provider}
            value={config.apiKey}
            onChange={(apiKey) => updateConfig(provider, { apiKey })}
          />
        </div>

        {provider === "custom" && (
          <fieldset>
            <legend className="mb-2 text-sm text-gray-500">Optional gateway metadata</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                label="API Version"
                value={custom.apiVersion}
                onChange={(apiVersion) => updateConfig("custom", { apiVersion })}
              />
              <TextField
                label="Region / Zone"
                value={custom.region}
                onChange={(region) => updateConfig("custom", { region })}
              />
              <TextField
                label="Charge Code"
                value={custom.chargeCode}
                onChange={(chargeCode) => updateConfig("custom", { chargeCode })}
              />
            </div>
          </fieldset>
        )}
      </section>

      <section className={sectionClass} aria-labelledby="models-heading">
        <h2 id="models-heading" className="font-semibold text-gray-900">Models</h2>

        <div className={fieldGridClass}>
          {provider === "groq" ? (
            <>
              <GroqModelField
                label="Generator Model"
                value={groq.generatorModel}
                onChange={(generatorModel) => updateConfig("groq", { generatorModel })}
              />
              <GroqModelField
                label="Reviewer Model"
                value={groq.reviewerModel}
                onChange={(reviewerModel) => updateConfig("groq", { reviewerModel })}
              />
            </>
          ) : provider === "ollama" ? (
            <>
              <OllamaModelField
                label="Generator Model"
                value={ollama.generatorModel}
                models={ollamaModels}
                onChange={(generatorModel) => updateConfig("ollama", { generatorModel })}
              />
              <OllamaModelField
                label="Reviewer Model"
                value={ollama.reviewerModel}
                models={ollamaModels}
                onChange={(reviewerModel) => updateConfig("ollama", { reviewerModel })}
              />
            </>
          ) : (
            <>
              <TextField
                label="Generator Model / Deployment"
                value={custom.generatorModel}
                onChange={(generatorModel) => updateConfig("custom", { generatorModel })}
                required
              />
              <TextField
                label="Reviewer Model / Deployment"
                value={custom.reviewerModel}
                onChange={(reviewerModel) => updateConfig("custom", { reviewerModel })}
                required
              />
            </>
          )}
        </div>
      </section>

      <section className="rounded-xl bg-gray-50 p-5" aria-labelledby="configuration-heading">
        <h2 id="configuration-heading" className="font-semibold text-gray-900">
          Current Configuration
        </h2>

        <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm text-gray-700 sm:grid-cols-2">
          {summary.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="font-semibold">{label}</dt>
              <dd className="break-words">{value.trim() || "Not configured"}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={testConnection}
            disabled={isTesting || (provider === "groq" && !groq.apiKey.trim())}
            className="flex-1 rounded-lg border-2 border-blue-600 px-6 py-3 font-semibold text-blue-600 hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-gray-300 disabled:text-gray-400"
          >
            {isTesting ? TESTING_LABELS[provider] : "Test Connection"}
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="flex-1 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            Save Settings
          </button>
        </div>

        {connectionFeedback && <FeedbackMessage feedback={connectionFeedback} />}
        {saveFeedback && <FeedbackMessage feedback={saveFeedback} />}
      </div>
    </form>
  );
}

// The form reads browser storage when it mounts on the client.
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function SettingsPage() {
  const ready = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);

  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900">Settings</h1>
          <p className="mt-2 text-gray-600">
            Configure LLM providers and models for AI QA Studio.
          </p>
        </header>

        {ready ? (
          <ProviderForm />
        ) : (
          <div className="rounded-2xl bg-white p-5 text-gray-600 shadow sm:p-8">
            Loading settings…
          </div>
        )}

        <aside className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-5">
          <h2 className="font-semibold text-blue-900">API Key Storage</h2>
          <p className="mt-2 text-sm text-blue-800">
            API keys saved in Settings are kept in sessionStorage for this
            browser tab. Other settings are kept in localStorage. The
            configuration summary only shows whether a key is configured.
          </p>
        </aside>
      </div>
    </main>
  );
}
