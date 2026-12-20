"use client";

import { getAccountOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";

/** undefined until the account is known; the api refuses on its own, this only decides what to draw */
export function useIsAdministrator(): boolean | undefined {
  const account = useQuery({ ...getAccountOptions(), staleTime: 60_000 });
  return account.data ? account.data.role === "administrator" : undefined;
}
