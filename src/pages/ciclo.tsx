import { useTranslation } from "next-i18next/pages";
import { withTranslations } from "@/lib/pageProps";
import { BaTabs } from "@/views/battle/BaTabs";
import { CycleView } from "@/views/cycle/CycleView";
import { AppLayout } from "@/views/layout/AppLayout";

export const getStaticProps = withTranslations(["cycle", "days"]);

/** BA › 28 dias: o ciclo inteiro, com filtro de semanas e exportação. */
export default function CyclePage() {
  const { t } = useTranslation("cycle");
  return (
    <AppLayout title={t("title")} wide>
      <BaTabs />
      <CycleView />
    </AppLayout>
  );
}
