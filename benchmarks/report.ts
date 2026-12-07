import type { EvalResult } from "../lib/evaluation";
import type { BenchmarkSnapshot } from "./types";

export type BenchmarkResult = Omit<BenchmarkSnapshot, "output"> & EvalResult;

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function compareModelPairs(left: BenchmarkResult, right: BenchmarkResult): number {
  return compareText(left.provider, right.provider) ||
    compareText(left.generatorModel, right.generatorModel) ||
    compareText(left.reviewerModel, right.reviewerModel);
}

function summarize(results: readonly BenchmarkResult[]) {
  const runs = results.length;
  const passed = results.filter((result) => result.passed).length;
  const syntheticSamples = results.filter((result) => result.synthetic === true).length;
  return {
    runs,
    passed,
    failed: runs - passed,
    averageScore: runs > 0 ? results.reduce((sum, result) => sum + result.score, 0) / runs : null,
    passRate: runs > 0 ? (passed / runs) * 100 : null,
    realRuns: runs - syntheticSamples,
    syntheticSamples,
  };
}

function groupBy(results: readonly BenchmarkResult[], keyFor: (result: BenchmarkResult) => string) {
  const groups = new Map<string, BenchmarkResult[]>();
  for (const result of results) {
    const key = keyFor(result);
    const group = groups.get(key);
    if (group) group.push(result);
    else groups.set(key, [result]);
  }
  return groups;
}

function summarizeBy(results: readonly BenchmarkResult[], field: "provider" | "workflow") {
  const groups = [...groupBy(results, (result) => result[field])].sort(([left], [right]) => compareText(left, right));
  return Object.fromEntries(groups.map(([key, group]) => [key, summarize(group)] as const));
}

export function createReport(unsortedResults: readonly BenchmarkResult[]) {
  const results = [...unsortedResults].sort((left, right) => compareText(left.scenarioId, right.scenarioId) ||
    compareModelPairs(left, right) ||
    compareText(left.createdAt ?? "", right.createdAt ?? "") ||
    compareText(left.id, right.id));

  const scenarios = Object.fromEntries([...groupBy(results, (result) => result.scenarioId)].map(([id, group]) =>
    [id, { ...summarize(group), snapshotIds: group.map((result) => result.id) }] as const
  ));
  const modelGroups = [...groupBy(results, ({ provider, generatorModel, reviewerModel }) =>
    JSON.stringify([provider, generatorModel, reviewerModel])
  ).values()].sort(([left], [right]) => compareModelPairs(left, right));

  return {
    results,
    totals: summarize(results),
    message: results.length === 0 ? "No real snapshots were found." : undefined,
    providers: summarizeBy(results, "provider"),
    workflows: summarizeBy(results, "workflow"),
    scenarios,
    modelPairs: modelGroups.map((group) => {
      const { provider, generatorModel, reviewerModel } = group[0];
      return { provider, generatorModel, reviewerModel, ...summarize(group) };
    }),
  };
}

type Summary = ReturnType<typeof summarize>;
type Report = ReturnType<typeof createReport>;

const aggregateNote = "Compare runs within the same scenario using matching inputs. Overall aggregates can combine different scenarios.";

function percent(value: number | null): string {
  return value === null ? "n/a" : `${value.toFixed(1)}%`;
}

function formatSummary(summary: Summary): string {
  const { runs, passed, failed, averageScore, realRuns, syntheticSamples } = summary;
  return `${passed}/${runs} passed (${failed} failed), avg ${percent(averageScore)}, ${realRuns} real, ${syntheticSamples} synthetic`;
}

function resultLabel(result: BenchmarkResult): string {
  return result.passed ? "PASS" : "FAIL";
}

function snapshotLabel({ id, synthetic }: BenchmarkResult): string {
  return synthetic === true ? `${id} [sample]` : id;
}

