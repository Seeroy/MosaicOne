import { ServersScreen } from "@/features/extensions/ServersScreen";
import { OwnServersScreen } from "@/features/own-mcp/OwnServersScreen";
import { getServerAccount } from "@/shared/api/server-session";

export default async function ExtensionsPage({
  searchParams,
}: {
  searchParams: Promise<{ signin?: string }>;
}) {
  const { signin } = await searchParams;
  const outcome = signin === "done" || signin === "failed" ? signin : null;
  // the extensions of the installation are the administrator's; others have servers of their own
  const account = await getServerAccount();
  return account?.role === "administrator" ? (
    <ServersScreen signIn={outcome} />
  ) : (
    <OwnServersScreen signIn={outcome} />
  );
}
