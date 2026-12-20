-- CreateTable
CREATE TABLE "widget_instance" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "tool_call_id" UUID NOT NULL,
    "chat_id" BIGINT NOT NULL,
    "message_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "widget_instance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "widget_instance_user_id_tool_call_id_idx" ON "widget_instance"("user_id", "tool_call_id");

-- CreateIndex
CREATE UNIQUE INDEX "widget_instance_chat_id_message_id_key" ON "widget_instance"("chat_id", "message_id");

-- AddForeignKey
ALTER TABLE "widget_instance" ADD CONSTRAINT "widget_instance_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "widget_instance" ADD CONSTRAINT "widget_instance_tool_call_id_fkey" FOREIGN KEY ("tool_call_id") REFERENCES "tool_call"("id") ON DELETE CASCADE ON UPDATE CASCADE;
