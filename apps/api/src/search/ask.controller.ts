import { AgentErrors } from "@mosaic/agent";
import { Audit, Endpoint } from "@mosaic/core";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import {
  AskAcceptedSchema,
  AskBodySchema,
  AskStateSchema,
  AskStatusSchema,
  SectionListSchema,
  SectionsBodySchema,
} from "./ask.schemas.ts";
import { AskService } from "./ask.service.ts";
import { idParam } from "../http/params.ts";

/** only the owner's session may spend money here (ADR-0050) */
@SessionOnly()
@Controller("search")
export class AskController {
  constructor(private readonly questions: AskService) {}

  @Get("ask")
  @Endpoint({
    operationId: "getSearchAskStatus",
    summary: "Whether a question to the search would be answered, and why not",
    response: AskStatusSchema,
  })
  status(): Promise<z.output<typeof AskStatusSchema>> {
    return this.questions.status();
  }

  @Audit({ action: "search.ask", category: "ai", resourceType: "search_ask" })
  @Post("ask")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "askSearch",
    summary: "Ask the search a question; a model that can only read answers it in the worker",
    status: HttpStatus.ACCEPTED,
    response: AskAcceptedSchema,
    errors: [AgentErrors.AI_BUDGET_CONFIRM_REQUIRED],
  })
  ask(
    @Body({ schema: AskBodySchema }) body: z.output<typeof AskBodySchema>,
  ): Promise<z.output<typeof AskAcceptedSchema>> {
    return this.questions.ask(body.question, body.overLimit === true);
  }

  @Get("ask/:id")
  @Endpoint({
    operationId: "getSearchAnswer",
    summary: "The answer to a question, kept for a quarter of an hour",
    response: AskStateSchema,
  })
  read(
    @Param("id", { schema: idParam }) questionId: string,
  ): Promise<z.output<typeof AskStateSchema>> {
    return this.questions.read(questionId);
  }

  @Audit({ action: "search.ask.cancel", category: "ai", resourceType: "search_ask" })
  @Delete("ask/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "cancelSearchQuestion",
    summary: "Take back a question that is not answered yet",
    status: HttpStatus.NO_CONTENT,
  })
  cancel(@Param("id", { schema: idParam }) questionId: string): Promise<void> {
    return this.questions.cancel(questionId);
  }

  @Get("sections")
  @Endpoint({
    operationId: "listSearchSections",
    summary: "The sections a question looks through and which are kept from the model",
    response: SectionListSchema,
  })
  sections(): Promise<z.output<typeof SectionListSchema>> {
    return this.questions.sections();
  }

  @Audit({ action: "search.sections.update", category: "settings", resourceType: "search_ask" })
  @Put("sections")
  @Endpoint({
    operationId: "setSearchSections",
    summary: "Keep sections of the hub from the model of a question",
    response: SectionListSchema,
  })
  keep(
    @Body({ schema: SectionsBodySchema }) body: z.output<typeof SectionsBodySchema>,
  ): Promise<z.output<typeof SectionListSchema>> {
    return this.questions.keep(body.hidden);
  }
}
