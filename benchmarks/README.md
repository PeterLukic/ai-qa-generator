# Offline benchmarks

A **scenario** defines a fixed evaluation case with stable source inputs and expectations in [the scenario registry](scenarios.ts). A **snapshot** records one generated output and its provider, generator and reviewer models. Use the same source inputs and `scenarioId` for fair provider and model comparisons.

| Scenario ID | Workflow | Domain |
| --- | --- | --- |
| `steps-search` | `steps` | `search` |
| `steps-checkout` | `steps` | `checkout` |
| `steps-transfer` | `steps` | `banking` |
| `steps-login` | `steps` | `authentication` |
| `steps-orangehrm-login-critical` | `steps` | `authentication` |
| `testcases-login` | `testCases` | `authentication` |
| `pom-playwright-form` | `pom` | `profile` |

- **Generic Login** uses the [generic fixture](../evals/steps/fixtures.ts) with its four step expressions and optional `AuthenticationFlow` project import.
- **OrangeHRM Login — Critical** uses the [critical login Feature expressions](../evals/steps/orangehrmLogin.ts). This input profile has no exact login URL, credential values, dashboard or error-verification evidence, or filesystem path for `PageLogin`. It expects TODO-only callbacks for all nine steps, including Forgot Password and the reset controls. Select this case when capturing the OrangeHRM critical Feature with that input profile.

1. Generate Test Cases, a POM, or Step Definitions in AI QA Studio.
2. Select the matching benchmark scenario in the result area.
3. Click **Download Benchmark Snapshot**. The browser saves the JSON locally without uploading it or running an evaluation.
4. Review the JSON for sensitive information, including generated code and test content.
5. Move or copy the reviewed file into [snapshots/](snapshots/).
6. Run `npm run benchmark` from the repository root.

Capture records a unique ID, capture time, selected scenario, and the result's provider and model names. Steps and POM snapshots contain the final source. Test Cases snapshots contain the output format and detailed cases or BDD feature and scenarios. Keep the original inputs and evaluation settings consistent when comparing runs on the same scenario. The four bundled snapshots are synthetic, including one intentionally incomplete search output.

Captures pick metadata from the completed result and exclude Settings, browser storage, gateway configuration, and charge codes. If the generated output itself contains API keys, authorization headers, tokens, cookies, or credentials, remove them before adding the snapshot to the repository. Use only intentionally fictional passwords when a scenario requires them.

Compare provider and model pairs within the same scenario using matching inputs and settings. The CLI shows those runs together first. Overall provider, workflow, and model-pair averages can include different scenarios and should be read as descriptive statistics.

Snapshots with `synthetic: true` are samples. They carry a `[sample]` marker and are counted separately from real captures. Use `--real-only` to exclude them from comparisons, aggregates, and strict-mode results.

```sh
npm run benchmark
npm run benchmark -- --strict
npm run benchmark -- --real-only
npm run benchmark -- --report
npm run --silent benchmark -- --json
```

Flags can be combined. `--report` writes [report.md](report.md) with the selected runs, their metadata and findings, and grouped summaries. Generated source and test-case output stay in the snapshots. `--json` includes scenario and model-pair summaries alongside the individual results and overall aggregates.

The CLI runs offline and evaluates saved data with deterministic rules. Each error fails its snapshot, and warnings lower the score. By default quality failures are reported with exit status 0. Use `--strict` to return a nonzero status for a failed snapshot. Invalid snapshot files or scenario references return a nonzero status in either mode.
