import { client, getAccount, getCurrentSession } from "@mosaic/api-client/sdk";
import type { Account } from "@mosaic/api-client";
import { cookies } from "next/headers";

const apiOrigin = (): string => process.env["API_ORIGIN"] ?? "http://localhost:4000";

/** Forwards the browser cookie, null if signed out */
export async function getServerSession(): Promise<{ userId: string; sessionId: string } | null> {
  client.setConfig({ baseUrl: apiOrigin() });
  const cookie = (await cookies()).toString();
  const { data } = await getCurrentSession({ headers: { cookie } });
  return data ?? null;
}

export async function getServerAccount(): Promise<Account | null> {
  const headers = await serverCookieHeader();
  const { data } = await getAccount({ headers });
  return data ?? null;
}

export async function serverCookieHeader(): Promise<Record<string, string>> {
  client.setConfig({ baseUrl: apiOrigin() });
  return { cookie: (await cookies()).toString() };
}
