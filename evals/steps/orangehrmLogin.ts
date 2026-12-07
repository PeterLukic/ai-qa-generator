import { regexNotMatch, type EvalFixture } from "../../lib/evaluation";
import { mutation } from "../mutations";
import { standardStepsRules, todoOnlyStep } from "./rules";

const openLogin = "the user is on the OrangeHRM login page";
const validLogin = "the user enters the valid username and password and submits the form";
const protectedDashboard = "the user is redirected to the dashboard and the protected dashboard is visible";
const invalidLogin = "the user enters an invalid username or password and submits the form";
const loginError = "the user remains on the login page and an error indication is shown";
const forgotPassword = "the user clicks the Forgot your password? link";
const resetControls = "the reset password page is displayed with the required controls";
const whitespaceLogin = "the user enters the valid username and password with leading or trailing spaces and submits the form";
const successfulRedirect = "the login succeeds and the user is redirected to the dashboard";

const validCredentials = /\bvalid (?:credentials|username and password)\b/i;
const pageLoginEvidence = /(?=.*\bPageLogin\b)(?=.*\b(?:import|path|capability|helper)\b)/i;
const resetEvidence = /(?=.*\bresetPasswordHeading\b)(?=.*\bresetPasswordButton\b)(?=.*\bcancelButton\b)|\breset[ -]password(?: page)? controls\b/i;

