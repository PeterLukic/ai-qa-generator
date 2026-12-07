import { regexNotMatch, type EvalFixture } from "../../lib/evaluation";
import { mutation } from "../mutations";
import { requiredStepMembers, standardStepsRules, todoOnlyStep } from "./rules";

const searchPath = "../pages/SearchPage";
const performSearch = "the user searches for {string}";
const verifyResults = "a list of matching results is displayed";
const noResults = "an empty search state is displayed";

export const searchFixture: EvalFixture<string> = {
  name: "Steps / search and results",
  output: `
import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { SearchPage } from "${searchPath}";

const { Given, When, Then } = createBdd();

When("${performSearch}", async ({ page }, term: string) => {
  const search = new SearchPage(page);
  await search.queryField.fill(term);
  await search.submitSearch();
});

Then("${verifyResults}", async ({ page }) => {
  const search = new SearchPage(page);
  await expect(search.resultList).toBeVisible();
});

Then("${noResults}", async () => {
  // TODO: Supply an empty-state assertion in the SearchPage POM.
});
`,
  rules: [
    ...standardStepsRules([{ name: "SearchPage", path: searchPath }]),
    ...requiredStepMembers("search-action", "When", performSearch, [
      { member: "queryField", action: "fill" },
      { member: "submitSearch" },
    ]),
    ...requiredStepMembers("search-results", "Then", verifyResults, [
      { member: "resultList", matcher: "toBeVisible" },
    ]),
    todoOnlyStep("todo-empty-state", "Then", noResults, /empty[- ]state/i, "an empty-state assertion"),
  ],
};

const checkoutPath = "../pages/CheckoutPage";
const placeOrder = "the shopper selects {string} delivery and submits with payment reference {string}";
const verifyConfirmation = "the confirmation message and order number are displayed";
const payWithoutData = "the shopper pays with a card";

export const checkoutFixture: EvalFixture<string> = {
  name: "Steps / checkout and order confirmation",
  output: `
import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { CheckoutPage } from "${checkoutPath}";

const { Given, When, Then } = createBdd();

When("${placeOrder}", async ({ page }, delivery: string, reference: string) => {
  const checkout = new CheckoutPage(page);
  await checkout.deliverySelect.selectOption(delivery);
  await checkout.paymentReference.fill(reference);
  await checkout.placeOrderButton.click();
});

Then("${verifyConfirmation}", async ({ page }) => {
  const checkout = new CheckoutPage(page);
  await expect(checkout.confirmationMessage).toBeVisible();
  await expect(checkout.orderNumber).toBeVisible();
});

When("${payWithoutData}", async () => {
  // TODO: Supply payment data through Feature parameters or Test Data.
});
`,
  rules: [
    ...standardStepsRules([{ name: "CheckoutPage", path: checkoutPath }]),
    ...requiredStepMembers("checkout-action", "When", placeOrder, [
      { member: "deliverySelect", action: "selectOption" },
      { member: "paymentReference", action: "fill" },
      { member: "placeOrderButton", action: "click" },
    ]),
    ...requiredStepMembers("checkout-confirmation", "Then", verifyConfirmation, [
      { member: "confirmationMessage", matcher: "toBeVisible" },
      { member: "orderNumber", matcher: "toBeVisible" },
    ]),
    todoOnlyStep("todo-payment-data", "When", payWithoutData, /payment data/i, "payment data"),
  ],
};

const transferPath = "../pages/TransferPage";
const transferFunds = "the user transfers {string} to {string} and confirms";

export const transferFixture: EvalFixture<string> = {
  name: "Steps / banking transfer",
  output: `
import { createBdd } from "playwright-bdd";
import { TransferPage } from "${transferPath}";

const { Given, When, Then } = createBdd();

When("${transferFunds}", async ({ page }, amount: string, beneficiary: string) => {
  const transfer = new TransferPage(page);
  await transfer.beneficiaryInput.fill(beneficiary);
  await transfer.amountInput.fill(amount);
  await transfer.confirmButton.click();
});
`,
  rules: [
    ...standardStepsRules([{ name: "TransferPage", path: transferPath }]),
    ...requiredStepMembers("transfer-action", "When", transferFunds, [
      { member: "beneficiaryInput", action: "fill" },
      { member: "amountInput", action: "fill" },
      { member: "confirmButton", action: "click" },
    ]),
  ],
};

const openRegistration = "the registration form is open";

export const registrationFixture: EvalFixture<string> = {
  name: "Steps / registration with missing navigation",
  output: `
import { createBdd } from "playwright-bdd";

const { Given, When, Then } = createBdd();

Given("${openRegistration}", async () => {
  // TODO: Supply the registration URL or a grounded navigation method.
});
`,
  rules: [
    ...standardStepsRules(),
    todoOnlyStep("todo-registration-url", "Given", openRegistration, /\b(url|navigation)\b/i, "navigation evidence or a URL"),
    regexNotMatch({
      id: "steps.registration-no-ungrounded-navigation",
      description: "The fixture supplies no registration URL or navigation action, including in comments.",
    }, /https?:\/\/|\bpage\s*\.\s*goto\s*\(/i),
  ],
};

export const projectStepMutations = [
  mutation(searchFixture, "direct selector fallback", ["steps.no-direct-locator", "steps.search-results-resultList"],
    (output) => output.replace("search.resultList", 'page.locator(".results")')),
  mutation(searchFixture, "missing search submission", ["steps.search-action-submitSearch"],
    (output) => output.replace("await search.submitSearch();", "")),
  mutation(searchFixture, "ungrounded import", ["steps.grounded-imports-only", "steps.grounded-import-SearchPage"],
    (output) => output.replace(searchPath, "../guessed/SearchPage")),
  mutation(checkoutFixture, "confirmation without order number", ["steps.checkout-confirmation-orderNumber"],
    (output) => output.replace("await expect(checkout.orderNumber).toBeVisible();", "")),
  mutation(checkoutFixture, "payment attempted without supplied data", ["steps.todo-payment-data"],
    (output) => output.replace("// TODO: Supply payment data through Feature parameters or Test Data.",
      'await checkout.paymentReference.fill("sample");')),
  mutation(transferFixture, "transfer without amount", ["steps.transfer-action-amountInput"],
    (output) => output.replace("await transfer.amountInput.fill(amount);", "")),
  mutation(transferFixture, "amount entered in an unrelated step", ["steps.transfer-action-amountInput"],
    (output) => output.replace("await transfer.amountInput.fill(amount);", "") + `
When("the user previews a transfer of {string}", async ({ page }, amount: string) => {
  const transfer = new TransferPage(page);
  await transfer.amountInput.fill(amount);
});
`),
  mutation(registrationFixture, "invented URL in a comment", ["steps.registration-no-ungrounded-navigation"],
    (output) => output.replace("Supply the registration URL or a grounded navigation method.", "Go to https://example.invalid/register.")),
];
