import { getAuth } from "../../../../lib/server/auth";
import { boundedBody, handledError, RequestError } from "../../../../lib/server/http";
import { acceptsMutationOrigin } from "../../../../lib/server/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const translations: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "El correo o la contraseña no son correctos.",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres.",
  PASSWORD_TOO_LONG: "La contraseña no puede superar los 128 caracteres.",
  INVALID_EMAIL: "Escribe un correo válido.",
  INVALID_NAME: "Escribe un nombre de hasta 70 caracteres.",
  USER_ALREADY_EXISTS: "Ya existe una cuenta con ese correo.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese correo.",
  INVALID_ORIGIN: "El origen de la solicitud no está permitido.",
  MISSING_OR_NULL_ORIGIN: "El origen de la solicitud no está permitido.",
};

async function authRoute(request: Request) {
  try {
    let forwarded = request;
    if (request.method === "POST") {
      if (!acceptsMutationOrigin(request)) throw new RequestError(403, "El origen de la solicitud no está permitido.");
      const body = await boundedBody(request, 16_384);
      forwarded = new Request(request.url, {
        method: request.method,
        headers: request.headers,
        body: body.length > 0 ? new Uint8Array(body) : undefined,
      });
    }

    const auth = await getAuth();
    const result = await auth.handler(forwarded);
    if (result.status < 400) {
      const headers = new Headers(result.headers);
      headers.set("Cache-Control", "private, no-store");
      return new Response(result.body, { status: result.status, headers });
    }

    const details = await result.json().catch(() => null);
    const code = typeof details?.code === "string" ? details.code : undefined;
    const message = (code ? translations[code] : undefined)
      ?? (result.status === 429
        ? "Demasiados intentos. Espera un momento antes de volver a intentarlo."
        : "No se pudo completar la solicitud de acceso. Revisa los datos e inténtalo de nuevo.");
    const headers = new Headers({ "Cache-Control": "private, no-store" });
    const retry = result.headers.get("X-Retry-After");
    if (retry) headers.set("Retry-After", retry);
    if (retry) headers.set("X-Retry-After", retry);
    return Response.json({ code, message, error: message }, { status: result.status, headers });
  } catch (error) {
    return handledError(error);
  }
}

export { authRoute as GET, authRoute as POST };
