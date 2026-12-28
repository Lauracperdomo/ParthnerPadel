import { databaseUrl, isPublished } from "./db.mjs";

const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLoopback(url: URL) {
  return loopback.has(url.hostname);
}

function exactOrigin(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if ((!["http:", "https:"].includes(url.protocol)) ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url;
  } catch {
    return null;
  }
}

export function authOrigin() {
  const explicitUrl = process.env.BETTER_AUTH_URL?.trim();
  const allowedHosts = process.env.BETTER_AUTH_ALLOWED_HOSTS?.split(",").map((host) => host.trim()).filter(Boolean) ?? [];
  const hosted = isPublished() || Boolean(databaseUrl());

  if (explicitUrl) {
    const url = exactOrigin(explicitUrl);
    if (!url || (url.protocol !== "https:" && !isLoopback(url))) {
      throw new Error("BETTER_AUTH_URL debe ser un origen HTTPS válido o una URL local.");
    }
    return {
      baseURL: url.origin,
      trustedProxyHeaders: false,
      accepts: (origin: URL) => origin.origin === url.origin,
    };
  }

  if (allowedHosts.length) {
    const hosts = new Set(allowedHosts.map((host) => {
      const url = exactOrigin(`https://${host}`);
      if (!url || !/^[a-z0-9.-]+(?::\d+)?$/i.test(host)) {
        throw new Error("BETTER_AUTH_ALLOWED_HOSTS solo permite hosts exactos sin esquema.");
      }
      return url.host;
    }));
    return {
      baseURL: { allowedHosts: [...hosts], protocol: "https" as const },
      trustedProxyHeaders: process.env.BETTER_AUTH_TRUST_PROXY === "true",
      accepts: (origin: URL) => origin.protocol === "https:" && hosts.has(origin.host),
    };
  }

  if (hosted) {
    throw new Error("Configura BETTER_AUTH_URL o BETTER_AUTH_ALLOWED_HOSTS para el servidor con PostgreSQL.");
  }

  return {
    baseURL: {
      allowedHosts: ["localhost", "localhost:*", "127.0.0.1", "127.0.0.1:*", "[::1]", "[::1]:*"],
      fallback: "http://localhost:3000",
      protocol: "http" as const,
    },
    trustedProxyHeaders: false,
    accepts: (origin: URL) => origin.protocol === "http:" && isLoopback(origin),
  };
}

export function acceptsMutationOrigin(request: Request) {
  const raw = request.headers.get("origin");
  if (!raw) return false;
  const source = exactOrigin(raw);
  if (!source || !authOrigin().accepts(source)) return false;

  // Browsers set this header; a configured origin is only a same-site caller.
  return request.headers.get("sec-fetch-site") !== "cross-site";
}
