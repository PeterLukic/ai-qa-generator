import { check, regexMatch, regexNotMatch } from "../../lib/evaluation";
import { hasNamedImport, hasTodoOnlyStep, importsOnlyFrom, stepUsesMember, type RequiredMember, type StepKeyword } from "./source";

type ProjectImport = { name: string; path: string; ruleId?: string; optional?: boolean };

const standardBootstrap = /\bconst\s*\{\s*Given\s*,\s*When\s*,\s*Then\s*,?\s*\}\s*=\s*createBdd\s*\(\s*\)/;
const customBootstrap = /\bconst\s*\{\s*Given\s*,\s*When\s*,\s*Then\s*,?\s*\}\s*=\s*createBdd\s*\(\s*test\s*\)/;

const commonRules = [
  check<string>({
    id: "steps.create-bdd-import",
    description: "Import createBdd from playwright-bdd.",
  }, (output) => hasNamedImport(output, "playwright-bdd", "createBdd")),
  regexNotMatch({
    id: "steps.no-native-test-import",
    description: "Generated Steps must not import the base test from @playwright/test.",
  }, /\bimport\s*\{[^}]*\btest\b[^}]*\}\s*from\s*["']@playwright\/test["']/),
  regexNotMatch({
    id: "steps.no-test-page",
    description: "Obtain page from the step callback, never test.page.",
  }, /\btest\s*\.\s*page\b/),
  ...["locator", "getByRole", "getByLabel", "getByText", "getByTestId", "getByPlaceholder"].map((method) =>
    regexNotMatch({
      id: `steps.no-direct-${method.toLowerCase()}`,
      description: `Generated Steps must not use page.${method}(). Use the supplied POM.`,
    }, new RegExp(`\\bpage\\s*(?:\\?\\.|\\.)\\s*${method}\\s*\\(`))
  ),
];

function groundedImports(projectImports: readonly ProjectImport[]) {
  const paths = ["playwright-bdd", "@playwright/test", ...projectImports.map(({ path }) => path)];
  return [
    check<string>({
      id: "steps.grounded-imports-only",
      description: `Import only from supplied modules: ${paths.join(", ")}.`,
    }, (output) => importsOnlyFrom(output, paths)),
    ...projectImports.map(({ name, path, ruleId, optional }) => check<string>({
      id: ruleId ?? `steps.grounded-import-${name}`,
      description: optional
        ? `If importing from ${path}, use the supplied ${name} import.`
        : `Use the supplied ${name} import from ${path}.`,
    }, (output) => hasNamedImport(output, path, name) ||
      (optional === true && importsOnlyFrom(output, paths.filter((allowed) => allowed !== path))))),
  ];
}

export function standardStepsRules(projectImports: readonly ProjectImport[] = []) {
  return [
    ...commonRules,
    ...groundedImports(projectImports),
    regexMatch({
      id: "steps.standard-bootstrap",
      description: "Register Given, When, and Then using createBdd() with no arguments.",
    }, standardBootstrap),
    regexNotMatch({
      id: "steps.no-custom-bootstrap",
      description: "This fixture does not supply a custom test for createBdd(test).",
    }, /\bcreateBdd\s*\(\s*test\s*\)/),
  ];
}

export function customStepsRules(fixturePath: string) {
  return [
    ...commonRules,
    ...groundedImports([{ name: "test", path: fixturePath, ruleId: "steps.grounded-test-import" }]),
    regexMatch({
      id: "steps.custom-bootstrap",
      description: "Register Given, When, and Then with createBdd(test) for the supplied custom fixture.",
    }, customBootstrap),
    regexNotMatch({
      id: "steps.no-standard-bootstrap",
      description: "This fixture requires the custom bootstrap only.",
    }, standardBootstrap),
  ];
}

export function todoOnlyStep(
  id: string, keyword: StepKeyword, step: string, detail: RegExp, missing: string,
) {
  return check<string>({
    id: `steps.${id}`,
    description: `${keyword} "${step}" must be TODO-only and request ${missing}.`,
  }, (output) => hasTodoOnlyStep(output, keyword, step, detail));
}

export function requiredStepMembers(
  id: string, keyword: StepKeyword, step: string, members: readonly RequiredMember[],
) {
  return members.map((requirement) => {
    const { member } = requirement;
    const use = "matcher" in requirement
      ? `assert ${member} with ${requirement.matcher}()`
      : `call ${member}${requirement.action ? `.${requirement.action}` : ""}()`;

    return check<string>({
      id: `steps.${id}-${member}`,
      description: `${keyword} "${step}" must ${use} in an awaited statement.`,
    }, (output) => stepUsesMember(output, keyword, step, requirement));
  });
}
