import { z } from "zod";
import { PushEndpointSchema, PushPrefsUpdateSchema, PushSubscribeSchema } from "@/models/schemas/push";
import { handler, parseBody, parseQuery } from "@/server/http";
import { getPrefs, subscribe, unsubscribe, updatePrefs } from "@/server/services/pushService";
import { requireUser } from "@/server/session";

/** Notificações deste aparelho: ativar, ver/trocar os tipos e desativar. */
export default handler({
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const { endpoint } = parseQuery(z.object({ endpoint: z.string().max(1000) }), req);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ prefs: await getPrefs(user.id, endpoint) });
  },
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    res.status(200).json({ prefs: await subscribe(user.id, parseBody(PushSubscribeSchema, req)) });
  },
  PUT: async (req, res) => {
    const user = await requireUser(req, res);
    const { endpoint, prefs } = parseBody(PushPrefsUpdateSchema, req);
    res.status(200).json({ prefs: await updatePrefs(user.id, endpoint, prefs) });
  },
  DELETE: async (req, res) => {
    const user = await requireUser(req, res);
    await unsubscribe(user.id, parseBody(PushEndpointSchema, req).endpoint);
    res.status(204).end();
  },
});
