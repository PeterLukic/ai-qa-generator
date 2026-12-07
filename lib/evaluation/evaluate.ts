import type { EvalRule, EvalFinding, EvalResult } from "./types";

export function evaluate<Output>(output: Output, rules: readonly EvalRule<Output>[]): EvalResult {
  const findings: EvalFinding[] = [];
  const ids = new Set<string>();

  for (const rule of rules) {
    if (ids.has(rule.id)) throw new Error(`Duplicate evaluation rule ID "${rule.id}".`);
    ids.add(rule.id);

    const message = rule.evaluate(output);
    if (message !== null) findings.push({ ruleId: rule.id, severity: rule.severity, message });
  }

  const failedRules = findings.length;
  const passedRules = rules.length - failedRules;

  return {
    passed: !findings.some((finding) => finding.severity === "error"),
    score: rules.length === 0 ? 100 : (passedRules / rules.length) * 100,
    passedRules,
    failedRules,
    findings,
  };
}
