import { z } from "zod";
import { notFound } from "next/navigation";
import { ChatScreen } from "@/features/chat/ChatScreen";

export const dynamic = "force-dynamic";

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // a malformed id is not a chat; an unknown one gets the error state of the screen itself
  if (!z.uuid().safeParse(id).success) notFound();
  return <ChatScreen conversationId={id} />;
}
