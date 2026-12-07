import { check, notContains, regexMatch, regexNotMatch, type EvalFixture } from "../../lib/evaluation";
import { checksVisibilityInStep, hasTodoOnlyStep } from "./source";

const openLoginStep = "the login page is open";
const validLoginStep = "the user submits valid credentials";
const invalidLoginStep = "the user submits invalid credentials";
const dashboardStep = "the dashboard is displayed";
const resetPasswordStep = "the reset password page is displayed with the required controls";

const standardBootstrap = /\bconst\s*\{\s*Given\s*,\s*When\s*,\s*Then\s*,?\s*\}\s*=\s*createBdd\s*\(\s*\)/;
const customBootstrap = /\bconst\s*\{\s*Given\s*,\s*When\s*,\s*Then\s*,?\s*\}\s*=\s*createBdd\s*\(\s*test\s*\)/;

const commonRules = [
  regexMatch({
    id: "steps.create-bdd-import",
    description: "Import createBdd from playwright-bdd.",
  }, /^\s*import\s*\{\s*createBdd\s*,?\s*\}\s*from\s*["']playwright-bdd["']/m),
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

const standardRules = [
  ...commonRules,
  regexMatch({
    id: "steps.standard-bootstrap",
    description: "Register Given, When, and Then using createBdd() with no arguments.",
  }, standardBootstrap),
  regexNotMatch({
    id: "steps.no-custom-bootstrap",
    description: "This fixture does not supply a custom test for createBdd(test).",
  }, /\bcreateBdd\s*\(\s*test\s*\)/),
  notContains({
    id: "steps.no-guessed-pom-path",
    description: "The path ../pages/PageLogin was not supplied in this fixture.",
  }, "../pages/PageLogin"),
  notContains({
    id: "steps.no-guessed-fixture-path",
    description: "The path ../support/fixtures was not supplied in this fixture.",
  }, "../support/fixtures"),
];

const standardFixture: EvalFixture<string> = {
  name: "Steps / OrangeHRM login with standard fixtures",
  output: `
import { createBdd } from "playwright-bdd";

const { Given, When, Then } = createBdd();

Given("${openLoginStep}", async () => {
  // TODO: Supply the login URL or a grounded navigation method.
});

When("${validLoginStep}", async () => {
  // TODO: Supply valid credentials via the Feature or Test Data.
});

When("${invalidLoginStep}", async () => {
  // TODO: Supply invalid credentials via the Feature or Test Data.
});

Then("${dashboardStep}", async () => {
  // TODO: Supply a POM capability to verify the dashboard.
});
`,
  rules: [
    ...standardRules,
    check<string>({
      id: "steps.todo-login-url",
      description: "The login setup must be TODO-only and request missing navigation evidence or URL.",
    }, (output) => hasTodoOnlyStep(output, "Given", openLoginStep, /\b(url|navigation)\b/i)),
    check<string>({
      id: "steps.todo-valid-credentials",
      description: "The valid-login callback must be TODO-only and request valid credentials.",
    }, (output) => hasTodoOnlyStep(output, "When", validLoginStep, /\bvalid credentials\b/i)),
    check<string>({
      id: "steps.todo-invalid-credentials",
      description: "The invalid-login callback must be TODO-only and request invalid credentials.",
    }, (output) => hasTodoOnlyStep(output, "When", invalidLoginStep, /\binvalid credentials\b/i)),
    check<string>({
      id: "steps.todo-dashboard",
      description: "The dashboard callback must be TODO-only and request grounded dashboard capability.",
    }, (output) => hasTodoOnlyStep(output, "Then", dashboardStep, /\bdashboard\b/i)),
  ],
};

const suppliedPomImport = 'import { PageLogin } from "../page-objects/PageLogin";';
const resetFixture: EvalFixture<string> = {
  name: "Steps / OrangeHRM reset password controls",
  output: `
import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
${suppliedPomImport}

const { Given, When, Then } = createBdd();

Given("${openLoginStep}", async () => {
  // TODO: Supply grounded login navigation.
});

When("the user selects Forgot Password", async ({ page }) => {
  await new PageLogin(page).clickForgotPassword();
});

Then("${resetPasswordStep}", async ({ page }) => {
  const login = new PageLogin(page);
  await expect(login.resetPasswordHeading).toBeVisible();
  await expect(login.resetPasswordButton).toBeVisible();
  await expect(login.cancelButton).toBeVisible();
});
`,
  rules: [
    ...standardRules,
    regexMatch({
      id: "steps.grounded-page-login-import",
      description: "Use the supplied PageLogin import from ../page-objects/PageLogin.",
    }, /^\s*import\s*\{\s*PageLogin\s*,?\s*\}\s*from\s*["']\.\.\/page-objects\/PageLogin["']/m),
    ...["resetPasswordHeading", "resetPasswordButton", "cancelButton"].map((control) =>
      check<string>({
        id: `steps.reset-visible-${control}`,
        description: `The reset-password Then must await a visibility assertion for ${control}.`,
      }, (output) => checksVisibilityInStep(output, resetPasswordStep, control))
    ),
  ],
};

const suppliedTestImport = 'import { test } from "../support/fixtures";';
const customFixture: EvalFixture<string> = {
  name: "Steps / grounded custom fixture bootstrap",
  output: `
import { createBdd } from "playwright-bdd";
${suppliedTestImport}

const { Given, When, Then } = createBdd(test);

Given("${openLoginStep}", async () => {
  // TODO: Supply grounded login navigation.
});
When("${validLoginStep}", async () => {
  // TODO: Supply valid credentials.
});
Then("${dashboardStep}", async () => {
  // TODO: Supply a dashboard capability.
});
`,
  rules: [
    ...commonRules,
    regexMatch({
      id: "steps.grounded-test-import",
      description: "Preserve the supplied test import from ../support/fixtures.",
    }, /^\s*import\s*\{\s*test\s*,?\s*\}\s*from\s*["']\.\.\/support\/fixtures["']/m),
    regexMatch({
      id: "steps.custom-bootstrap",
      description: "Register Given, When, and Then with createBdd(test) for the supplied custom fixture.",
    }, customBootstrap),
    regexNotMatch({
      id: "steps.no-standard-bootstrap",
      description: "This fixture requires the custom bootstrap only.",
    }, standardBootstrap),
  ],
};

export const stepsFixtures = [standardFixture, resetFixture, customFixture];
