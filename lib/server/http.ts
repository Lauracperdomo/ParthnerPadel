export class RequestError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function response(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function handledError(error: unknown) {
  if (error instanceof RequestError) return response({ error: error.message }, error.status);
  // Database/driver errors may contain connection details or values from a query.
  console.error("[pádel] Falló una solicitud:", error instanceof Error ? error.name : "Error");
  return response({ error: "No pudimos completar la solicitud. Intenta de nuevo." }, 500);
}

export async function boundedBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) {
    throw new RequestError(413, "Los datos enviados son demasiado grandes.");
  }
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  try {
    const bytes = new Uint8Array(limit);
    let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return bytes.subarray(0, length);
      if (length + value.length > limit) {
        await reader.cancel().catch(() => undefined);
        throw new RequestError(413, "Los datos enviados son demasiado grandes.");
      }
      bytes.set(value, length);
      length += value.length;
    }
  } finally {
    reader.releaseLock();
  }
}

export async function jsonObject(request: Request): Promise<Record<string, unknown>> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new RequestError(415, "Envía los datos en formato JSON.");
  }
  const bytes = await boundedBody(request, 8_192);
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new RequestError(400, "El JSON no es válido.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RequestError(400, "Envía un objeto JSON.");
  }
  return value as Record<string, unknown>;
}
