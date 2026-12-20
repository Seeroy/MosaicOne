import { type AiRole, type DetectedModel, DetectedModelSchema } from "@mosaic/ai";
import { cacheOf, type ModelCache } from "@mosaic/agent/model-cache";
import {
  listedModel,
  type SharedOffer,
  sharedOffers,
  sharedSpentRub,
  writeSharedChoice,
} from "@mosaic/agent/shared-ai";
import {
  AppError,
  type Database,
  InjectPrisma,
  readRights,
  RequestContext,
  requireRight,
} from "@mosaic/core";
import type { AiProvider } from "@mosaic/db";
import { Injectable } from "@nestjs/common";
import { AgentErrors } from "@mosaic/agent";

export interface SharedModelRef {
  providerId: string;
  model: string;
}

/** What the keys of the administrator are to the account that asks; the keys themselves never come out */
@Injectable()
export class AiSharedService {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  offers(): Promise<SharedOffer[]> {
    return sharedOffers(this.prisma, RequestContext.userId());
  }

  async summary(): Promise<{ monthlyRub: number | null; spentRub: number; offers: SharedOffer[] }> {
    const userId = RequestContext.userId();
    const rights = await readRights(this.prisma, userId);
    if (rights.administrator) return { monthlyRub: null, spentRub: 0, offers: [] };
    return {
      monthlyRub: rights.shared.monthlyRub,
      spentRub: await sharedSpentRub(this.prisma, userId),
      offers: await this.offers(),
    };
  }

  /** one entry for each connection something of which is offered */
  async providers(): Promise<Array<{ provider: AiProvider; models: string[] }>> {
    const byProvider = new Map<string, { provider: AiProvider; models: Set<string> }>();
    for (const offer of await this.offers()) {
      const found = byProvider.get(offer.provider.id) ?? {
        provider: offer.provider,
        models: new Set<string>(),
      };
      found.models.add(offer.model);
      byProvider.set(offer.provider.id, found);
    }
    return [...byProvider.values()].map(({ provider, models }) => ({
      provider,
      models: [...models],
    }));
  }

  /** only the offered models, from the list the administrator already has: nothing is asked of the provider */
  async models(providerId: string): Promise<ModelCache | null> {
    const found = (await this.providers()).find((entry) => entry.provider.id === providerId);
    if (!found) return null;
    const listed = cacheOf(found.provider);
    return {
      fetchedAt: listed.fetchedAt,
      errorCode: null,
      models: found.models.map(
        (id) =>
          listed.models.find((model) => model.id === id) ?? {
            ...DetectedModelSchema.parse(undefined),
            id,
            stt: false,
          },
      ),
    };
  }

  async offered(role: AiRole, ref: SharedModelRef): Promise<SharedOffer | null> {
    return (
      (await this.offers()).find(
        (offer) =>
          offer.role === role && offer.provider.id === ref.providerId && offer.model === ref.model,
      ) ?? null
    );
  }

  /** the model of a chat or of a project: one of an own connection, or an offered one of the `chat` role */
  async chatChoice(ref: SharedModelRef): Promise<ChosenModel | null> {
    const own = await this.prisma.aiProvider.findUnique({
      where: { id: ref.providerId },
      select: { id: true },
    });
    if (own) {
      await requireRight(this.prisma, RequestContext.userId(), "ownAiKeys");
      return null;
    }
    const offer = await this.offered("chat", ref);
    if (offer) return detectedOfOffer(offer);
    const elsewhere = (await this.offers()).some((item) => item.provider.id === ref.providerId);
    if (elsewhere) throw new AppError(AgentErrors.AI_SHARED_MODEL_NOT_ALLOWED);
    return null;
  }

  /** a connection of the administrator is no place to type another model into */
  async refuseOtherModel(providerId: string): Promise<void> {
    if ((await this.offers()).some((offer) => offer.provider.id === providerId)) {
      throw new AppError(AgentErrors.AI_SHARED_MODEL_NOT_ALLOWED);
    }
  }

  choose(role: AiRole, ref: SharedModelRef | null): Promise<void> {
    return writeSharedChoice(this.prisma, RequestContext.userId(), role, ref);
  }
}

export interface ChosenModel {
  provider: AiProvider;
  detected: DetectedModel;
}

const detectedOfOffer = (offer: SharedOffer): ChosenModel => ({
  provider: offer.provider,
  detected: DetectedModelSchema.parse(
    offer.assignment?.detected ?? listedModel(offer.provider, offer.model),
  ),
});
