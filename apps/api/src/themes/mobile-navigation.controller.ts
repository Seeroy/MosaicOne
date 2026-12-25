import {
  Audit,
  type Database,
  Endpoint,
  InjectPrisma,
  readUserSetting,
  removeUserSetting,
  RequestContext,
  writeUserSetting,
} from "@mosaic/core";
import { Body, Controller, Get, Put } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";

const KEY = "appearance.mobile-navigation";
const TabId = z.union([
  z.enum([
    "home",
    "chat",
    "chats",
    "today",
    "calendar",
    "notifications",
    "artifacts",
    "memory",
    "settings",
  ]),
  z
    .string()
    .regex(/^(?:module|section):[a-z][a-z0-9-]{0,62}(?:\/[a-zA-Z0-9_-]+)*$/)
    .max(160),
]);
const Tabs = z
  .array(TabId)
  .min(1)
  .max(5)
  .refine((value) => new Set(value).size === value.length, "Each tab appears once")
  .nullable();
const Start = TabId.nullable();
const MobileNavigation = z
  .object({ tabs: Tabs, showLabels: z.boolean(), start: Start })
  .meta({ id: "MobileNavigation" });
const MobileNavigationInput = MobileNavigation.partial({ showLabels: true, start: true }).meta({
  id: "MobileNavigationInput",
});
const DEFAULT_NAVIGATION = { tabs: null, showLabels: true, start: null };
const StoredNavigation = z.union([
  // saved before there was a start section
  MobileNavigation.extend({ start: Start.default(null) }),
  Tabs.transform((tabs) => ({ ...DEFAULT_NAVIGATION, tabs })),
]);

@TokenSection("settings")
@Controller("appearance/mobile-navigation")
export class MobileNavigationController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  @Get()
  @Endpoint({
    operationId: "getMobileNavigation",
    summary: "The account's ordered tabs for the phone and Mini App, or the defaults",
    response: MobileNavigation,
  })
  async read(): Promise<z.output<typeof MobileNavigation>> {
    return this.readFor(RequestContext.userId());
  }

  @Audit({
    action: "appearance.mobile-navigation",
    category: "settings",
    resourceType: "appearance",
  })
  @Put()
  @Endpoint({
    operationId: "setMobileNavigation",
    summary:
      "Set up to five mobile tabs in display order and choose whether to show labels and where the Mini App opens",
    response: MobileNavigation,
  })
  async save(
    @Body({ schema: MobileNavigationInput }) body: z.output<typeof MobileNavigationInput>,
  ) {
    const userId = RequestContext.userId();
    const saved = await this.readFor(userId);
    const showLabels = body.showLabels ?? saved.showLabels;
    // null is a choice of its own: back to the chat
    const start = body.start === undefined ? saved.start : body.start;
    const value = { tabs: body.tabs, showLabels, start };
    if (value.tabs === null && showLabels && start === null)
      await removeUserSetting(this.prisma, userId, KEY);
    else await writeUserSetting(this.prisma, userId, KEY, value);
    return value;
  }

  private readFor(userId: string): Promise<z.output<typeof MobileNavigation>> {
    return readUserSetting(this.prisma, userId, KEY, StoredNavigation, DEFAULT_NAVIGATION);
  }
}
