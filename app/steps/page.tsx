"use client";

import {
  useState,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
} from "react";

type UploadedSource = {
  fileName: string;
  content: string;
};

type StepsResult = {
  success: boolean;
  model: string;
  code: string;
  context?: {
    existingSteps: boolean;
    pageManager: boolean;
    testData: boolean;
    utilities: boolean;
  };
};

type SourceUploadProps = {
  title: string;
  description: string;
  uploadLabel: string;
  accept: string;
  formats: string;
  required: boolean;
  source: UploadedSource;
  onChange: (
    event: ChangeEvent<HTMLInputElement>
  ) => void;
  prominent?: boolean;
  accent?: "purple" | "blue" | "gray";
};

const EMPTY_SOURCE: UploadedSource = {
  fileName: "",
  content: "",
};

const selectedFileStyles = {
  purple: "bg-purple-50 text-purple-700",
  blue: "bg-blue-50 text-blue-700",
  gray: "bg-gray-100 text-gray-700",
};

function SourceUpload({
  title,
  description,
  uploadLabel,
  accept,
  formats,
  required,
  source,
  onChange,
  prominent = false,
  accent = "gray",
}: SourceUploadProps) {
  return (
    <div className="flex h-full flex-col">
      <div className={prominent ? "" : "min-h-[72px]"}>
        <div className="flex flex-wrap items-center gap-2">
          <h2
            className={
              prominent
                ? "text-xl font-semibold text-gray-900"
                : "text-base font-semibold text-gray-900"
            }
          >
            {title}
          </h2>

          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              required
                ? "bg-red-50 text-red-700"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {required ? "Required" : "Optional"}
          </span>
        </div>

        <p className="mt-1 text-sm leading-5 text-gray-500">
          {description}
        </p>
      </div>

      <label
        className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 transition hover:border-blue-500 ${
          prominent ? "p-10" : "p-6"
        }`}
      >
        <span className="font-medium text-gray-700">
          {uploadLabel}
        </span>

        <span className="mt-1 text-sm text-gray-500">
          {formats}
        </span>

        <input
          type="file"
          accept={accept}
          className="hidden"
          onChange={onChange}
        />
      </label>

      {source.fileName && (
        <div
          className={`mt-3 rounded-lg p-3 text-sm ${selectedFileStyles[accent]}`}
        >
          Selected: <strong>{source.fileName}</strong>
        </div>
      )}
    </div>
  );
}

export default function StepsPage() {
  const [feature, setFeature] =
    useState<UploadedSource>(EMPTY_SOURCE);
  const [pom, setPom] =
    useState<UploadedSource>(EMPTY_SOURCE);
  const [existingSteps, setExistingSteps] =
    useState<UploadedSource>(EMPTY_SOURCE);
  const [pageManager, setPageManager] =
    useState<UploadedSource>(EMPTY_SOURCE);
  const [testData, setTestData] =
    useState<UploadedSource>(EMPTY_SOURCE);
  const [utilities, setUtilities] =
    useState<UploadedSource>(EMPTY_SOURCE);
  const [result, setResult] =
    useState<StepsResult | null>(null);
  const [isGenerating, setIsGenerating] =
    useState(false);
  const [copied, setCopied] =
    useState(false);
  const [error, setError] =
    useState("");

  const clearGeneratedState = () => {
    setResult(null);
    setCopied(false);
    setError("");
  };

  const handleFileUpload = (
    setSource: Dispatch<SetStateAction<UploadedSource>>,
    validateJson = false
  ) => async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    try {
      const content = await file.text();

      if (validateJson) {
        JSON.parse(content);
      }

      setSource({
        fileName: file.name,
        content,
      });
      clearGeneratedState();
    } catch (uploadError) {
      console.error("File reading error:", uploadError);

      if (validateJson) {
        setSource(EMPTY_SOURCE);
        setResult(null);
        setCopied(false);
      }

      setError(
        validateJson
          ? "Test Data must contain valid JSON."
          : "Unable to read the selected file."
      );
    }
  };

  const getOutputFileName = () => {
    const baseName = feature.fileName
      .replace(/\.(feature|txt)$/i, "")
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    return `${baseName || "generated"}.steps.ts`;
  };

  const generateSteps = async () => {
    if (!feature.content.trim()) {
      setError("Please upload a BDD feature file.");
      return;
    }

    if (!pom.content.trim()) {
      setError("Please upload a Page Object Model.");
      return;
    }

    const apiKey = sessionStorage.getItem("groqApiKey");
    const generatorModel =
      localStorage.getItem("generatorModel") ||
      "openai/gpt-oss-20b";
    const reviewerModel =
      localStorage.getItem("reviewerModel") ||
      "openai/gpt-oss-120b";

    if (!apiKey) {
      setError(
        "Groq API key is not configured. Please configure it in Settings."
      );
      return;
    }

    try {
      setIsGenerating(true);
      setError("");
      setResult(null);
      setCopied(false);

      const response = await fetch("/api/generate-steps", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          featureContent: feature.content,
          pomContent: pom.content,
          existingStepsContent: existingSteps.content,
          pageManagerContent: pageManager.content,
          testDataContent: testData.content,
          utilitiesContent: utilities.content,
          featureFileName: feature.fileName,
          pomFileName: pom.fileName,
          existingStepsFileName: existingSteps.fileName,
          pageManagerFileName: pageManager.fileName,
          testDataFileName: testData.fileName,
          utilitiesFileName: utilities.fileName,
          apiKey,
          generatorModel,
          reviewerModel,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Failed to generate step definitions."
        );
      }

      setResult(data);
    } catch (generationError) {
      console.error("Step generation error:", generationError);
      setError(
        generationError instanceof Error
          ? generationError.message
          : "Something went wrong."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const copyCode = async () => {
    if (!result?.code) {
      return;
    }

    try {
      await navigator.clipboard.writeText(result.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (copyError) {
      console.error("Copy failed:", copyError);
      setError("Unable to copy generated code.");
    }
  };

  const downloadCode = () => {
    if (!result?.code) {
      return;
    }

    try {
      const blob = new Blob([result.code], {
        type: "text/typescript;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = getOutputFileName();
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      console.error("Download failed:", downloadError);
      setError("Unable to download the generated step definitions.");
    }
  };

  const requiredInputsReady =
    Boolean(feature.content.trim()) &&
    Boolean(pom.content.trim());

  return (
    <main className="min-h-screen bg-gray-100 p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 rounded-2xl bg-white p-8 shadow">
          <h1 className="text-3xl font-bold text-gray-900">
            Create Step Definitions
          </h1>

          <p className="mt-2 text-gray-600">
            Generate professional Playwright-BDD step definitions from
            your Feature, Page Object Model, and optional project context.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <span className="rounded-full bg-purple-50 px-3 py-1 text-sm font-medium text-purple-700">
              BDD Feature
            </span>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
              Page Object Model
            </span>
            <span className="rounded-full bg-green-50 px-3 py-1 text-sm font-medium text-green-700">
              → QA-Reviewed .steps.ts
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-8 shadow">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900">
              Required Sources
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              The Feature defines the required behavior; the POM defines
              the available application automation API.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            <SourceUpload
              title="BDD Feature"
              description="All scenarios and Given / When / Then behavior to implement."
              uploadLabel="Upload BDD Feature"
              accept=".feature,.txt"
              formats=".feature or .txt"
              required
              prominent
              accent="purple"
              source={feature}
              onChange={handleFileUpload(setFeature)}
            />

            <SourceUpload
              title="Page Object Model"
              description="The authoritative TypeScript class, methods, and exposed locators."
              uploadLabel="Upload Page Object"
              accept=".ts,.txt"
              formats=".ts or .txt"
              required
              prominent
              accent="blue"
              source={pom}
              onChange={handleFileUpload(setPom)}
            />
          </div>

          <div className="my-8 border-t border-gray-200" />

          <div className="mb-6">
            <h2 className="text-xl font-bold text-gray-900">
              Optional Project Context
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Add existing conventions and reusable project APIs when they
              are available. Only supplied context will be used.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <SourceUpload
              title="Existing Steps"
              description="Prevents duplicate or overlapping definitions."
              uploadLabel="Upload Existing Steps"
              accept=".ts,.txt"
              formats=".ts or .txt"
              required={false}
              source={existingSteps}
              onChange={handleFileUpload(setExistingSteps)}
            />

            <SourceUpload
              title="PageManager"
              description="Reuses the project's real Page Object access pattern."
              uploadLabel="Upload PageManager"
              accept=".ts,.txt"
              formats=".ts or .txt"
              required={false}
              source={pageManager}
              onChange={handleFileUpload(setPageManager)}
            />

            <SourceUpload
              title="Test Data"
              description="Provides real values and structure when required."
              uploadLabel="Upload Test Data"
              accept=".json"
              formats=".json"
              required={false}
              source={testData}
              onChange={handleFileUpload(setTestData, true)}
            />

            <SourceUpload
              title="Utilities / Helpers"
              description="Reuses actual exported project helpers where relevant."
              uploadLabel="Upload Utilities"
              accept=".ts,.txt"
              formats=".ts or .txt"
              required={false}
              source={utilities}
              onChange={handleFileUpload(setUtilities)}
            />
          </div>

          {requiredInputsReady && (
            <div className="mt-8 rounded-lg bg-green-50 p-4 text-green-700">
              ✓ Feature and Page Object Model loaded successfully.
            </div>
          )}

          <button
            onClick={generateSteps}
            disabled={isGenerating}
            className="mt-8 w-full rounded-lg bg-blue-600 px-6 py-4 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {isGenerating
              ? "Generator and Senior QA Reviewer are working..."
              : "Generate Step Definitions"}
          </button>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 p-4 text-red-700">
              {error}
            </div>
          )}
        </div>

        {result && (
          <div className="mt-8 rounded-2xl bg-white p-8 shadow">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Generated Step Definitions
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  AI Generated &amp; QA Reviewed
                </p>
              </div>

              <div className="rounded-lg bg-purple-50 px-4 py-2 text-sm font-medium text-purple-700">
                Generator + Reviewer: {result.model}
              </div>
            </div>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-3">
                <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
                  {getOutputFileName()}
                </span>
                <span className="rounded-full bg-green-50 px-3 py-1 text-sm font-medium text-green-700">
                  Playwright-BDD TypeScript
                </span>
                {result.context?.existingSteps && (
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                    Existing Steps used
                  </span>
                )}
                {result.context?.pageManager && (
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                    PageManager used
                  </span>
                )}
                {result.context?.testData && (
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                    Test Data used
                  </span>
                )}
                {result.context?.utilities && (
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                    Utilities used
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={copyCode}
                  className="rounded-lg border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-600 transition hover:bg-blue-50"
                >
                  {copied ? "✓ Copied" : "Copy Code"}
                </button>

                <button
                  onClick={downloadCode}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  Download {getOutputFileName()}
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl bg-gray-950">
              <div className="flex items-center justify-between border-b border-gray-800 px-5 py-3 text-sm text-gray-400">
                <span>{getOutputFileName()}</span>
                <span>Playwright-BDD TypeScript</span>
              </div>

              <pre className="max-h-[700px] overflow-auto p-6 text-sm leading-6 text-gray-100">
                <code>{result.code}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
