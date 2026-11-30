import { useTranslation } from "next-i18next/pages";
import { withTranslations } from "@/lib/pageProps";
import { AppLayout } from "@/views/layout/AppLayout";
import { AllianceSitesView } from "@/views/sites/AllianceSitesView";

export const getStaticProps = withTranslations(["sites"]);

export default function AllianceSitesPage() {
  const { t } = useTranslation("sites");
  return (
    <AppLayout title={t("title")}>
      <AllianceSitesView />
    </AppLayout>
  );
}
