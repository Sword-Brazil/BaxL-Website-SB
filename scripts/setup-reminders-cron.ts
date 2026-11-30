// Liga o agendador dos lembretes de mega eventos no Supabase: o pg_cron chama, a cada 5 min,
// GET <site>/api/cron/reminders com "Authorization: Bearer <Settings.cronToken>" (via pg_net).
// A senha fica só no banco: nada de segredo no código nem nas variáveis da Vercel.
//
// Uso (uma vez; rodar de novo troca o endereço):
//   npx tsx scripts/setup-reminders-cron.ts https://swordbrasil.vercel.app
//   npx tsx scripts/setup-reminders-cron.ts --off     (desliga)
import { loadEnvConfig } from "@next/env";
import { createPrismaClient } from "../src/server/prismaClient";

const JOB = "mff-event-reminders";

async function main() {
  loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });
  const arg = process.argv[2];
  if (!arg) throw new Error("Informe o endereço do site (ex.: https://swordbrasil.vercel.app) ou --off.");
  const prisma = createPrismaClient();
  try {
    await prisma.$executeRawUnsafe("CREATE EXTENSION IF NOT EXISTS pg_cron");
    await prisma.$executeRawUnsafe("CREATE EXTENSION IF NOT EXISTS pg_net");
    await prisma.$executeRawUnsafe(`SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = '${JOB}'`);
    if (arg === "--off") return console.log("Agendador de lembretes desligado.");

    const site = new URL(arg);
    if (site.protocol !== "https:") throw new Error("Use o endereço https do site.");
    const url = new URL("/api/cron/reminders", site).toString().replace(/'/g, "");
    await prisma.$executeRawUnsafe(
      `SELECT cron.schedule('${JOB}', '*/5 * * * *', $job$
        SELECT net.http_get(
          url := '${url}',
          headers := jsonb_build_object('Authorization', 'Bearer ' || (SELECT "cronToken" FROM public."Settings" WHERE id = 1)),
          timeout_milliseconds := 20000
        )
      $job$)`,
    );
    console.log(`Agendador ligado: a cada 5 min chama ${url}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
