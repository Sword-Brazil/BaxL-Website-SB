import { z } from "zod";
import { EventRemindersSchema } from "@/models/schemas/push";
import { idSchema } from "@/models/schemas/common";
import { handler, parseBody, parseQuery } from "@/server/http";
import { setReminders } from "@/server/services/eventService";
import { requireUser } from "@/server/session";

export default handler({
  PUT: async (req, res) => {
    const user = await requireUser(req, res);
    const { eventId } = parseQuery(z.object({ eventId: idSchema }), req);
    res.status(200).json({ leads: await setReminders(user.id, eventId, parseBody(EventRemindersSchema, req).leads) });
  },
});
