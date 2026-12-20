import { client, listModuleRegistry } from "@mosaic/api-client";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { preloadModule } from "react-dom";
import { serverCookieHeader } from "../api/server-session";
import { ModuleScreen } from "./ModuleScreen";

/** The screen lives in the layout, so going between list and `/m/<slug>/<id>` keeps it mounted */
export async function ModuleScreenLayout({
  params,
}: {
  params: Promise<{ slug: string }>;
  children: ReactNode;
}) {
  const { slug } = await params;
  client.setConfig({ baseUrl: process.env["API_ORIGIN"] ?? "http://localhost:4000" });
  const { data } = await listModuleRegistry({ headers: await serverCookieHeader() });
  const entry = data?.modules.find((module) => module.slug === slug);
  if (!entry) notFound();
  // start loading the bundle together with the page
  if (entry.bundleUrl !== undefined) preloadModule(entry.bundleUrl, { as: "script" });
  return <ModuleScreen slug={slug} screens={entry.screens} bundleUrl={entry.bundleUrl} />;
}
