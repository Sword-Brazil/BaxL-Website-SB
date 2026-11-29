import { z } from "zod";
import { MegaEventSchema } from "@/models/schemas/push";
import { idSchema } from "@/models/schemas/common";
import { handler, parseBody, parseQuery } from "@/server/http";
import { deleteEvent, saveEvent } from "@/server/services/eventService";
import { requireRole } from "@/server/session";

export default handler({
  PUT: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    const { id } = parseQuery(z.object({ id: idSchema }), req);
    res.status(200).json(await saveEvent(parseBody(MegaEventSchema, req), id));
  },
  DELETE: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    const { id } = parseQuery(z.object({ id: idSchema }), req);
    await deleteEvent(id);
    res.status(204).end();
  },
});
