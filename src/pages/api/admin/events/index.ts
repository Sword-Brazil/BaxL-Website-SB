import { MegaEventSchema } from "@/models/schemas/push";
import { handler, parseBody } from "@/server/http";
import { listAllEvents, saveEvent } from "@/server/services/eventService";
import { requireRole } from "@/server/session";

export default handler({
  GET: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(await listAllEvents());
  },
  POST: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    res.status(201).json(await saveEvent(parseBody(MegaEventSchema, req)));
  },
});
