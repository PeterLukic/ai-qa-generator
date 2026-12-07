import type { EvalRule, EvalSeverity } from "./types";

type RuleOptions = {
  id: string;
  description: string;
  severity?: EvalSeverity;
};

export function check<Output>(
  { id, description, severity = "error" }: RuleOptions,
  predicate: (output: Output) => boolean
): EvalRule<Output> {
  return {
    id,
    description,
    severity,
    evaluate: (output) => predicate(output) ? null : description,
  };
}

export function contains(options: RuleOptions, substring: string): EvalRule<string> {
  return check(options, (text) => text.includes(substring));
}

export function notContains(options: RuleOptions, substring: string): EvalRule<string> {
  return check(options, (text) => !text.includes(substring));
}

export function containsAll(options: RuleOptions, substrings: readonly string[]): EvalRule<string> {
  return check(options, (text) => substrings.every((substring) => text.includes(substring)));
}

export function containsAny(options: RuleOptions, substrings: readonly string[]): EvalRule<string> {
  return check(options, (text) => substrings.some((substring) => text.includes(substring)));
}

function matches(text: string, pattern: RegExp): boolean {
  // Use fresh state for global and sticky patterns on every evaluation.
  return new RegExp(pattern.source, pattern.flags).test(text);
}

export function regexMatch(options: RuleOptions, pattern: RegExp): EvalRule<string> {
  return check(options, (text) => matches(text, pattern));
}

export function regexNotMatch(options: RuleOptions, pattern: RegExp): EvalRule<string> {
  return check(options, (text) => !matches(text, pattern));
}
