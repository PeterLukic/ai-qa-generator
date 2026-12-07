import ts from "typescript";

type StepKeyword = "Given" | "When" | "Then";

function findStepCallback(text: string, keyword: StepKeyword, step: string) {
  const source = ts.createSourceFile("generated.steps.ts", text, ts.ScriptTarget.Latest, true);

  for (const statement of source.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isCallExpression(statement.expression)) continue;

    const { expression, arguments: args } = statement.expression;
    const [pattern, callback] = args;
    if (
      ts.isIdentifier(expression) && expression.text === keyword &&
      pattern && ts.isStringLiteralLike(pattern) && pattern.text === step &&
      callback && (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))
    ) {
      return callback;
    }
  }
}

export function hasTodoOnlyStep(text: string, keyword: StepKeyword, step: string, detail: RegExp): boolean {
  const callback = findStepCallback(text, keyword, step);
  if (!callback || callback.parameters.length || !ts.isBlock(callback.body) || callback.body.statements.length) {
    return false;
  }

  const pattern = new RegExp(detail.source, detail.flags);
  return callback.body.getText().split(/\r?\n/).some((line) => {
    pattern.lastIndex = 0;
    return /^\s*\/\/\s*TODO\b/i.test(line) && pattern.test(line);
  });
}

function isVisibilityAssertion(statement: ts.Statement, property: string): boolean {
  if (!ts.isExpressionStatement(statement) || !ts.isAwaitExpression(statement.expression)) {
    return false;
  }

  const call = statement.expression.expression;
  if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression)) return false;

  const matcher = call.expression;
  if (matcher.name.text !== "toBeVisible" || !ts.isCallExpression(matcher.expression)) return false;

  const assertion = matcher.expression;
  const [target] = assertion.arguments;
  return ts.isIdentifier(assertion.expression) && assertion.expression.text === "expect" &&
    target !== undefined && ts.isPropertyAccessExpression(target) && target.name.text === property;
}

export function checksVisibilityInStep(text: string, step: string, property: string): boolean {
  const callback = findStepCallback(text, "Then", step);
  return Boolean(callback && ts.isBlock(callback.body) &&
    callback.body.statements.some((statement) => isVisibilityAssertion(statement, property)));
}
