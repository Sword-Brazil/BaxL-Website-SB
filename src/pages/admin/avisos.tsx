import { useTranslation } from "next-i18next/pages";
import { withTranslations } from "@/lib/pageProps";
import { AdminLayout } from "@/views/admin/AdminLayout";
import { NoticesAdminView } from "@/views/admin/NoticesAdminView";

export const getStaticProps = withTranslations(["admin"]);

export default function AdminNoticesPage() {
  const { t } = useTranslation("admin");
  return (
    <AdminLayout title={t("notices.title")} help={t("notices.help")}>
      <NoticesAdminView />
    </AdminLayout>
  );
}
