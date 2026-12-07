# Offline benchmarks

A **scenario** defines one workflow, domain, and set of expectations in [the scenario registry](scenarios.ts). The registry reuses the deterministic rules from Step 7B. A **snapshot** records one generated output and its provider, generator and reviewer models. Snapshots that reference the same scenario use the same rules.

| Scenario ID | Workflow | Domain |
| --- | --- | --- |
| `steps-search` | `steps` | `search` |
| `steps-checkout` | `steps` | `checkout` |
| `steps-transfer` | `steps` | `banking` |
| `testcases-login` | `testCases` | `authentication` |
| `pom-playwright-form` | `pom` | `profile` |

To save a real output, copy a matching example into a new JSON file in [snapshots/](snapshots/). Give it a unique `id`, select the matching `scenarioId`, `workflow`, and `domain`, and fill in the actual `provider` (`groq`, `ollama`, or `custom`), `generatorModel`, and `reviewerModel`. Remove `synthetic` for real runs. You can record the capture time in `createdAt` and context in `notes`.

For Steps and POM, put the final source in `output` as a JSON string. For Test Cases, put the generated result object in `output`. Keep the original inputs and evaluation settings consistent when comparing runs on the same scenario. The four bundled snapshots are synthetic, including one intentionally incomplete search output.

Review the output and metadata before saving. Remove API keys, authorization headers, tokens, cookies, session storage, and gateway or account credentials. Use only intentionally fictional passwords when a scenario requires them.

```sh
npm run benchmark
npm run benchmark -- --strict
npm run --silent benchmark -- --json
```

The CLI runs offline and evaluates saved data with deterministic rules. Each error fails its snapshot, and warnings lower the score. Scores are averaged by provider and workflow. By default quality failures are reported with exit status 0. Use `--strict` to return a nonzero status for a failed snapshot. Invalid snapshot files or scenario references return a nonzero status in either mode.
