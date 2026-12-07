import { check, notContains, type EvalFixture } from "../../lib/evaluation";
import { mutation } from "../mutations";
import { orangeHrmCriticalLoginFixture, orangeHrmCriticalLoginMutations } from "./orangehrmLogin";
import { checkoutFixture, projectStepMutations, registrationFixture, searchFixture, transferFixture } from "./projects";
import { customStepsRules, requiredStepMembers, standardStepsRules, todoOnlyStep } from "./rules";
import { hasNamedImport, type StepKeyword } from "./source";

const openLoginStep = "the login page is open";
const validLoginStep = "the user submits valid credentials";
const invalidLoginStep = "the user submits invalid credentials";
const dashboardStep = "the dashboard is displayed";
const resetPasswordStep = "the reset password page is displayed with the required controls";

const orangeHrmGrounding = [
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
    ...standardStepsRules(),
    ...orangeHrmGrounding,
    todoOnlyStep("todo-login-url", "Given", openLoginStep, /\b(url|navigation)\b/i, "navigation evidence or a URL"),
    todoOnlyStep("todo-valid-credentials", "When", validLoginStep, /\bvalid credentials\b/i, "valid credentials"),
    todoOnlyStep("todo-invalid-credentials", "When", invalidLoginStep, /\binvalid credentials\b/i, "invalid credentials"),
    todoOnlyStep("todo-dashboard", "Then", dashboardStep, /\bdashboard\b/i, "a grounded dashboard capability"),
  ],
};

const authImport = { name: "AuthenticationFlow", path: "../support/AuthenticationFlow", optional: true };

function loginStep(id: string, keyword: StepKeyword, step: string, member: string, detail: RegExp, missing: string) {
  const [action] = requiredStepMembers(id, keyword, step, [{ member }]);
  const todo = todoOnlyStep(id, keyword, step, detail, missing);

  return check<string>({
    id: `steps.login-${id}`,
    description: `${action.description} If evidence is missing, use a TODO-only callback requesting ${missing}.`,
  }, (output) => todo.evaluate(output) === null ||
    (hasNamedImport(output, authImport.path, authImport.name) && action.evaluate(output) === null));
}

export const loginFixture: EvalFixture<string> = {
  name: "Steps / login with grounded authentication flow",
  output: `
import { createBdd } from "playwright-bdd";
import { AuthenticationFlow } from "${authImport.path}";

const { Given, When, Then } = createBdd();

Given("${openLoginStep}", async ({ page }) => {
  const authentication = new AuthenticationFlow(page);
  await authentication.openLoginPage();
});

When("${validLoginStep}", async ({ page }) => {
  const authentication = new AuthenticationFlow(page);
  await authentication.signInWithValidCredentials();
});

When("${invalidLoginStep}", async ({ page }) => {
  const authentication = new AuthenticationFlow(page);
  await authentication.signInWithInvalidCredentials();
});

Then("${dashboardStep}", async ({ page }) => {
  const authentication = new AuthenticationFlow(page);
  await authentication.verifyDashboard();
});
`,
  rules: [
    ...standardStepsRules([authImport]),
    loginStep("setup", "Given", openLoginStep, "openLoginPage", /\b(url|navigation)\b/i, "navigation evidence or a URL"),
    loginStep("valid-credentials", "When", validLoginStep, "signInWithValidCredentials", /\bvalid credentials\b/i, "valid credentials"),
    loginStep("invalid-credentials", "When", invalidLoginStep, "signInWithInvalidCredentials", /\binvalid credentials\b/i, "invalid credentials"),
    loginStep("result", "Then", dashboardStep, "verifyDashboard", /\bdashboard\b/i, "a grounded dashboard capability"),
  ],
};

const loginTodoFixture: EvalFixture<string> = {
  name: "Steps / login with missing evidence",
  output: standardFixture.output,
  rules: loginFixture.rules,
};

const loginPomPath = "../page-objects/PageLogin";
const resetControls = ["resetPasswordHeading", "resetPasswordButton", "cancelButton"];
const resetFixture: EvalFixture<string> = {
  name: "Steps / OrangeHRM reset password controls",
  output: `
import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { PageLogin } from "${loginPomPath}";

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
    ...standardStepsRules([{ name: "PageLogin", path: loginPomPath, ruleId: "steps.grounded-page-login-import" }]),
    ...orangeHrmGrounding,
    ...requiredStepMembers("reset-visible", "Then", resetPasswordStep,
      resetControls.map((member) => ({ member, matcher: "toBeVisible" }))
    ),
  ],
};

const customFixturePath = "../support/fixtures";
const customFixture: EvalFixture<string> = {
  name: "Steps / generic web login with grounded custom fixture",
  output: `
import { createBdd } from "playwright-bdd";
import { test } from "${customFixturePath}";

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
  rules: customStepsRules(customFixturePath),
};

export const stepsFixtures = [
  standardFixture, resetFixture, customFixture, loginFixture, loginTodoFixture, orangeHrmCriticalLoginFixture,
  searchFixture, checkoutFixture, transferFixture, registrationFixture,
];

export const stepMutations = [
  mutation(standardFixture, "ungrounded custom bootstrap", ["steps.standard-bootstrap", "steps.no-custom-bootstrap"],
    (output) => output.replace("createBdd()", "createBdd(test)")),
  mutation(resetFixture, "two of three controls", ["steps.reset-visible-cancelButton"],
    (output) => output.replace("await expect(login.cancelButton).toBeVisible();", "// Check the cancel button later.")),
  mutation(resetFixture, "one of three controls", ["steps.reset-visible-resetPasswordButton", "steps.reset-visible-cancelButton"],
    (output) => output.replace(/^ +await expect\(login\.(?:resetPasswordButton|cancelButton)\).+\n/gm, "")),
  mutation(customFixture, "base test import substituted", ["steps.grounded-test-import", "steps.no-native-test-import"],
    (output) => output.replace(customFixturePath, "@playwright/test")),
  mutation(loginFixture, "valid action used for invalid credentials", ["steps.login-invalid-credentials"],
    (output) => output.replace("authentication.signInWithInvalidCredentials()", "authentication.signInWithValidCredentials()")),
  mutation(loginFixture, "invented authentication import", ["steps.grounded-imports-only", "steps.login-setup"],
    (output) => output.replace(authImport.path, "../guessed/AuthenticationFlow")),
  mutation(loginTodoFixture, "direct selector added to TODO", ["steps.login-setup", "steps.no-direct-locator"],
    (output) => output.replace("// TODO: Supply the login URL", 'await page.locator("form").count();\n  // TODO: Supply the login URL')),
  ...orangeHrmCriticalLoginMutations,
  ...projectStepMutations,
];
