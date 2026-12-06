import "server-only";

import type { LookupAddress } from "node:dns";
import { lookup } from "node:dns/promises";
import { validateHeaderValue, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList } from "node:net";

import { parseConnectionBaseUrl } from "../connectionTest";
import { LlmProviderError } from "./types";

export type CustomGatewayConfig = {
  baseUrl: string;
  apiKey: string;
  apiVersion: string;
  region?: string;
  chargeCode?: string;
};

// Keep server-side requests to user-supplied URLs off the deployment's private network.
const nonPublicIpv4 = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  nonPublicIpv4.addSubnet(network, bits, "ipv4");
}

const globalIpv6 = new BlockList();
globalIpv6.addSubnet("2000::", 3, "ipv6");
const specialIpv6 = new BlockList();
specialIpv6.addSubnet("2001::", 23, "ipv6");
specialIpv6.addSubnet("2001:db8::", 32, "ipv6");
specialIpv6.addSubnet("2002::", 16, "ipv6");
specialIpv6.addSubnet("3fff::", 20, "ipv6");

function isPublicAddress({ address, family }: LookupAddress): boolean {
  if (family === 4) return !nonPublicIpv4.check(address, "ipv4");
  return family === 6 && globalIpv6.check(address, "ipv6") && !specialIpv6.check(address, "ipv6");
}

function configurationError(message: string) {
  return new LlmProviderError("custom", "invalid_config", message, 400);
}

export function prepareCustomGateway(config: CustomGatewayConfig) {
  const apiKey = config.apiKey.trim();
  const apiVersion = config.apiVersion.trim();
  const baseUrl = parseConnectionBaseUrl(config.baseUrl);
  if (!apiKey) throw configurationError("An Enterprise API key is required.");
  if (!apiVersion) throw configurationError("API Version is required for a deployment-style request.");
  if (
    !baseUrl ||
    baseUrl.protocol !== "https:" ||
    [...baseUrl.searchParams.keys()].some((key) => key !== "api-version")
  ) {
    throw configurationError("Enter a valid HTTPS gateway Base URL without credentials or extra query parameters.");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Ocp-Apim-Subscription-Key": apiKey,
  };
  const region = config.region?.trim();
  const chargeCode = config.chargeCode?.trim();
  if (region) headers["x-kpmg-region-override"] = region;
  if (chargeCode) headers["x-kpmg-charge-code"] = chargeCode;

  try {
    for (const [name, value] of Object.entries(headers)) validateHeaderValue(name, value);
  } catch {
    throw configurationError("The API key or gateway metadata contains invalid header characters.");
  }

  return { baseUrl, apiVersion, headers };
}

export function buildCustomEndpoint(baseUrl: URL, deployment: string, apiVersion: string): URL {
  if (!deployment || deployment === "." || deployment === ".." || /[/\\]/.test(deployment)) {
    throw configurationError("Enter deployment names, not deployment paths.");
  }

  let encodedDeployment: string;
  try {
    encodedDeployment = encodeURIComponent(deployment);
  } catch {
    throw configurationError("Enter a valid deployment name.");
  }

  const url = new URL(baseUrl);
  const prefix = url.pathname
    .replace(/\/+$/, "")
    .replace(/\/openai(?:\/deployments(?:\/[^/]+(?:\/chat\/completions)?)?)?$/i, "");

  url.pathname = `${prefix}/openai/deployments/${encodedDeployment}/chat/completions`;
  url.search = new URLSearchParams({ "api-version": apiVersion }).toString();
  return url;
}

function lookupGateway(hostname: string, signal?: AbortSignal): Promise<LookupAddress[]> {
  signal?.throwIfAborted();
  if (!signal) return lookup(hostname, { all: true });

  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    void lookup(hostname, { all: true })
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}

export async function resolvePublicGateway(url: URL, signal?: AbortSignal): Promise<LookupAddress> {
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = await lookupGateway(hostname, signal);
  signal?.throwIfAborted();

  if (!addresses.length || addresses.some((address) => !isPublicAddress(address))) {
    throw configurationError("The Enterprise gateway must resolve to a public address.");
  }

  return addresses.find(({ family }) => family === 4) ?? addresses[0];
}

export function postPinnedCustom(
  url: URL,
  address: LookupAddress,
  headers: Record<string, string>,
  payload: string,
  signal?: AbortSignal
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      url,
      {
        method: "POST",
        headers: { ...headers, "Content-Length": String(Buffer.byteLength(payload)) },
        signal,
        agent: false,
        family: address.family,
        // Pin the checked address while retaining normal TLS hostname verification.
        lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
      },
      resolve
    );
    request.on("error", reject);
    request.end(payload);
  });
}
