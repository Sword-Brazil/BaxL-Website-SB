import { handler } from "@/server/http";
import { notifyMetaChanges, pendingMetaChanges } from "@/server/services/maintenanceService";
import { requireRole } from "@/server/session";

/** "Avisar jogadores": GET lista o que mudou desde o último aviso; POST envia e zera. */
export default handler({
  GET: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ places: await pendingMetaChanges() });
  },
  POST: async (req, res) => {
    await requireRole(req, res, "ADMIN");
    res.status(200).json(await notifyMetaChanges());
  },
});
