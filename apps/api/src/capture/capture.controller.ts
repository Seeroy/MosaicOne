import { Audit, Endpoint } from "@mosaic/core";
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { ownerChannel } from "../auth/owner-channel.ts";
import { TokenSection } from "../auth/token-scope.ts";
import { CaptureService } from "./capture.service.ts";

const ItemSchema = z.enum(["note", "task", "reminder"]).meta({ id: "CaptureItem" });

const CaptureOptionsSchema = z
  .object({ items: z.array(ItemSchema).describe("The kinds whose module is installed and on") })
  .meta({ id: "CaptureOptions" });

const CaptureBodySchema = z
  .object({
    item: ItemSchema,
    text: z.string().trim().min(1).max(20_000),
    /** `YYYY-MM-DDTHH:mm` on the owner's wall clock, from the form; without it the date is read from the text */
    at: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
      .optional(),
    channel: z.enum(["web", "miniapp"]).default("web"),
  })
  .meta({ id: "Capture" });

const CaptureResultSchema = z
  .discriminatedUnion("kind", [
    z.object({
      kind: z.literal("saved"),
      item: ItemSchema,
      toolCallId: z.uuid(),
      title: z.string(),
      when: z.string().nullable().describe("A day or a moment on the owner's wall clock"),
    }),
    z.object({
      kind: z.literal("needs_date"),
      title: z.string(),
    }),
  ])
  .meta({ id: "CaptureResult" });

/** works without a model (docs/spec.md 6.12) */
@TokenSection("chats")
@Controller("capture")
export class CaptureController {
  constructor(private readonly capture: CaptureService) {}

  @Get()
  @Endpoint({
    operationId: "getCaptureOptions",
    summary: "What can be saved without a model",
    response: CaptureOptionsSchema,
  })
  options(): z.output<typeof CaptureOptionsSchema> {
    return { items: this.capture.available() };
  }

  @Audit({ action: "capture.save", category: "tool", resourceType: "capture" })
  @Post()
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "saveCapture",
    summary: "Save a text as a note, a task or a reminder; a reminder without a date asks for one",
    response: CaptureResultSchema,
  })
  save(
    @Body({ schema: CaptureBodySchema }) body: z.output<typeof CaptureBodySchema>,
  ): Promise<z.output<typeof CaptureResultSchema>> {
    return this.capture.create({ ...body, channel: ownerChannel(body.channel) });
  }
}
