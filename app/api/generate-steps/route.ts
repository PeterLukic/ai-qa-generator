import { NextResponse } from "next/server";

import {
  getStepsPrompt,
  type StepsPromptInput,
} from "@/lib/prompts/stepsPrompt";
import { getStepsReviewerPrompt } from "@/lib/prompts/stepsReviewerPrompt";

const ALLOWED_MODELS = [
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
] as const;

const OPTIONAL_STRING_FIELDS = [
  "existingStepsContent",
  "pageManagerContent",
  "testDataContent",
  "utilitiesContent",
  "featureFileName",
  "pomFileName",
  "existingStepsFileName",
  "pageManagerFileName",
  "testDataFileName",
  "utilitiesFileName",
] as const;

function isAllowedModel(model: string): boolean {
  return ALLOWED_MODELS.includes(
    model as (typeof ALLOWED_MODELS)[number]
  );
}

function cleanCode(content: string): string {
  return content
    .trim()
    .replace(/^```typescript\s*/i, "")
    .replace(/^```ts\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

function optionalString(
  value: unknown
): string | undefined {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return undefined;
  }

  return value;
}

async function callGroq(
  apiKey: string,
  model: string,
  prompt: string
): Promise<string> {
  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.2,
        reasoning_effort: "low",
        include_reasoning: false,
        max_completion_tokens: 8192,
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();

    console.error(
      `Groq request failed for ${model}:`,
      response.status,
      errorText
    );

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      throw new Error(
        "Invalid or unauthorized Groq API key."
      );
    }

    if (response.status === 429) {
      throw new Error(
        "Groq rate limit reached. Please wait and try again."
      );
    }

    if (response.status === 413) {
      throw new Error(
        "The supplied Feature, POM, or project context is too large for the Groq request."
      );
    }

    throw new Error(
      `Groq model "${model}" failed with status ${response.status}.`
    );
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;

  if (
    !content ||
    typeof content !== "string"
  ) {
    throw new Error(
      `Groq model "${model}" returned an empty response.`
    );
  }

  return content;
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          error: "Invalid request body.",
        },
        {
          status: 400,
        }
      );
    }

    const payload = body as Record<string, unknown>;
    const featureContent = payload.featureContent;
    const pomContent = payload.pomContent;
    const apiKey = payload.apiKey;
    const generatorModel = payload.generatorModel;
    const reviewerModel = payload.reviewerModel;

    if (
      typeof featureContent !== "string" ||
      !featureContent.trim()
    ) {
      return NextResponse.json(
        {
          error: "BDD feature content is required.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      typeof pomContent !== "string" ||
      !pomContent.trim()
    ) {
      return NextResponse.json(
        {
          error: "Page Object Model content is required.",
        },
        {
          status: 400,
        }
      );
    }

    for (const field of OPTIONAL_STRING_FIELDS) {
      const value = payload[field];

      if (
        value !== undefined &&
        value !== null &&
        typeof value !== "string"
      ) {
        return NextResponse.json(
          {
            error: `${field} must be a string when supplied.`,
          },
          {
            status: 400,
          }
        );
      }
    }

    const promptInput: StepsPromptInput = {
      featureContent,
      pomContent,
      existingStepsContent: optionalString(
        payload.existingStepsContent
      ),
      pageManagerContent: optionalString(
        payload.pageManagerContent
      ),
      testDataContent: optionalString(
        payload.testDataContent
      ),
      utilitiesContent: optionalString(
        payload.utilitiesContent
      ),
      featureFileName: optionalString(
        payload.featureFileName
      ),
      pomFileName: optionalString(
        payload.pomFileName
      ),
      existingStepsFileName: optionalString(
        payload.existingStepsFileName
      ),
      pageManagerFileName: optionalString(
        payload.pageManagerFileName
      ),
      testDataFileName: optionalString(
        payload.testDataFileName
      ),
      utilitiesFileName: optionalString(
        payload.utilitiesFileName
      ),
    };

    if (promptInput.testDataContent) {
      try {
        JSON.parse(promptInput.testDataContent);
      } catch {
        return NextResponse.json(
          {
            error: "Test Data must contain valid JSON.",
          },
          {
            status: 400,
          }
        );
      }
    }

    if (
      typeof apiKey !== "string" ||
      !apiKey.trim()
    ) {
      return NextResponse.json(
        {
          error:
            "Groq API key is required. Configure it in Settings.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      typeof generatorModel !== "string" ||
      !isAllowedModel(generatorModel)
    ) {
      return NextResponse.json(
        {
          error: "Invalid Generator model.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      typeof reviewerModel !== "string" ||
      !isAllowedModel(reviewerModel)
    ) {
      return NextResponse.json(
        {
          error: "Invalid Reviewer model.",
        },
        {
          status: 400,
        }
      );
    }

    console.log("Generating BDD step definitions...");
    console.log("Groq Generator:", generatorModel);
    console.log("Groq Reviewer:", reviewerModel);
    console.log("Feature length:", featureContent.length);
    console.log("POM length:", pomContent.length);
    console.log("Optional context:", {
      existingSteps: Boolean(
        promptInput.existingStepsContent
      ),
      pageManager: Boolean(
        promptInput.pageManagerContent
      ),
      testData: Boolean(promptInput.testDataContent),
      utilities: Boolean(promptInput.utilitiesContent),
    });
    // Never log the API key.

    const generatedContent = await callGroq(
      apiKey,
      generatorModel,
      getStepsPrompt(promptInput)
    );
    const generatedCode = cleanCode(generatedContent);

    const reviewedContent = await callGroq(
      apiKey,
      reviewerModel,
      getStepsReviewerPrompt({
        ...promptInput,
        generatedCode,
      })
    );
    const finalCode = cleanCode(reviewedContent);

    return NextResponse.json({
      success: true,
      model: `${generatorModel} + ${reviewerModel}`,
      workflow: {
        provider: "groq",
        generatorModel,
        reviewerModel,
      },
      context: {
        existingSteps: Boolean(
          promptInput.existingStepsContent
        ),
        pageManager: Boolean(
          promptInput.pageManagerContent
        ),
        testData: Boolean(promptInput.testDataContent),
        utilities: Boolean(promptInput.utilitiesContent),
      },
      code: finalCode,
    });
  } catch (error) {
    console.error("Generate Steps API error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate step definitions.";

    return NextResponse.json(
      {
        error: message,
      },
      {
        status: 500,
      }
    );
  }
}
