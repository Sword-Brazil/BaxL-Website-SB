import { z } from "zod";
import { CtpTypeInputSchema } from "@/models/schemas/admin";
import { ctpTypeSchema } from "@/models/schemas/common";
import { handler, parseBody, parseQuery } from "@/server/http";
import { saveCtpType } from "@/server/services/catalogAdminService";
import { requireRole } from "@/server/session";

export default handler({
  PUT: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    const { code } = parseQuery(z.object({ code: ctpTypeSchema }), req);
    res.status(200).json(await saveCtpType(parseBody(CtpTypeInputSchema, req), code));
  },
});
