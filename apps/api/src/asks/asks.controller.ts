import { AskSettingsService } from "./ask-settings.service.ts";
import { AgentErrors } from "@mosaic/agent";
import { AskErrors } from "@mosaic/agent/asks";
import { AiErrors } from "@mosaic/ai";
import { Audit, CommonErrors, Endpoint } from "@mosaic/core";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { DraftErrors } from "../drafts/drafts.errors.ts";
import {
  AskAnswerSchema,
  AskConfirmSchema,
  AskDecisionSchema,
  AskListSchema,
  AskRecordSchema,
  AskResultSchema,
  AskSettingsBodySchema,
  AskSettingsSchema,
  AskValueSchema,
  AskViewSchema,
  type AskView,
} from "./asks.schemas.ts";
import { type AskOutcome, AsksService } from "./asks.service.ts";
import { idParam } from "../http/params.ts";

const WRITE_ERRORS = [
  CommonErrors.NOT_FOUND,
  AskErrors.ASK_NOT_WAITING,
  AskErrors.ASK_ANSWER_INVALID,
  AskErrors.ASK_INTAKE_UNAVAILABLE,
  DraftErrors.MODULE_INACTIVE,
  DraftErrors.MODULE_ACTION_FAILED,
];

const result = ({ ask, draft }: AskOutcome): z.output<typeof AskResultSchema> => ({
  ask,
  draftId: draft?.id ?? null,
});

// answers write to modules, so a token needs module rights; the drafts service does the audit
@TokenSection("modules")
@Controller("asks")
export class AsksController {
  constructor(
    private readonly asks: AsksService,
    private readonly askSettings: AskSettingsService,
  ) {}

  @TokenSection("notifications")
  @Get()
  @Endpoint({
    operationId: "listAsks",
    summary: "The questions of the agent that still wait for the owner",
    response: AskListSchema,
  })
  async list(): Promise<z.output<typeof AskListSchema>> {
    return { asks: await this.asks.list() };
  }

  @TokenSection("settings")
  @Get("settings")
  @Endpoint({
    operationId: "getAskSettings",
    summary: "What the agent may ask by itself and how often",
    response: AskSettingsSchema,
  })
  settings(): Promise<z.output<typeof AskSettingsSchema>> {
    return this.askSettings.settings();
  }

  @TokenSection("settings")
  @Audit({ action: "asks.settings", category: "settings", resourceType: "settings" })
  @Put("settings")
  @Endpoint({
    operationId: "setAskSettings",
    summary: "Change the switches, the daily cap and the evening talk",
    response: AskSettingsSchema,
  })
  save(
    @Body({ schema: AskSettingsBodySchema }) body: z.output<typeof AskSettingsBodySchema>,
  ): Promise<z.output<typeof AskSettingsSchema>> {
    return this.askSettings.saveSettings(body);
  }

  @TokenSection("notifications")
  @Get(":id")
  @Endpoint({
    operationId: "getAsk",
    summary: "One question, such as while its answer is being sorted",
    response: AskViewSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  get(@Param("id", { schema: idParam }) askId: string): Promise<AskView> {
    return this.asks.get(askId);
  }

  @Audit({ action: "asks.decision", category: "notifications", resourceType: "ask" })
  @Post(":id/decision")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "decideAsk",
    summary: "Yes, no or never offer this again",
    response: AskResultSchema,
    status: HttpStatus.OK,
    errors: WRITE_ERRORS,
  })
  async decide(
    @Param("id", { schema: idParam }) askId: string,
    @Body({ schema: AskDecisionSchema }) body: z.output<typeof AskDecisionSchema>,
  ): Promise<z.output<typeof AskResultSchema>> {
    return result(await this.asks.decide(askId, body.decision));
  }

  @Audit({ action: "asks.value", category: "notifications", resourceType: "ask" })
  @Post(":id/value")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "answerAskValue",
    summary: "Answer a question about a missing field; the record gets it",
    response: AskResultSchema,
    status: HttpStatus.OK,
    errors: WRITE_ERRORS,
  })
  async value(
    @Param("id", { schema: idParam }) askId: string,
    @Body({ schema: AskValueSchema }) body: z.output<typeof AskValueSchema>,
  ): Promise<z.output<typeof AskResultSchema>> {
    return result(await this.asks.value(askId, body.value));
  }

  @Audit({ action: "asks.record", category: "notifications", resourceType: "ask" })
  @Post(":id/record")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "recordAskForm",
    summary: "Record what a form of the question holds; no model is involved",
    response: AskResultSchema,
    status: HttpStatus.OK,
    errors: WRITE_ERRORS,
  })
  async record(
    @Param("id", { schema: idParam }) askId: string,
    @Body({ schema: AskRecordSchema }) body: z.output<typeof AskRecordSchema>,
  ): Promise<z.output<typeof AskResultSchema>> {
    return result(await this.asks.record(askId, body.intake, body.values));
  }

  @Audit({ action: "asks.answer", category: "notifications", resourceType: "ask" })
  @Post(":id/answer")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "answerAsk",
    summary: "Answer in words; a model sorts the answer into a card in the background",
    response: AskViewSchema,
    status: HttpStatus.ACCEPTED,
    errors: [
      ...WRITE_ERRORS,
      AiErrors.AI_DISABLED,
      AiErrors.AI_NOT_CONFIGURED,
      AgentErrors.AI_BUDGET_SPENT,
    ],
  })
  answer(
    @Param("id", { schema: idParam }) askId: string,
    @Body({ schema: AskAnswerSchema }) body: z.output<typeof AskAnswerSchema>,
  ): Promise<AskView> {
    return this.asks.answer(askId, body.text, "web");
  }

  @Audit({ action: "asks.confirm", category: "notifications", resourceType: "ask" })
  @Post(":id/confirm")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "confirmAskCard",
    summary: "Write the items of the card as edited; the ones left out are dropped",
    response: AskResultSchema,
    status: HttpStatus.OK,
    errors: WRITE_ERRORS,
  })
  async confirm(
    @Param("id", { schema: idParam }) askId: string,
    @Body({ schema: AskConfirmSchema }) body: z.output<typeof AskConfirmSchema>,
  ): Promise<z.output<typeof AskResultSchema>> {
    return result(await this.asks.confirm(askId, body.items));
  }
}
