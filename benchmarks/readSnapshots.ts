import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { benchmarkProviders, benchmarkWorkflows, type BenchmarkSnapshot } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseSnapshot(text: string, file: string): BenchmarkSnapshot {
  let contents: unknown;
  try {
    contents = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(`${file} must contain valid JSON.`);
  }

  if (!isRecord(contents)) throw new Error(`${file} must contain a snapshot object.`);

  const { id, workflow, domain, provider, generatorModel, reviewerModel, scenarioId, createdAt, notes, synthetic, output } =
    contents;
  if (!isNonEmptyString(id) || !isNonEmptyString(domain) || !isNonEmptyString(scenarioId) ||
      !isNonEmptyString(generatorModel) || !isNonEmptyString(reviewerModel)) {
    throw new Error(`${file} needs non-empty id, domain, scenarioId, generatorModel, and reviewerModel fields.`);
  }
  const knownWorkflow = benchmarkWorkflows.find((value) => value === workflow);
  const knownProvider = benchmarkProviders.find((value) => value === provider);
  if (!knownWorkflow || !knownProvider) {
    throw new Error(`${file} must use a supported workflow and provider.`);
  }
  if ((createdAt !== undefined && !isNonEmptyString(createdAt)) ||
      (notes !== undefined && typeof notes !== "string") ||
      (synthetic !== undefined && typeof synthetic !== "boolean")) {
    throw new Error(`${file} has invalid optional metadata. Use strings for createdAt and notes and a boolean for synthetic.`);
  }
  if (output === undefined) throw new Error(`${file} must provide an output field.`);

  return {
    id, workflow: knownWorkflow, domain, provider: knownProvider, generatorModel, reviewerModel, scenarioId,
    createdAt, notes, synthetic, output,
  };
}

export function readSnapshots(directory: string): BenchmarkSnapshot[] {
  const files = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort();
  if (files.length === 0) throw new Error("No benchmark snapshot JSON files were found.");

  const ids = new Set<string>();
  return files.map((file) => {
    const snapshot = parseSnapshot(readFileSync(join(directory, file), "utf8"), file);
    if (ids.has(snapshot.id)) throw new Error(`${file} contains a duplicate snapshot ID.`);
    ids.add(snapshot.id);
    return snapshot;
  });
}
