export type EvalSeverity = "error" | "warning";

export type EvalFinding = {
  ruleId: string;
  severity: EvalSeverity;
  message: string;
};

export type EvalResult = {
  passed: boolean;
  score: number;
  passedRules: number;
  failedRules: number;
  findings: EvalFinding[];
};

export type EvalRule<Output> = {
  id: string;
  description: string;
  severity: EvalSeverity;
  /** Return null for a pass or a message describing the finding. */
  evaluate: (output: Output) => string | null;
};

export type EvalFixture<Output> = {
  name: string;
  output: Output;
  rules: readonly EvalRule<Output>[];
};
