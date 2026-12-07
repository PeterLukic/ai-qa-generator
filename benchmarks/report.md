# AI QA Studio Benchmark Report

Generated 2026-12-07T20:02:19.068Z

## Summary

- Total runs: 4
- Real runs: 0
- Synthetic samples: 4
- Passed: 3
- Failed: 1

Compare runs within the same scenario using matching inputs. Overall aggregates can combine different scenarios.

## Scenario Comparisons

### pom-playwright-form

1/1 passed (0 failed), avg 100.0%, 0 real, 1 synthetic

| Snapshot | Provider | Generator model | Reviewer model | Result | Score |
| --- | --- | --- | --- | --- | --- |
| pom-playwright-form-custom-sample \[sample\] | custom | sample-custom-generator | sample-custom-reviewer | PASS | 100.0% |

### steps-search

1/2 passed (1 failed), avg 97.1%, 0 real, 2 synthetic

| Snapshot | Provider | Generator model | Reviewer model | Result | Score |
| --- | --- | --- | --- | --- | --- |
| steps-search-groq-sample \[sample\] | groq | sample-groq-generator | sample-groq-reviewer | PASS | 100.0% |
| steps-search-ollama-sample \[sample\] | ollama | sample-ollama-generator | sample-ollama-reviewer | FAIL | 94.1% |

Findings

- steps-search-ollama-sample \[sample\] · error · steps.search-action-submitSearch · When "the user searches for {string}" must call submitSearch() in an awaited statement.

### testcases-login

1/1 passed (0 failed), avg 100.0%, 0 real, 1 synthetic

| Snapshot | Provider | Generator model | Reviewer model | Result | Score |
| --- | --- | --- | --- | --- | --- |
| testcases-login-groq-sample \[sample\] | groq | sample-groq-generator | sample-groq-reviewer | PASS | 100.0% |

## Model Pair Summary

| Provider | Generator model | Reviewer model | Runs | Real runs | Synthetic samples | Passed | Failed | Pass rate | Average score |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| custom | sample-custom-generator | sample-custom-reviewer | 1 | 0 | 1 | 1 | 0 | 100.0% | 100.0% |
| groq | sample-groq-generator | sample-groq-reviewer | 2 | 0 | 2 | 2 | 0 | 100.0% | 100.0% |
| ollama | sample-ollama-generator | sample-ollama-reviewer | 1 | 0 | 1 | 0 | 1 | 0.0% | 94.1% |

## Workflow Summary

| Workflow | Runs | Real runs | Synthetic samples | Passed | Failed | Pass rate | Average score |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POM | 1 | 0 | 1 | 1 | 0 | 100.0% | 100.0% |
| Steps | 2 | 0 | 2 | 1 | 1 | 50.0% | 97.1% |
| Test Cases | 1 | 0 | 1 | 1 | 0 | 100.0% | 100.0% |

## Provider Summary

| Provider | Runs | Real runs | Synthetic samples | Passed | Failed | Pass rate | Average score |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Custom | 1 | 0 | 1 | 1 | 0 | 100.0% | 100.0% |
| Groq | 2 | 0 | 2 | 2 | 0 | 100.0% | 100.0% |
| Ollama | 1 | 0 | 1 | 0 | 1 | 0.0% | 94.1% |
