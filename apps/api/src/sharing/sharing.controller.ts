import {
  Audit,
  CommonErrors,
  Endpoint,
  LimitErrors,
  RequestContext,
  ShareErrors,
} from "@mosaic/core";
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
  Query,
} from "@nestjs/common";
import type { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import {
  AssistantBodySchema,
  GivenQuerySchema,
  InBriefBodySchema,
  GivenSharesSchema,
  LevelBodySchema,
  MutedSendersSchema,
  NotifyOwnerBodySchema,
  OfferBodySchema,
  OfferedShareSchema,
  PeopleSchema,
  ReceivedSharesSchema,
} from "./sharing.schemas.ts";
import { SharingService } from "./sharing.service.ts";

/** every step writes the audit logs of both sides itself, so the generic interceptor has nothing to add */
const own = Audit({ skip: true });

/** API tokens never come here, since they open no shared data (ADR-0079) */
@SessionOnly()
@Controller("sharing")
export class SharingController {
  constructor(private readonly sharing: SharingService) {}

  @Get("people")
  @Endpoint({
    operationId: "listSharePeople",
    summary: "The accounts of the hub by name, whom something can be offered to",
    response: PeopleSchema,
  })
  async people(): Promise<z.output<typeof PeopleSchema>> {
    return { items: await this.sharing.people(RequestContext.userId()) };
  }

  @Get("given")
  @Endpoint({
    operationId: "listSharesGiven",
    summary: "What the account has offered or opened to others",
    response: GivenSharesSchema,
  })
  async given(
    @Query({ schema: GivenQuerySchema }) query: z.output<typeof GivenQuerySchema>,
  ): Promise<z.output<typeof GivenSharesSchema>> {
    return { items: await this.sharing.given(RequestContext.userId(), query) };
  }

  @Get("received")
  @Endpoint({
    operationId: "listSharesReceived",
    summary: "What others offered or opened to the account",
    response: ReceivedSharesSchema,
  })
  async received(): Promise<z.output<typeof ReceivedSharesSchema>> {
    return { items: await this.sharing.received(RequestContext.userId()) };
  }

  @Get("muted")
  @Endpoint({
    operationId: "listMutedShareSenders",
    summary: "The people whose offers of sharing the account does not receive",
    response: MutedSendersSchema,
  })
  async muted(): Promise<z.output<typeof MutedSendersSchema>> {
    return { items: await this.sharing.muted(RequestContext.userId()) };
  }

  @Put("muted/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: "share.mute", category: "sharing", resourceType: "account" })
  @Endpoint({
    operationId: "muteShareSender",
    summary: "Stop receiving offers from a person; offers that wait from them are taken away",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async mute(@Param("id", { schema: idParam }) id: string): Promise<void> {
    await this.sharing.mute(RequestContext.userId(), id);
  }

  @Delete("muted/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: "share.unmute", category: "sharing", resourceType: "account" })
  @Endpoint({
    operationId: "unmuteShareSender",
    summary: "Receive offers from a person again",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async unmute(@Param("id", { schema: idParam }) id: string): Promise<void> {
    await this.sharing.unmute(RequestContext.userId(), id);
  }

  @Post("offers")
  @own
  @Endpoint({
    operationId: "offerShare",
    summary:
      "Offer a thing of the account to another one for reading; it shows nothing until accepted",
    response: OfferedShareSchema,
    status: HttpStatus.CREATED,
    errors: [
      CommonErrors.NOT_FOUND,
      ShareErrors.SHARE_ALREADY_GIVEN,
      ShareErrors.SHARE_WITH_SELF,
      LimitErrors.SHARES_LIMIT_REACHED,
      LimitErrors.SHARE_OFFERS_PENDING_LIMIT,
      LimitErrors.SHARE_OFFER_RATE_LIMITED,
    ],
  })
  async offer(
    @Body({ schema: OfferBodySchema }) body: z.output<typeof OfferBodySchema>,
  ): Promise<z.output<typeof OfferedShareSchema>> {
    return { id: await this.sharing.offer(RequestContext.userId(), body) };
  }

  @Post(":id/accept")
  @HttpCode(HttpStatus.NO_CONTENT)
  @own
  @Endpoint({
    operationId: "acceptShare",
    summary: "Accept an offer, so that what it names shows in the account",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND, ShareErrors.SHARE_UNAVAILABLE],
  })
  async accept(@Param("id", { schema: idParam }) id: string): Promise<void> {
    await this.sharing.accept(RequestContext.userId(), id);
  }

  @Post(":id/decline")
  @HttpCode(HttpStatus.NO_CONTENT)
  @own
  @Endpoint({
    operationId: "declineShare",
    summary: "Turn an offer down",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async decline(@Param("id", { schema: idParam }) id: string): Promise<void> {
    await this.sharing.decline(RequestContext.userId(), id);
  }

  @Post(":id/leave")
  @HttpCode(HttpStatus.NO_CONTENT)
  @own
  @Endpoint({
    operationId: "leaveShare",
    summary: "Give up access that was given to the account",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async leave(@Param("id", { schema: idParam }) id: string): Promise<void> {
    await this.sharing.leave(RequestContext.userId(), id);
  }

  @Put(":id/assistant")
  @HttpCode(HttpStatus.NO_CONTENT)
  @own
  @Endpoint({
    operationId: "setShareAssistant",
    summary: "Let the assistant of the recipient read what was shared, or not",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async assistant(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: AssistantBodySchema }) body: z.output<typeof AssistantBodySchema>,
  ): Promise<void> {
    await this.sharing.assistant(RequestContext.userId(), id, body.assistant);
  }

  @Audit({ action: "share.in_brief", category: "sharing", resourceType: "share" })
  @Put(":id/in-brief")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "setShareInBrief",
    summary: "Count what was shared in the calendar and the free time of the recipient, or not",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async inBrief(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: InBriefBodySchema }) body: z.output<typeof InBriefBodySchema>,
  ): Promise<void> {
    await this.sharing.inBrief(RequestContext.userId(), id, body.inBrief);
  }

  @Put(":id/level")
  @HttpCode(HttpStatus.NO_CONTENT)
  @own
  @Endpoint({
    operationId: "setShareLevel",
    summary: "Let the recipient only read what was shared, or also change what lies inside",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async level(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: LevelBodySchema }) body: z.output<typeof LevelBodySchema>,
  ): Promise<void> {
    await this.sharing.level(RequestContext.userId(), id, body.level);
  }

  @Put(":id/notify")
  @HttpCode(HttpStatus.NO_CONTENT)
  @own
  @Endpoint({
    operationId: "setShareNotifyOwner",
    summary: "Hear of the changes an editor makes inside what was shared, or not",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async notifyOwner(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: NotifyOwnerBodySchema }) body: z.output<typeof NotifyOwnerBodySchema>,
  ): Promise<void> {
    await this.sharing.notifyOwner(RequestContext.userId(), id, body.notifyOwner);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @own
  @Endpoint({
    operationId: "revokeShare",
    summary: "Take access back or withdraw an offer",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async revoke(@Param("id", { schema: idParam }) id: string): Promise<void> {
    await this.sharing.revoke(RequestContext.userId(), id);
  }
}
