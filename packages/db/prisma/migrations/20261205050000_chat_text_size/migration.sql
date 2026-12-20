-- the size of the text of chats, chosen by the owner
ALTER TABLE "user"
  ADD COLUMN "chat_text_size" TEXT NOT NULL DEFAULT 'medium';
