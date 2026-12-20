import {
  CALENDAR_SHARE_TITLE,
  describeCalendars,
  requireShareable,
  SHARED_KIND,
} from "@mosaic/calendar";
import { CORE_SPACE, type Database } from "@mosaic/core";
import type { ModuleManager, ShareKind } from "@mosaic/module-runtime";

const CORE_KINDS: ShareKind[] = [
  { slug: CORE_SPACE, kind: SHARED_KIND, title: { ...CALENDAR_SHARE_TITLE }, entity: "calendar" },
];

const isCalendar = (space: string, kind: string): boolean =>
  space === CORE_SPACE && kind === SHARED_KIND;

/** What can be shared: the things the core keeps (a calendar) and the kinds the installed packages declare */
export class ShareCatalog {
  constructor(
    private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  async kinds(userId: string): Promise<ShareKind[]> {
    return [...CORE_KINDS, ...(await this.modules.shareKinds(userId))];
  }

  /** the names their owner gives to things of one kind; ids that are gone are left out */
  describe(
    space: string,
    kind: string,
    request: { userId: string; ids: readonly string[] },
  ): Promise<Array<{ id: string; title: string }>> {
    return isCalendar(space, kind)
      ? describeCalendars(this.prisma, request)
      : this.modules.describeShares(space, kind, { ...request, ids: [...request.ids] });
  }

  /** a thing that is the owner's own and may be given: not the default calendar */
  async requireShareable(userId: string, space: string, kind: string, id: string): Promise<void> {
    if (isCalendar(space, kind)) await requireShareable(this.prisma, userId, id);
  }
}
