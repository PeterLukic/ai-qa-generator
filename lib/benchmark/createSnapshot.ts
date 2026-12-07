import type { PomResult } from "../pom/generatePom";
import type { StepsResult } from "../steps/generateSteps";
import type { GeneratedResult } from "../testCases/types";
import { benchmarkScenarios } from "./scenarios";
import { benchmarkProviders, type BenchmarkSnapshot } from "./types";

export type BenchmarkCapture =
  | { workflow: "testCases"; result: GeneratedResult }
  | { workflow: "pom"; result: PomResult }
  | { workflow: "steps"; result: StepsResult };

function testCaseOutput(result: GeneratedResult) {
  const { success, format } = result;
  if (format === "bdd") {
    const scenarios = result.scenarios.map(({ id, name, tags, given, when, then }) => ({
      id, name, tags, given, when, then,
    }));
    return { success, format, feature: result.feature, scenarios };
  }

  const testCases = result.testCases.map(({ id, title, priority, testSteps, expectedResult, status, bugId }) => ({
    id, title, priority, testSteps, expectedResult, status, bugId,
  }));
  return { success, format, testCases };
}

export function createBenchmarkSnapshot(capture: BenchmarkCapture, scenarioId: string): BenchmarkSnapshot {
  const { workflow, result } = capture;
  const scenario = benchmarkScenarios.find((item) => item.id === scenarioId && item.workflow === workflow);
  if (!scenario) throw new Error("Select a benchmark scenario for this workflow.");

  const { provider, generatorModel, reviewerModel } = result.workflow;
  if (!benchmarkProviders.includes(provider) || !generatorModel?.trim() || !reviewerModel?.trim()) {
    throw new Error("The generated result is missing provider or model information.");
  }

  const createdAt = new Date().toISOString();
  const timestamp = createdAt.slice(0, 19).replace(/:/g, "-");
  const suffix = Array.from(crypto.getRandomValues(new Uint32Array(2)),
    (part) => part.toString(16).padStart(8, "0")).join("");

  return {
    id: `benchmark-${scenario.id}-${provider}-${timestamp}-${suffix}`,
    scenarioId: scenario.id,
    workflow,
    domain: scenario.domain,
    provider,
    generatorModel,
    reviewerModel,
    createdAt,
    output: workflow === "testCases" ? testCaseOutput(result) : result.code,
  };
}
