import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  RequestContext,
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
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { DraftErrors } from "../drafts/drafts.errors.ts";
import { buttonsOf, NotificationActionsService } from "./actions.service.ts";
import { idParam } from "../http/params.ts";
import {
  NotificationListSchema,
  SettingsSchema,
  SettingsBodySchema,
  FocusBodySchema,
  MarkedSchema,
  RemovedSchema,
  PressedSchema,
} from "./notifications.schemas.ts";

const DEFAULTS = { quietEnabled: false, quietFrom: "22:00", quietTo: "08:00", focusUntil: null };

const buttonIndex = z.coerce.number().int().min(0).max(3);

@TokenSection("notifications")
@Controller("notifications")
export class NotificationsController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly actions: NotificationActionsService,
  ) {}

  @Get()
  @Endpoint({
    operationId: "listNotifications",
    summary: "The newest notifications and how many are unread",
    response: NotificationListSchema,
  })
  async list(
    @Query("limit", { schema: z.coerce.number().int().min(1).max(100).default(30) }) limit: number,
  ): Promise<z.output<typeof NotificationListSchema>> {
    const [rows, unread] = await Promise.all([
      this.prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: limit }),
      this.prisma.notification.count({ where: { readAt: null } }),
    ]);
    return {
      notifications: rows.map((row) => {
        const link = this.modules.linkOf(row.ref);
        const buttons = buttonsOf(row);
        return {
          id: row.id,
          source: row.source,
          title: row.title,
          body: row.body,
          read: row.readAt !== null,
          createdAt: row.createdAt,
          ...(link !== null && { link }),
          ...(buttons.length > 0 && { actions: buttons }),
        };
      }),
      unread,
    };
  }

  @Get("settings")
  @Endpoint({
    operationId: "getNotificationSettings",
    summary: "Quiet hours and focus mode for Telegram messages",
    response: SettingsSchema,
  })
  async settings(): Promise<z.output<typeof SettingsSchema>> {
    const row = await this.prisma.notificationSetting.findFirst();
    return row
      ? {
          quietEnabled: row.quietEnabled,
          quietFrom: row.quietFrom,
          quietTo: row.quietTo,
          focusUntil:
            row.focusUntil && row.focusUntil.getTime() > Date.now() ? row.focusUntil : null,
        }
      : DEFAULTS;
  }

  @Audit({
    action: "notifications.quiet-hours",
    category: "notifications",
    resourceType: "settings",
  })
  @Put("settings")
  @Endpoint({
    operationId: "setNotificationSettings",
    summary: "Set the daily quiet window; critical messages still go through",
    response: SettingsSchema,
  })
  async setSettings(
    @Body({ schema: SettingsBodySchema }) body: z.output<typeof SettingsBodySchema>,
  ): Promise<z.output<typeof SettingsSchema>> {
    const userId = RequestContext.userId();
    const row = await this.prisma.notificationSetting.upsert({
      where: { userId },
      create: { userId, ...body },
      update: body,
    });
    return { ...body, focusUntil: row.focusUntil };
  }

  @Audit({ skip: true })
  @Post("focus")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "setNotificationFocus",
    summary: "Hold Telegram messages back for a while, or end that early",
    response: SettingsSchema,
    status: HttpStatus.OK,
  })
  async focus(
    @Body({ schema: FocusBodySchema }) body: z.output<typeof FocusBodySchema>,
  ): Promise<z.output<typeof SettingsSchema>> {
    const userId = RequestContext.userId();
    const focusUntil = body.minutes === null ? null : new Date(Date.now() + body.minutes * 60_000);
    const row = await this.prisma.notificationSetting.upsert({
      where: { userId },
      create: { userId, focusUntil },
      update: { focusUntil },
    });
    return {
      quietEnabled: row.quietEnabled,
      quietFrom: row.quietFrom,
      quietTo: row.quietTo,
      focusUntil: row.focusUntil,
    };
  }

  // before ":id/read" so that "read-all" is not taken for an id
  @Post("read-all")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "markAllNotificationsRead",
    summary: "Mark every notification read",
    response: MarkedSchema,
  })
  async readAll(): Promise<z.output<typeof MarkedSchema>> {
    const result = await this.prisma.notification.updateMany({
      where: { readAt: null },
      data: { readAt: new Date() },
    });
    return { marked: result.count };
  }

  @Post(":id/read")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "markNotificationRead",
    summary: "Mark one notification read",
    response: MarkedSchema,
  })
  async read(
    @Param("id", { schema: idParam }) notificationId: string,
  ): Promise<z.output<typeof MarkedSchema>> {
    const result = await this.prisma.notification.updateMany({
      where: { id: notificationId },
      data: { readAt: new Date() },
    });
    // the scope makes someone else's id look like no id at all
    if (result.count === 0) {
      const exists = await this.prisma.notification.findUnique({ where: { id: notificationId } });
      if (!exists) throw new AppError(CommonErrors.NOT_FOUND);
    }
    return { marked: result.count };
  }

  @Audit({
    action: "notifications.remove",
    category: "notifications",
    resourceType: "notification",
  })
  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "removeNotification",
    summary: "Take a notification out of the list; one not yet sent to Telegram is not sent",
    response: RemovedSchema,
    status: HttpStatus.OK,
  })
  async remove(
    @Param("id", { schema: idParam }) notificationId: string,
  ): Promise<z.output<typeof RemovedSchema>> {
    const result = await this.prisma.notification.deleteMany({ where: { id: notificationId } });
    if (result.count === 0) throw new AppError(CommonErrors.NOT_FOUND);
    return { removed: result.count };
  }

  // it writes to a module, so a token needs the rights of modules for it; the service audits the press
  @TokenSection("modules")
  @Audit({ skip: true })
  @Post(":id/actions/:index")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "runNotificationAction",
    summary:
      "Press a button of a notification that runs a tool, under the write policy of the agent",
    response: PressedSchema,
    status: HttpStatus.OK,
    errors: [CommonErrors.NOT_FOUND, DraftErrors.MODULE_INACTIVE, DraftErrors.MODULE_ACTION_FAILED],
  })
  async press(
    @Param("id", { schema: idParam }) notificationId: string,
    @Param("index", { schema: buttonIndex }) index: number,
  ): Promise<z.output<typeof PressedSchema>> {
    const pressed = await this.actions.press(notificationId, index);
    switch (pressed.outcome) {
      case "confirm":
        return pressed;
      case "rewritten":
        return { outcome: "done", draft: null };
      case "done":
        // a write that runs at once always leaves a record, so none means the tool only read
        return { outcome: pressed.draft ? "done" : "unchanged", draft: pressed.draft };
      default:
        return pressed satisfies never;
    }
  }
}
