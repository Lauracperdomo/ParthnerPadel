import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { getAuthSecret, getDb } from "./db.mjs";
import { authOrigin } from "./origin";

function publicName(name: string) {
  const cleaned = name.trim().replace(/\s+/g, " ");
  if (!cleaned || [...cleaned].length > 70 || /\p{Cc}/u.test(cleaned)) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_NAME", message: "Escribe un nombre de hasta 70 caracteres." });
  }
  return cleaned;
}

async function createAuth() {
  const { baseURL, trustedProxyHeaders } = authOrigin();
  const [db, secret] = await Promise.all([getDb(), getAuthSecret()]);
  const ipHeader = process.env.BETTER_AUTH_IP_HEADER?.trim().toLowerCase();
  return betterAuth({
    appName: "Parthner Pádel",
    baseURL,
    secret,
    database: { db, type: "postgres", transaction: true },
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
    advanced: {
      trustedProxyHeaders,
      ipAddress: { ipAddressHeaders: ipHeader ? [ipHeader] : [] },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/get-session": false,
        "/sign-in/email": { window: 10, max: 8 },
        "/sign-up/email": { window: 10, max: 8 },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (user.email.length > 254) throw new APIError("BAD_REQUEST", { code: "INVALID_EMAIL" });
            return { data: { ...user, name: publicName(user.name) } };
          },
        },
        update: {
          before: async (user) => ({
            data: typeof user.name === "string" ? { ...user, name: publicName(user.name) } : user,
          }),
        },
      },
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  auth ??= createAuth().catch((error) => {
    auth = undefined;
    throw error;
  });
  return auth;
}

export async function getAuthUser(request: Request) {
  if (!request.headers.get("cookie")) return null;
  const auth = await getAuth();
  return (await auth.api.getSession({ headers: request.headers }))?.user ?? null;
}
