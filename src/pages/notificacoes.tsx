import { useTranslation } from "next-i18next/pages";
import { withTranslations } from "@/lib/pageProps";
import { AppLayout } from "@/views/layout/AppLayout";
import { NotificationsView } from "@/views/notifications/NotificationsView";

export const getStaticProps = withTranslations(["notifications"]);

export default function NotificationsPage() {
  const { t } = useTranslation("notifications");
  return (
    <AppLayout title={t("title")}>
      <NotificationsView />
    </AppLayout>
  );
}
