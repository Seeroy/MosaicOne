"use client";

import type { ModulePackageReview } from "@mosaic/api-client";
import { useTranslations } from "next-intl";
import { PermissionRow } from "../PermissionRow";
import { usePermissionWording } from "../usePermissionWording.ts";

/** Every right a file asks for, always unfolded: nothing is agreed to unseen; the ones new in an update marked */
export function EntryPermissions({ review }: { review: ModulePackageReview }) {
  const t = useTranslations("modules.permissions");
  const install = useTranslations("modules.install");
  const wording = usePermissionWording();
  const update = review.installedVersion !== null;
  const added = update ? review.permissions.filter((permission) => permission.added).length : 0;
  return (
    <div className="flex flex-col gap-2 text-sm">
      {review.permissions.length === 0 ? (
        <p className="text-muted-foreground">{t("none")}</p>
      ) : (
        <>
          <h4 className="font-medium">
            {added > 0
              ? install("rightsWithNew", { count: review.permissions.length, added })
              : install("rights", { count: review.permissions.length })}
          </h4>
          <ul className="flex flex-col gap-2.5">
            {review.permissions.map((permission) => (
              <PermissionRow
                key={permission.id}
                permission={permission}
                added={update && permission.added}
              />
            ))}
          </ul>
        </>
      )}
      {review.removed.length > 0 && (
        <p className="text-muted-foreground">
          {install("removed", {
            rights: review.removed.map((item) => wording(item).title).join(", "),
          })}
        </p>
      )}
      {review.ownScreens && <p className="text-muted-foreground">{install("ownScreens")}</p>}
    </div>
  );
}
