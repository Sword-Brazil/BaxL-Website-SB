import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/server/db";
import { HttpError, handler } from "@/server/http";
import { sendDueReminders } from "@/server/services/eventService";

/** Compara em bytes: com acento, o tamanho em caracteres bate mas o em bytes não (e timingSafeEqual lança). */
const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Chamada pelo agendador do Supabase (pg_cron + pg_net) a cada 5 min: envia os lembretes de
 * eventos que venceram. Autorização: "Bearer <Settings.cronToken>" (a senha fica só no banco).
 */
export default handler({
  GET: async (req, res) => {
    const token = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
    const s = await prisma.settings.findUnique({ where: { id: 1 }, select: { cronToken: true } });
    if (!token || !s || !same(token, s.cronToken)) throw new HttpError(401, "UNAUTHENTICATED", "Token inválido");
    res.status(200).json({ sent: await sendDueReminders() });
  },
});
