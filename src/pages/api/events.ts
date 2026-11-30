import { handler } from "@/server/http";
import { listEvents } from "@/server/services/eventService";
import { requireUser } from "@/server/session";

/** Próximos mega eventos, com os lembretes que o usuário escolheu. */
export default handler({
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(await listEvents(user.id));
  },
});
