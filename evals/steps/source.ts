import ts from "typescript";

export type StepKeyword = "Given" | "When" | "Then";

export type RequiredMember = { member: string } & (
  | { action?: string }
  | { matcher: string }
);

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

function isMember(node: ts.Node | undefined, member: string): boolean {
  return node !== undefined && ts.isPropertyAccessExpression(node) && node.name.text === member;
}

function usesMember(statement: ts.Statement, requirement: RequiredMember): boolean {
  if (!ts.isExpressionStatement(statement) || !ts.isAwaitExpression(statement.expression)) {
    return false;
  }

  const call = statement.expression.expression;
  if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression)) return false;

  const { name, expression: receiver } = call.expression;

  if ("matcher" in requirement) {
    return name.text === requirement.matcher && ts.isCallExpression(receiver) &&
      ts.isIdentifier(receiver.expression) && receiver.expression.text === "expect" &&
      isMember(receiver.arguments[0], requirement.member);
  }

  if (requirement.action !== undefined) {
    return name.text === requirement.action && isMember(receiver, requirement.member);
  }

  return name.text === requirement.member;
}

export function stepUsesMember(text: string, keyword: StepKeyword, step: string, requirement: RequiredMember): boolean {
  const callback = findStepCallback(text, keyword, step);
  return Boolean(callback && ts.isBlock(callback.body) &&
    callback.body.statements.some((statement) => usesMember(statement, requirement)));
}

export function hasNamedImport(text: string, path: string, name: string): boolean {
  const source = ts.createSourceFile("generated.steps.ts", text, ts.ScriptTarget.Latest);
  return source.statements.some((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== path || statement.importClause?.isTypeOnly) {
      return false;
    }

    const bindings = statement.importClause?.namedBindings;
    return bindings !== undefined && ts.isNamedImports(bindings) && bindings.elements.some((binding) =>
      !binding.isTypeOnly && binding.name.text === name && (binding.propertyName ?? binding.name).text === name
    );
  });
}

export function importsOnlyFrom(text: string, paths: readonly string[]): boolean {
  const { importedFiles } = ts.preProcessFile(text, true, true);
  return importedFiles.every(({ fileName }) => paths.includes(fileName));
}
