import { handler } from "@/server/http";
import { pushPublicKey } from "@/server/services/pushService";

/** Chave pública VAPID para o navegador assinar as notificações (null = envio desligado). */
export default handler({
  GET: async (_req, res) => {
    res.status(200).json({ key: pushPublicKey() });
  },
});
