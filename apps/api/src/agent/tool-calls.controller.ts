import { Audit, Endpoint } from "@mosaic/core";
import { AgentErrors } from "@mosaic/agent";
import { Body, Controller, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import { z } from "zod";
import { ownerChannel } from "../auth/owner-channel.ts";
import {
  AnswerBodySchema,
  DecisionBodySchema,
  DecisionResultSchema,
  ToolCallViewSchema,
  ViewActionBodySchema,
  ViewActionResultSchema,
} from "./agent.schemas.ts";
import { ToolCallsService } from "./tool-calls.service.ts";
import { TokenSection } from "../auth/token-scope.ts";
import { toolCallView } from "./tool-call-view.ts";
import { idParam } from "../http/params.ts";

@TokenSection("chats")
@Controller()
export class ToolCallsController {
  constructor(private readonly toolCalls: ToolCallsService) {}

  @Audit({ skip: true })
  @Post("tool-calls/:id/decision")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "decideToolCall",
    summary: "Confirm or decline a write, approve or decline a plan, or skip a question",
    status: HttpStatus.OK,
    response: DecisionResultSchema,
  })
  async decide(
    @Param("id", { schema: idParam }) toolCallId: string,
    @Body({ schema: DecisionBodySchema }) body: z.output<typeof DecisionBodySchema>,
  ): Promise<z.output<typeof DecisionResultSchema>> {
    const { record, continuationRunId } = await this.toolCalls.decide(toolCallId, body.approve);
    return { ...toolCallView(record), continuationRunId };
  }

  @Audit({ skip: true })
  @Post("tool-calls/:id/answer")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "answerQuestion",
    summary:
      "Answer a question of the agent with one of its options, or free text when it allowed that",
    status: HttpStatus.OK,
    response: DecisionResultSchema,
  })
  async answer(
    @Param("id", { schema: idParam }) toolCallId: string,
    @Body({ schema: AnswerBodySchema }) body: z.output<typeof AnswerBodySchema>,
  ): Promise<z.output<typeof DecisionResultSchema>> {
    const { record, continuationRunId } = await this.toolCalls.answer(toolCallId, body);
    return { ...toolCallView(record), continuationRunId };
  }

  @Audit({ skip: true })
  @Post("tool-calls/:id/view-action")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "runViewAction",
    summary: "Press a button of the view a call showed, under the write policy of the agent",
    description:
      "A read and a reversible write run at once, every other write and deletion comes back as a pending card. An action the view does not hold is refused.",
    status: HttpStatus.OK,
    response: ViewActionResultSchema,
    errors: [AgentErrors.VIEW_ACTION_STALE, AgentErrors.VIEW_UNAVAILABLE],
  })
  async viewAction(
    @Param("id", { schema: idParam }) sourceId: string,
    @Body({ schema: ViewActionBodySchema }) body: z.output<typeof ViewActionBodySchema>,
  ): Promise<z.output<typeof ViewActionResultSchema>> {
    const { outcome, record } = await this.toolCalls.viewAction(
      sourceId,
      body.action,
      ownerChannel(),
    );
    return { outcome, toolCall: toolCallView(record) };
  }

  @Audit({ skip: true })
  @Post("tool-calls/:id/undo")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "undoToolCall",
    summary: "Undo a reversible write inside its ten-minute window",
    status: HttpStatus.OK,
    response: ToolCallViewSchema,
  })
  async undo(
    @Param("id", { schema: idParam }) toolCallId: string,
  ): Promise<z.output<typeof ToolCallViewSchema>> {
    const record = await this.toolCalls.undo(toolCallId);
    return toolCallView(record);
  }
}
