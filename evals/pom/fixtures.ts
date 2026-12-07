import type { EvalFixture } from "../../lib/evaluation";
import { mutation } from "../mutations";
import { pomRules } from "./rules";

export const accountForm: EvalFixture<string> = {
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
  rules: pomRules("typescript", "AccountPage"),
};

const registration: EvalFixture<string> = {
  name: "POM / Java Selenium registration form",
  output: `
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;

public class RegistrationPage {
    private final WebDriver driver;
    private final By emailField = By.id("email");
    private final By submitButton = By.id("register");

    public RegistrationPage(WebDriver driver) {
        this.driver = driver;
    }

    public void enterEmail(String email) {
        driver.findElement(emailField).sendKeys(email);
    }

    public void submit() {
        driver.findElement(submitButton).click();
    }
}
`,
  rules: pomRules("java", "RegistrationPage"),
};

const search: EvalFixture<string> = {
  name: "POM / Python Playwright search page",
  output: `
from playwright.sync_api import Page

class SearchPage:
    def __init__(self, page: Page) -> None:
        self.page = page
        self.query = page.get_by_role("searchbox")

    def open(self, url: str) -> None:
        self.page.goto(url)

    def search(self, term: str) -> None:
        self.query.fill(term)
        self.query.press("Enter")
`,
  rules: pomRules("python", "SearchPage", { allowNavigation: true }),
};

const mobileLogin: EvalFixture<string> = {
  name: "POM / TypeScript Mobilewright sign-in screen",
  output: `
import type { android } from "mobilewright";

type MobileScreen = Awaited<ReturnType<typeof android.launch>>["screen"];

export class MobileSignInScreen {
  private readonly emailField;
  private readonly continueButton;

  constructor(screen: MobileScreen) {
    this.emailField = screen.getByTestId("sign_in_email");
    this.continueButton = screen.getByTestId("sign_in_continue");
  }

  async enterEmail(email: string): Promise<void> {
    await this.emailField.fill(email);
  }

  async continue(): Promise<void> {
    await this.continueButton.tap();
  }
}
`,
  rules: pomRules("typescript", "MobileSignInScreen"),
};

export const pomFixtures = [accountForm, registration, search, mobileLogin];

export const pomMutations = [
  mutation(accountForm, "Playwright assertion inside POM", ["pom.no-assertions"],
    (output) => output.replace("await this.saveButton.click();", "await expect(this.saveButton).toBeVisible();")),
  mutation(registration, "Selenium navigation without permission", ["pom.no-navigation"],
    (output) => output.replace("this.driver = driver;", 'this.driver = driver;\n        driver.get("/register");')),
  mutation(search, "pytest test in Page Object", ["pom.no-test-spec", "pom.no-assertions"],
    (output) => output + "\ndef test_search():\n    assert True\n"),
];
