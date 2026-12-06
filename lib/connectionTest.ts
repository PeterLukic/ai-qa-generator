export const CONNECTION_TEST_TIMEOUT_MS = 25_000;

export function parseConnectionBaseUrl(value: string): URL | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    url.hash
  ) {
    return null;
  }

  return url;
}

export async function discoverOllamaModels(
  baseUrl: string,
  apiKey: string,
  signal: AbortSignal
): Promise<string[]> {
  const url = parseConnectionBaseUrl(baseUrl);
  if (!url || url.search) {
    throw new Error("Enter a valid Ollama Base URL using HTTP or HTTPS, without a query string.");
  }

  url.pathname = url.pathname.replace(/\/+$/, "") + "/api/tags";
  const key = apiKey.trim();
  let response: Response;

  try {
    response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      headers: key ? { Authorization: `Bearer ${key}` } : undefined,
      signal,
    });
  } catch {
    throw new Error(
      "Unable to reach Ollama from this browser. Check that Ollama is running, the Base URL is correct, and Ollama allows this browser origin."
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error("Ollama denied access. Check the API key and server permissions.");
  }

  if (!response.ok) {
    throw new Error(`Ollama model discovery failed (HTTP ${response.status}). Check the Base URL.`);
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!payload || typeof payload !== "object" || !("models" in payload) || !Array.isArray(payload.models)) {
    throw new Error("Ollama did not return a valid model list. Check the Base URL.");
  }

  const names = new Set<string>();
  for (const entry of payload.models as unknown[]) {
    if (!entry || typeof entry !== "object") continue;

    const model = "model" in entry && typeof entry.model === "string" ? entry.model.trim() : "";
    const name = "name" in entry && typeof entry.name === "string" ? entry.name.trim() : "";
    if (model || name) names.add(model || name);
  }

  return [...names].sort((a, b) => a.localeCompare(b));
}
