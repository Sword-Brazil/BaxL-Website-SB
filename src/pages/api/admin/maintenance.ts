import { MaintenanceSchema } from "@/models/schemas/push";
import { handler, parseBody } from "@/server/http";
import { getMaintenance, setMaintenance } from "@/server/services/maintenanceService";
import { requireRole } from "@/server/session";

export default handler({
  GET: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(await getMaintenance());
  },
  PUT: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    res.status(200).json(await setMaintenance(parseBody(MaintenanceSchema, req)));
  },
});
