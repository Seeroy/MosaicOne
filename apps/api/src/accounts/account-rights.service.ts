import { AI_ROLES } from "@mosaic/ai";
import {
  type AccountRights,
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  parseRights,
  runAsSystem,
} from "@mosaic/core";
import type { RightsProfile, User } from "@mosaic/db";
import { Injectable } from "@nestjs/common";

/** What accounts may do and the named sets of it the administrator keeps (ADR-0077) */
@Injectable()
export class AccountRightsService {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  profiles(): Promise<RightsProfile[]> {
    return runAsSystem(() => this.prisma.rightsProfile.findMany({ orderBy: { createdAt: "asc" } }));
  }

  async profile(id: string): Promise<RightsProfile> {
    const found = await runAsSystem(() => this.prisma.rightsProfile.findUnique({ where: { id } }));
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    return found;
  }

  async createProfile(userId: string, name: string, rights: AccountRights): Promise<RightsProfile> {
    const checked = await this.checked(rights);
    return this.prisma.rightsProfile.create({ data: { userId, name, rights: checked } });
  }

  async changeProfile(id: string, name: string, rights: AccountRights): Promise<RightsProfile> {
    const checked = await this.checked(rights);
    await this.profile(id);
    return runAsSystem(() =>
      this.prisma.rightsProfile.update({ where: { id }, data: { name, rights: checked } }),
    );
  }

  /** invitations made with it keep the copy they took */
  async removeProfile(id: string): Promise<RightsProfile> {
    const found = await this.profile(id);
    await runAsSystem(() => this.prisma.rightsProfile.deleteMany({ where: { id } }));
    return found;
  }

  /** the rights of an account become exactly these; the administrator's own are not stored */
  async assign(
    userId: string,
    rights: AccountRights,
  ): Promise<{ user: User; before: AccountRights; after: AccountRights }> {
    const checked = await this.checked(rights);
    return runAsSystem(async () => {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { rights: true },
      });
      if (!user || user.role === "administrator") throw new AppError(CommonErrors.NOT_FOUND);
      await this.prisma.accountRights.upsert({
        where: { userId },
        create: { userId, rights: checked },
        update: { rights: checked },
      });
      return { user, before: parseRights(user.rights?.rights), after: checked };
    });
  }

  /** only connections of an administrator can be offered, and a model is offered once for a role */
  private async checked(rights: AccountRights): Promise<AccountRights> {
    const ids = [...new Set(rights.shared.models.map((entry) => entry.providerId))];
    const known = await runAsSystem(() =>
      this.prisma.aiProvider.findMany({
        where: { id: { in: ids }, user: { role: "administrator" } },
        select: { id: true },
      }),
    );
    for (const [index, entry] of rights.shared.models.entries()) {
      const servable = AI_ROLES.some((role) => role === entry.role);
      if (!servable || !known.some((provider) => provider.id === entry.providerId)) {
        throw new AppError(CommonErrors.VALIDATION_FAILED, {
          errors: [
            {
              path: `rights.shared.models.${index}`,
              message: "not a role and a connection of the administrator",
            },
          ],
        });
      }
    }
    const models = rights.shared.models.filter(
      (entry, index) =>
        rights.shared.models.findIndex(
          (other) =>
            other.role === entry.role &&
            other.providerId === entry.providerId &&
            other.model === entry.model,
        ) === index,
    );
    return { ...rights, shared: { ...rights.shared, models } };
  }
}
