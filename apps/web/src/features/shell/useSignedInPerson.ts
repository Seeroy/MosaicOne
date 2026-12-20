"use client";

import { getAccountOptions, getAccountProfileOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

/** Who is signed in, in the words the sidebar and the phone menu show: a name and the line under it */
export function useSignedInPerson(): {
  name: string;
  line: string;
  avatar: string | null | undefined;
} {
  const t = useTranslations("nav");
  const roles = useTranslations("account.role");
  const account = useQuery(getAccountOptions());
  const profile = useQuery(getAccountProfileOptions());
  // the shell hydrates after other parts already fetched these, so the first paint must match the server
  const inBrowser = useInBrowser();
  const person = inBrowser ? profile.data : undefined;
  const role = inBrowser ? account.data?.role : undefined;
  const username = person?.username;
  return {
    name: person?.name ?? username ?? t("account"),
    line: username != null ? `@${username}` : role !== undefined ? roles(role) : "",
    avatar: person?.avatar,
  };
}
