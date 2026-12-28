import { getAuthUser } from "./auth";
import { handledError, jsonObject, RequestError, response } from "./http";
import { acceptsMutationOrigin } from "./origin";
import { type Action, performAction, readState } from "./padel";

const actions = new Set<string>(["profile", "vote", "tournaments", "enroll", "tournament-status", "result"]);

export async function getPadelState(request: Request) {
  try {
    return response(await readState(await getAuthUser(request)));
  } catch (error) {
    return handledError(error);
  }
}

export async function postPadelAction(request: Request, action: string) {
  try {
    if (!actions.has(action)) throw new RequestError(404, "La acción solicitada no existe.");
    if (!acceptsMutationOrigin(request)) throw new RequestError(403, "El origen de la solicitud no está permitido.");
    const user = await getAuthUser(request);
    if (!user) throw new RequestError(401, "Inicia sesión para continuar.");
    return response(await performAction(action as Action, user, await jsonObject(request)));
  } catch (error) {
    return handledError(error);
  }
}
