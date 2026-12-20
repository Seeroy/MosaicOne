import { MiniAppHome } from "@/features/miniapp/MiniAppHome";
import { appPathOf } from "@/shared/telegram/paths.ts";

export default async function MiniAppPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return <MiniAppHome next={appPathOf((await searchParams).next)} />;
}
