import { AppError, Audit, CommonErrors, Endpoint, RequestContext } from "@mosaic/core";
import { Body, Controller, Get, Header, Param, Put, StreamableFile } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import { avatarUrl } from "./avatar-image.ts";
import { ProfileService, type ProfileView } from "./profile.service.ts";
import { MAX_NAME } from "./telegram-profile.ts";

const ProfileSchema = z
  .object({
    /** what the hub calls the person: their own name, or as Telegram names them */
    name: z.string().nullable(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    /** the Telegram handle without the at sign */
    username: z.string().nullable(),
    /** the person typed the name, so Telegram does not change it */
    nameEdited: z.boolean(),
    /** the hub takes the name, handle and picture from Telegram */
    fromTelegram: z.boolean(),
    /** when Telegram was last asked */
    syncedAt: z.date().nullable(),
    /** the address of the picture; null: initials are shown */
    avatar: z.string().nullable(),
  })
  .meta({ id: "AccountProfile" });

const ProfileBodySchema = z
  .object({
    fromTelegram: z.boolean(),
    /** the person's own name; null returns to the name from Telegram */
    name: z.string().trim().min(1).max(MAX_NAME).nullable(),
  })
  .meta({ id: "SetAccountProfileBody" });

const profileResponse = (userId: string, view: ProfileView): z.output<typeof ProfileSchema> => ({
  name: view.name,
  firstName: view.firstName,
  lastName: view.lastName,
  username: view.username,
  nameEdited: view.nameEdited,
  fromTelegram: view.fromTelegram,
  syncedAt: view.syncedAt,
  avatar: avatarUrl(userId, view.avatarHash),
});

/** The name, handle and picture of the account, and where they come from */
@SessionOnly()
@Controller()
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get("account/profile")
  @Endpoint({
    operationId: "getAccountProfile",
    summary: "The name, handle and picture of the account and whether Telegram supplies them",
    response: ProfileSchema,
  })
  async read(): Promise<z.output<typeof ProfileSchema>> {
    const userId = RequestContext.userId();
    return profileResponse(userId, await this.profiles.view(userId));
  }

  @Put("account/profile")
  @Audit({ action: "account.profile", category: "settings", resourceType: "account" })
  @Endpoint({
    operationId: "setAccountProfile",
    summary: "Choose the name and whether Telegram supplies the profile",
    response: ProfileSchema,
  })
  async save(
    @Body({ schema: ProfileBodySchema }) body: z.output<typeof ProfileBodySchema>,
  ): Promise<z.output<typeof ProfileSchema>> {
    const userId = RequestContext.userId();
    const before = await this.profiles.view(userId);
    const after = await this.profiles.change(userId, body);
    RequestContext.auditNote({
      changes: [
        { field: "fromTelegram", from: before.fromTelegram, to: after.fromTelegram },
        { field: "ownName", from: before.nameEdited, to: after.nameEdited },
      ],
    });
    return profileResponse(userId, after);
  }

  @Get("avatars/:userId")
  @Header("Cache-Control", "private, max-age=31536000, immutable")
  @Endpoint({
    operationId: "getAvatar",
    summary:
      "The small picture of an account, for its owner, an administrator and people who share with it",
    binary: { contentType: "image/jpeg" },
    errors: [CommonErrors.NOT_FOUND],
  })
  async avatar(@Param("userId", { schema: idParam }) userId: string): Promise<StreamableFile> {
    const found = await this.profiles.avatarFor(RequestContext.userId(), userId);
    // the same answer for no picture, no right to see it and no such account
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    return new StreamableFile(found.bytes, { type: found.mime });
  }
}