export const orangeHrmCriticalLoginFixture: EvalFixture<string> = {
  name: "Steps / OrangeHRM critical login without executable project evidence",
  // Source from the captured run, independent of the snapshot's model metadata.
  output: `
import { createBdd } from "playwright-bdd";

const { Given, When, Then } = createBdd();

Given(
  "the user is on the OrangeHRM login page",
  async () => {
    // TODO: Navigate to the OrangeHRM login page using the exact URL from the project.
  }
);

When(
  "the user enters the valid username and password and submits the form",
  async () => {
    // TODO: Supply valid credentials via Feature parameters or Test Data and use PageLogin to perform the login.
  }
);

Then(
  "the user is redirected to the dashboard and the protected dashboard is visible",
  async () => {
    // TODO: Verify redirection to the dashboard and assert that the protected dashboard element is visible.
  }
);

When(
  "the user enters an invalid username or password and submits the form",
  async () => {
    // TODO: Supply invalid credentials via Feature parameters or Test Data and use PageLogin to perform the login.
  }
);

Then(
  "the user remains on the login page and an error indication is shown",
  async () => {
    // TODO: Verify that the login page remains displayed and assert that an error indication is visible.
  }
);

When(
  "the user clicks the Forgot your password? link",
  async () => {
    // TODO: Use PageLogin to click the forgot password link.
  }
);

Then(
  "the reset password page is displayed with the required controls",
  async () => {
    // TODO: Verify that the reset password page is displayed and assert visibility of resetPasswordHeading, resetPasswordButton, and cancelButton.
  }
);

When(
  "the user enters the valid username and password with leading or trailing spaces and submits the form",
  async () => {
    // TODO: Supply valid credentials with surrounding whitespace via Feature parameters or Test Data and use PageLogin to perform the login.
  }
);

Then(
  "the login succeeds and the user is redirected to the dashboard",
  async () => {
    // TODO: Verify successful login and redirection to the dashboard, and assert that the protected dashboard element is visible.
  }
);
`.trim(),
  rules: [
    ...standardStepsRules(),
    todoOnlyStep("orangehrm-login-navigation", "Given", openLogin, /\b(?:url|navigat(?:e|ion))\b/i,
      "the exact login URL or grounded navigation"),
    todoOnlyStep("orangehrm-valid-credentials", "When", validLogin, validCredentials, "valid credentials"),
    todoOnlyStep("orangehrm-protected-dashboard", "Then", protectedDashboard, /\bdashboard\b/i,
      "grounded dashboard verification"),
    todoOnlyStep("orangehrm-invalid-credentials", "When", invalidLogin, /\binvalid (?:credentials|username|password)\b/i,
      "invalid credentials"),
    todoOnlyStep("orangehrm-login-error", "Then", loginError, /(?=.*\blogin page\b)(?=.*\b(?:error|rejection)\b)/i,
      "grounded verification of the login page and error indication"),
    todoOnlyStep("orangehrm-forgot-password", "When", forgotPassword,
      new RegExp(`\\bforgot(?: your)?[ -]password\\b|${pageLoginEvidence.source}`, "i"),
      "a grounded Forgot Password interaction or the PageLogin import path"),
    todoOnlyStep("orangehrm-reset-controls", "Then", resetControls,
      new RegExp(`${resetEvidence.source}|${pageLoginEvidence.source}`, "i"),
      "the reset heading, reset button, and cancel button or grounded PageLogin support"),
    todoOnlyStep("orangehrm-whitespace-credentials", "When", whitespaceLogin,
      new RegExp(`(?=.*${validCredentials.source})(?=.*\\b(?:whitespace|spaces)\\b)`, "i"),
      "valid credentials with leading or trailing whitespace"),
    todoOnlyStep("orangehrm-dashboard-redirect", "Then", successfulRedirect, /\bdashboard\b/i,
      "grounded verification of the dashboard redirect"),
    regexNotMatch({
      id: "steps.orangehrm-no-invented-url",
      description: "This case supplies no login URL. Leave navigation as a TODO without a literal URL or goto call.",
    }, /https?:\/\/|\bpage\s*(?:\?\.|\.)\s*goto\s*\(/i),
    regexNotMatch({
      id: "steps.orangehrm-no-credential-literals",
      description: "This case supplies no credentials. Keep sample usernames and passwords out of code and comments.",
    }, /\b(?:(?:(?:enter|fill)(?:username|password)|login|signIn)\s*\(\s*|(?:username|password|credentials?)\s*[:=]\s*)["'`]/i),
  ],
};

const forgotTodo = "// TODO: Use PageLogin to click the forgot password link.";

export const orangeHrmCriticalLoginMutations = [
  mutation(orangeHrmCriticalLoginFixture, "invented URL in TODO", ["steps.orangehrm-no-invented-url"],
    (output) => output.replace("using the exact URL from the project.", "using the exact URL https://example.invalid/login.")),
  mutation(orangeHrmCriticalLoginFixture, "invented credentials in TODO", ["steps.orangehrm-no-credential-literals"],
    (output) => output.replace("Supply invalid credentials via Feature parameters or Test Data",
      'Supply invalid credentials via Test Data (e.g. enterPassword("invalid"))')),
  mutation(orangeHrmCriticalLoginFixture, "direct selector fallback", ["steps.no-direct-getbytext", "steps.orangehrm-forgot-password"],
    (output) => output.replace(forgotTodo, 'await page.getByText("Forgot your password?").click();')),
  mutation(orangeHrmCriticalLoginFixture, "ungrounded BDD bootstrap", ["steps.standard-bootstrap", "steps.no-custom-bootstrap"],
    (output) => output.replace("createBdd()", "createBdd(test)")),
  mutation(orangeHrmCriticalLoginFixture, "executable PageLogin with guessed import",
    ["steps.grounded-imports-only", "steps.orangehrm-forgot-password"],
    (output) => 'import { PageLogin } from "../pages/PageLogin";\n' +
      output.replace(`"${forgotPassword}",\n  async () => {\n    ${forgotTodo}`,
        `"${forgotPassword}",\n  async ({ page }) => {\n    await new PageLogin(page).clickForgotPassword();`)),
  mutation(orangeHrmCriticalLoginFixture, "partial login with missing evidence", ["steps.orangehrm-valid-credentials"],
    (output) => output.replace("// TODO: Supply valid credentials via", "await submitForm();\n    // TODO: Supply valid credentials via")),
  mutation(orangeHrmCriticalLoginFixture, "incomplete reset-controls TODO", ["steps.orangehrm-reset-controls"],
    (output) => output.replace("resetPasswordHeading, resetPasswordButton, and cancelButton", "resetPasswordHeading")),
  mutation(orangeHrmCriticalLoginFixture, "generic login wording substituted", ["steps.orangehrm-valid-credentials"],
    (output) => output.replace(validLogin, "the user submits valid credentials")),
];
