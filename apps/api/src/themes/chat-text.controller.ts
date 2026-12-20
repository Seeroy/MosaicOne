import { Audit, type Database, Endpoint, InjectPrisma, RequestContext } from "@mosaic/core";
import { Body, Controller, Get, Put } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";

const Size = z.enum(["small", "medium", "large", "xlarge", "xxlarge"]);

const ChatText = z.object({ size: Size }).meta({ id: "ChatText" });

/** one setting for all devices of the owner */
@Controller("appearance/chat-text")
export class ChatTextController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  @TokenSection("settings")
  @Get()
  @Endpoint({
    operationId: "getChatText",
    summary: "The size of the text of chats",
    response: ChatText,
  })
  async read(): Promise<z.output<typeof ChatText>> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
      select: { chatTextSize: true },
    });
    return { size: Size.catch("medium").parse(user.chatTextSize) };
  }

  @Audit({ action: "appearance.chat-text", category: "settings", resourceType: "appearance" })
  @TokenSection("settings")
  @Put()
  @Endpoint({
    operationId: "setChatText",
    summary: "Change the size of the text of chats",
    response: ChatText,
  })
  async save(
    @Body({ schema: ChatText }) body: z.output<typeof ChatText>,
  ): Promise<z.output<typeof ChatText>> {
    await this.prisma.user.update({
      where: { id: RequestContext.userId() },
      data: { chatTextSize: body.size },
    });
    RequestContext.auditNote({ details: { size: body.size } });
    return body;
  }
}
