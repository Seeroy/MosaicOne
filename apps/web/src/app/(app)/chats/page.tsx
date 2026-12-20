import { ChatList } from "@/features/chats/ChatList";

/** Small screens have no chat column beside the conversation */
export default function ChatsPage() {
  return (
    <div className="mx-auto flex h-full w-full max-w-[520px] flex-col px-3 py-3 sm:px-5 sm:py-5">
      <ChatList />
    </div>
  );
}
