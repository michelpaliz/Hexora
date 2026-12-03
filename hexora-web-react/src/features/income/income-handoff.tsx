import { useLocale } from "@/i18n";
import { useBusiness } from "@/app/business-context";
import { flutterUrl } from "@/app/session";
import { EditingSurface } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import type { IncomeHandoff as Destination } from "./navigation";
export default function IncomeHandoff({
  destination,
}: {
  destination: Destination;
}) {
  const { t } = useLocale();
  const { business } = useBusiness();
  return (
    <EditingSurface className="welcome-card">
      <p className="eyebrow">
        {business.name} · {t("incomeLegacyBadge")}
      </p>
      <h1>{t(destination)}</h1>
      <p>{t("incomeNotMigrated")}</p>
      <Button asChild>
        <a href={flutterUrl}>{t("legacy")} ↗</a>
      </Button>
    </EditingSurface>
  );
}
