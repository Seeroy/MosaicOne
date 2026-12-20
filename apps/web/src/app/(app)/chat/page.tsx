import { getMainConversation } from "@mosaic/api-client/sdk";
import { ChatScreen } from "@/features/chat/ChatScreen";
import { serverCookieHeader } from "@/shared/api/server-session";

export const dynamic = "force-dynamic";

export default async function MainChatPage() {
  const { data } = await getMainConversation({ headers: await serverCookieHeader() });
  // the layout proved the session, so no conversation means the api is down
  if (!data) throw new Error("The main conversation could not be loaded");
  return <ChatScreen conversationId={data.id} />;
}
