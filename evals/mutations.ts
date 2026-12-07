import { evaluate, type EvalFixture, type EvalResult } from "../lib/evaluation";

export type EvalMutation = {
  name: string;
  expectedRuleIds: readonly string[];
  evaluate: () => EvalResult;
};

export function mutation<Output>(
  fixture: EvalFixture<Output>,
  name: string,
  expectedRuleIds: readonly string[],
  transform: (output: Output) => Output,
): EvalMutation {
  return {
    name: `${fixture.name} / ${name}`,
    expectedRuleIds,
    evaluate: () => evaluate(transform(fixture.output), fixture.rules),
  };
}
