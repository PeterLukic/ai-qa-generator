import ts from "typescript";
import { check, regexMatch, regexNotMatch, type EvalFixture, type EvalRule } from "../../lib/evaluation";

function playwrightPomRules(className: string, allowNavigation = false): EvalRule<string>[] {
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
    }, (output) => {
      const source = ts.createSourceFile("generated.pom.ts", output, ts.ScriptTarget.Latest);
      return source.statements.some((statement) => ts.isClassDeclaration(statement) && statement.name?.text === className);
    }),
    regexNotMatch({
      id: "pom.no-test-spec",
      description: "A Page Object must not declare tests, suites, or test hooks.",
    }, /\b(?:test|it|describe|beforeEach|afterEach|beforeAll|afterAll)\s*(?:\.\s*\w+\s*)*\(/),
    regexNotMatch({
      id: "pom.no-assertions",
      description: "Keep expect() assertions out of the Page Object.",
    }, /\bexpect\s*(?:\.\s*\w+\s*)*\(/),
  ];

  if (!allowNavigation) {
    rules.push(regexNotMatch({
      id: "pom.no-navigation",
      description: "The fixture does not allow page.goto() navigation in the Page Object.",
    }, /\bpage\s*(?:\?\.|\.)\s*goto\s*\(/));
  }

  return rules;
}

export const pomFixtures: readonly EvalFixture<string>[] = [{
  name: "POM / TypeScript Playwright account form",
  output: `
import type { Locator, Page } from "@playwright/test";

export class AccountPage {
  readonly displayName: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    this.displayName = page.getByLabel("Display name");
    this.saveButton = page.getByRole("button", { name: "Save changes" });
  }

  async saveDisplayName(name: string): Promise<void> {
    await this.displayName.fill(name);
    await this.saveButton.click();
  }
}
`,
  rules: playwrightPomRules("AccountPage"),
}];
