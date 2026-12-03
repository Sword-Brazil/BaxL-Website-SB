import { useTranslation } from "next-i18next/pages";
import { withTranslations } from "@/lib/pageProps";
import { BaTabs } from "@/views/battle/BaTabs";
import { TodayView } from "@/views/battle/TodayView";
import { AppLayout } from "@/views/layout/AppLayout";

export const getStaticProps = withTranslations(["cycle", "days"]);

/** BA › Hoje: a página inicial mostra um dia por vez (os 28 dias ficam em /ciclo). */
export default function TodayPage() {
  const { t } = useTranslation("cycle");
  return (
    <AppLayout title={t("title")} wide>
      <BaTabs />
      <TodayView />
    </AppLayout>
  );
}
