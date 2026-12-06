import { NextResponse } from "next/server";

import { CONNECTION_TEST_TIMEOUT_MS } from "@/lib/connectionTest";

const ALLOWED_MODELS = [
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
] as const;

function isAllowedModel(model: string): boolean {
  return ALLOWED_MODELS.includes(
    model as (typeof ALLOWED_MODELS)[number]
  );
}

export async function POST(request: Request) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONNECTION_TEST_TIMEOUT_MS);

  try {
    const body = await request.json();

    const {
      apiKey,
      model,
    } = body;

    // =========================================
    // VALIDATE API KEY
    // =========================================

    if (
      !apiKey ||
      typeof apiKey !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Groq API key is required.",
        },
        {
          status: 400,
        }
      );
    }

    // =========================================
    // VALIDATE MODEL
    // =========================================

    if (
      !model ||
      typeof model !== "string" ||
      !isAllowedModel(model)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Invalid Groq model.",
        },
        {
          status: 400,
        }
      );
    }

    console.log(
      "Testing Groq connection with model:",
      model
    );

    // NEVER log API key.

    // =========================================
    // GROQ REQUEST
    // =========================================

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        signal: AbortSignal.any([controller.signal, request.signal]),

        headers: {
          Authorization:
            `Bearer ${apiKey}`,

          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          model,

          messages: [
            {
              role: "user",
              content:
                "Reply with only the word OK.",
            },
          ],
        }),
      }
    );

    // =========================================
    // ERROR
    // =========================================

    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      console.error(
        "Groq connection failed:",
        response.status
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Invalid or unauthorized Groq API key.",
          },
          {
            status: response.status,
          }
        );
      }

      if (response.status === 429) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Groq rate limit reached.",
          },
          {
            status: 429,
          }
        );
      }

      return NextResponse.json(
        {
          success: false,
          error:
            `Groq connection failed (${response.status}).`,
        },
        {
          status: response.status,
        }
      );
    }

    // =========================================
    // SUCCESS
    // =========================================

    const data =
      await response.json();

    return NextResponse.json({
      success: true,

      message:
        "Groq connection successful.",

      model,

      response:
        data?.choices?.[0]
          ?.message?.content || "OK",
    });

  } catch {
    const timedOut = controller.signal.aborted;
    return NextResponse.json(
      {
        success: false,
        error: timedOut ? "Groq connection timed out." : "Unable to connect to Groq.",
      },
      {
        status: timedOut ? 504 : 500,
      }
    );
  } finally {
    clearTimeout(timeout);
  }
}
