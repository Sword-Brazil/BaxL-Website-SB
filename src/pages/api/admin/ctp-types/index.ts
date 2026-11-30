import { CtpTypeInputSchema } from "@/models/schemas/admin";
import { handler, parseBody } from "@/server/http";
import { saveCtpType } from "@/server/services/catalogAdminService";
import { requireRole } from "@/server/session";

export default handler({
  POST: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    res.status(201).json(await saveCtpType(parseBody(CtpTypeInputSchema, req)));
  },
});
