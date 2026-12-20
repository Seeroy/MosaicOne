import { useNavigate } from "@mosaic/sdk/frontend";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { Card } from "@mosaic/ui/components/ui/card";
import { useMemo } from "react";
import { FocusCard } from "./FocusCard.tsx";
import { GoalsCard } from "./GoalsCard.tsx";
import { strings } from "./strings.ts";

/** The sub-section "Focus": the timer with the goals of the day beside it */
export function FocusScreen() {
  const t = useMemo(() => strings(), []);
  const navigate = useNavigate();
  return (
    <Page>
      <PageHeader title={t["focus.title"]} subtitle={t["focus.subtitle"]} />
      <div className="grid items-start gap-3 md:grid-cols-2">
        <FocusCard t={t} hero />
        <Card className="p-4">
          <GoalsCard
            t={t}
            bare
            title={t["goals.main"]}
            onOpen={(id) => navigate(`/m/tasks/${id}`)}
          />
        </Card>
      </div>
    </Page>
  );
}
