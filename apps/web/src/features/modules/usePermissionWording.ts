"use client";

import { type DescribedPermission, type PermissionWording, permissionWording } from "@mosaic/i18n";
import { useMessages } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";

/** The plain words of a permission, shared with the bot so both say the same */
export function usePermissionWording(): (permission: DescribedPermission) => PermissionWording {
  const messages = useMessages();
  const locale = useLanguage();
  const texts = messages.modules.permissions;
  return (permission) =>
    // an unknown kind still shows its id rather than vanishing from the list
    permissionWording(texts, locale, permission) ?? {
      title: permission.id,
      detail: "",
      scope: [...permission.items],
    };
}
