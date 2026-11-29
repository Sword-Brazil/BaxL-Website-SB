import { handler } from "@/server/http";
import { getMaintenance } from "@/server/services/maintenanceService";

/** Pública: a tela de manutenção mostra a mensagem e a previsão de volta do admin. */
export default handler({
  GET: async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(await getMaintenance());
  },
});
