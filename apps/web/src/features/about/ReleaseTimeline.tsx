"use client";

import type { AboutHub } from "@mosaic/api-client";
import { PageSection } from "@mosaic/ui/components/page-section";
import { Card } from "@mosaic/ui/components/ui/card";
import { useTranslations } from "next-intl";
import { ReleaseEntry } from "./ReleaseEntry";

/** Published versions of the hub, newest first */
export function ReleaseTimeline({ about }: { about: AboutHub }) {
  const t = useTranslations("about.changelog");
  const { state } = about.update;
  const newest = about.update.latest?.version ?? about.version;
  return (
    <PageSection title={t("title")} hint={t("hint")}>
      <Card className="p-5">
        {about.releases.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {t(state === "unknown" ? "failed" : state === "off" ? "off" : "empty")}
          </p>
        ) : (
          <ol>
            {about.releases.map((release, at) => (
              <ReleaseEntry
                key={release.version}
                release={release}
                newest={release.version === newest}
                installed={release.version === about.version}
                last={at === about.releases.length - 1}
              />
            ))}
          </ol>
        )}
      </Card>
    </PageSection>
  );
}
