import ts from "typescript";
import { check, regexMatch, regexNotMatch } from "../../lib/evaluation";

type SourceChecks = {
  hasClass: (output: string, name: string) => boolean;
  testSpec: RegExp;
  assertion: RegExp;
  navigation: RegExp;
};

function matchesClass(output: string, name: string, declarations: RegExp): boolean {
  return Array.from(output.matchAll(declarations)).some((match) => match[1] === name);
}

const sourceChecks = {
  typescript: {
    hasClass(output, name) {
      const source = ts.createSourceFile("generated.pom.ts", output, ts.ScriptTarget.Latest);
      return source.statements.some((statement) => ts.isClassDeclaration(statement) && statement.name?.text === name);
    },
    testSpec: /\b(?:test|it|describe|beforeEach|afterEach|beforeAll|afterAll)\s*(?:\.\s*\w+\s*)*\(/,
    assertion: /\bexpect\s*(?:\.\s*\w+\s*)*\(/,
    navigation: /\.\s*goto\s*\(|\bandroid\s*\.\s*launch\s*\(/,
  },
  java: {
    hasClass(output, name) {
      return matchesClass(output, name, /^[ \t]*(?:(?:public|protected|private|abstract|final|static)\s+)*class\s+([\w$]+)/gm);
    },
    testSpec: /@(?:Test|BeforeEach|AfterEach|BeforeAll|AfterAll|BeforeMethod|AfterMethod)\b|\borg\.(?:junit|testng)\b/,
    assertion: /\bassert(?:\s+|[A-Z]\w*\s*\()/,
    navigation: /\b(?:driver|webDriver)\s*\.\s*(?:get|navigate)\s*\(/,
  },
  python: {
    hasClass(output, name) {
      return matchesClass(output, name, /^class[ \t]+(\w+)[ \t]*(?:\([^\n]*\))?[ \t]*:/gm);
    },
    testSpec: /^\s*(?:(?:async\s+)?def\s+test_\w*\s*\(|(?:from|import)\s+(?:pytest|unittest)\b|@pytest\b)/m,
    assertion: /\bexpect\s*\(|^\s*assert\b/m,
    navigation: /\.\s*goto\s*\(/,
  },
} satisfies Record<string, SourceChecks>;

export function pomRules(
  language: keyof typeof sourceChecks,
  className: string,
  { allowNavigation = false } = {},
) {
  const checks = sourceChecks[language];
  const rules = [
    regexMatch({
      id: "pom.non-empty-source",
      description: "The Page Object must contain source code.",
    }, /\S/),
    regexNotMatch({
      id: "pom.no-markdown-fences",
      description: "Return plain source code without Markdown fences.",
    }, /(?:```|^\s*~~~)/m),
    check<string>({
      id: "pom.expected-class",
      description: `Declare a Page Object class named ${className}.`,
    }, (output) => checks.hasClass(output, className)),
    regexNotMatch({
      id: "pom.no-test-spec",
      description: "A Page Object must not declare tests, suites, or test hooks.",
    }, checks.testSpec),
    regexNotMatch({
      id: "pom.no-assertions",
      description: "Keep test assertions out of the Page Object.",
    }, checks.assertion),
  ];

  if (!allowNavigation) {
    rules.push(regexNotMatch({
      id: "pom.no-navigation",
      description: "The fixture does not allow navigation in the Page Object.",
    }, checks.navigation));
  }

  return rules;
}