export function printReport(report: Report): void {
  const { results, totals, scenarios, modelPairs, workflows, providers } = report;
  if (report.message) {
    console.log(report.message);
  } else {
    console.log("Scenario comparisons");
    for (const [scenarioId, summary] of Object.entries(scenarios)) {
      console.log(`\n${scenarioId}  ${formatSummary(summary)}`);
      for (const result of results.filter((item) => item.scenarioId === scenarioId)) {
        const { score, workflow, provider, generatorModel, reviewerModel, findings } = result;
        console.log(`  ${resultLabel(result)}  ${snapshotLabel(result)}  ${percent(score)}`);
        console.log(`    ${workflow} | ${provider}`);
        console.log(`    generator: ${generatorModel} | reviewer: ${reviewerModel}`);
        for (const { severity, ruleId, message } of findings) {
          console.log(`    ${severity} [${ruleId}] ${message}`);
        }
      }
    }

    console.log(`\nOverall aggregates\n${aggregateNote}`);
    console.log(`${totals.passed}/${totals.runs} snapshots passed (${totals.failed} failed), avg ${percent(totals.averageScore)}.`);
  }
  console.log(`Real runs: ${totals.realRuns}\nSynthetic samples: ${totals.syntheticSamples}`);

  if (results.length === 0) return;
  console.log("\nModel pair summary");
  for (const pair of modelPairs) {
    console.log(`  ${pair.provider} | generator: ${pair.generatorModel} | reviewer: ${pair.reviewerModel}  ${formatSummary(pair)}`);
  }
  for (const [heading, groups] of [["Workflow summary", workflows], ["Provider summary", providers]] as const) {
    console.log(`\n${heading}`);
    for (const [label, summary] of Object.entries(groups)) {
      console.log(`  ${label}  ${formatSummary(summary)}`);
    }
  }
}

function markdownText(value: string): string {
  return value.replace(/[\x00-\x1f\x7f]/g, " ").replace(/[\\`*_[\]<>|~]/g, "\\$&");
}

function tableRow(values: readonly (string | number)[]): string {
  return `| ${values.map((value) => markdownText(String(value))).join(" | ")} |`;
}

function table(headers: readonly string[], rows: readonly (readonly (string | number)[])[]): string[] {
  return rows.length > 0
    ? [tableRow(headers), tableRow(headers.map(() => "---")), ...rows.map(tableRow)]
    : ["No runs in this report."];
}

const summaryHeaders = ["Runs", "Real runs", "Synthetic samples", "Passed", "Failed", "Pass rate", "Average score"];
const groupLabels: Readonly<Record<string, string>> = {
  testCases: "Test Cases",
  pom: "POM",
  steps: "Steps",
  groq: "Groq",
  ollama: "Ollama",
  custom: "Custom",
};

function summaryCells(summary: Summary): (string | number)[] {
  const { runs, realRuns, syntheticSamples, passed, failed, passRate, averageScore } = summary;
  return [runs, realRuns, syntheticSamples, passed, failed, percent(passRate), percent(averageScore)];
}

export function renderMarkdown(report: Report, generatedAt: string): string {
  const { results, totals, scenarios, modelPairs, workflows, providers } = report;
  const lines = [
    "# AI QA Studio Benchmark Report", "", `Generated ${generatedAt}`, "",
    "## Summary", "",
    `- Total runs: ${totals.runs}`,
    `- Real runs: ${totals.realRuns}`,
    `- Synthetic samples: ${totals.syntheticSamples}`,
    `- Passed: ${totals.passed}`,
    `- Failed: ${totals.failed}`,
    "", aggregateNote, "",
    "## Scenario Comparisons", "",
  ];
  if (report.message) lines.push(report.message, "");
  for (const [scenarioId, summary] of Object.entries(scenarios)) {
    const runs = results.filter((result) => result.scenarioId === scenarioId);
    lines.push(
      `### ${markdownText(scenarioId)}`, "", formatSummary(summary), "",
      ...table(["Snapshot", "Provider", "Generator model", "Reviewer model", "Result", "Score"],
        runs.map((result) => [
          snapshotLabel(result), result.provider, result.generatorModel, result.reviewerModel,
          resultLabel(result), percent(result.score),
        ])),
      "",
    );
    const findings = runs.flatMap((result) => result.findings.map(({ severity, ruleId, message }) =>
      `- ${markdownText(snapshotLabel(result))} · ${severity} · ${markdownText(ruleId)} · ${markdownText(message)}`
    ));
    if (findings.length > 0) lines.push("Findings", "", ...findings, "");
  }

  lines.push("## Model Pair Summary", "", ...table(
    ["Provider", "Generator model", "Reviewer model", ...summaryHeaders],
    modelPairs.map((pair) => [pair.provider, pair.generatorModel, pair.reviewerModel, ...summaryCells(pair)]),
  ));
  for (const [label, groups] of [["Workflow", workflows], ["Provider", providers]] as const) {
    lines.push("", `## ${label} Summary`, "", ...table(
      [label, ...summaryHeaders],
      Object.entries(groups).map(([name, summary]) => [groupLabels[name] ?? name, ...summaryCells(summary)]),
    ));
  }
  return lines.join("\n") + "\n";
}
