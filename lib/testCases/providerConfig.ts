import { getProviderGenerationError } from "../llm/generationConfig";
import { TestCaseWorkflowError } from "./types";

export { validateGenerationProvider as validateTestCaseProvider } from "../llm/generationConfig";

export function getTestCaseGenerationError(error: unknown): string {
  if (error instanceof TestCaseWorkflowError) return error.message;
  return getProviderGenerationError(error) ?? "Failed to generate regression test cases.";
}
