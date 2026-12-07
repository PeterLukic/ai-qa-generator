# Offline benchmarks

A **scenario** defines one workflow, domain, and set of expectations in [the scenario registry](scenarios.ts). The registry reuses the deterministic rules from Step 7B. A **snapshot** records one generated output and its provider, generator and reviewer models. Snapshots that reference the same scenario use the same rules.

| Scenario ID | Workflow | Domain |
| --- | --- | --- |
| `steps-search` | `steps` | `search` |
| `steps-checkout` | `steps` | `checkout` |
| `steps-transfer` | `steps` | `banking` |
| `steps-login` | `steps` | `authentication` |
| `testcases-login` | `testCases` | `authentication` |
| `pom-playwright-form` | `pom` | `profile` |

Use the [Steps Login fixture](../evals/steps/fixtures.ts) as the reference for the benchmark's four step expressions and optional `AuthenticationFlow` project import. The fixture accepts TODO-only steps when navigation, credentials, or dashboard evidence is missing.

1. Generate Test Cases, a POM, or Step Definitions in AI QA Studio.
2. Select the matching benchmark scenario in the result area.
3. Click **Download Benchmark Snapshot**. The browser saves the JSON locally without uploading it or running an evaluation.
4. Review the JSON for sensitive information, including generated code and test content.
5. Move or copy the reviewed file into [snapshots/](snapshots/).
6. Run `npm run benchmark` from the repository root.

Capture records a unique ID, capture time, selected scenario, and the result's provider and model names. Steps and POM snapshots contain the final source. Test Cases snapshots contain the output format and detailed cases or BDD feature and scenarios. Keep the original inputs and evaluation settings consistent when comparing runs on the same scenario. The four bundled snapshots are synthetic, including one intentionally incomplete search output.

Captures pick metadata from the completed result and exclude Settings, browser storage, gateway configuration, and charge codes. If the generated output itself contains API keys, authorization headers, tokens, cookies, or credentials, remove them before adding the snapshot to the repository. Use only intentionally fictional passwords when a scenario requires them.

```sh
npm run benchmark
npm run benchmark -- --strict
npm run --silent benchmark -- --json
```

The CLI runs offline and evaluates saved data with deterministic rules. Each error fails its snapshot, and warnings lower the score. Scores are averaged by provider and workflow. By default quality failures are reported with exit status 0. Use `--strict` to return a nonzero status for a failed snapshot. Invalid snapshot files or scenario references return a nonzero status in either mode.
