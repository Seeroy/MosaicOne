import { Prisma } from "@mosaic/db";
import { runAsSystem } from "../context/request-context.ts";
import { quotable } from "./names.ts";
import type { SharingStore } from "./store.ts";

// the notices of sharing are written by the core, each in the language of whoever reads it

export type ShareNotice =
  | "offered"
  | "accepted"
  | "declined"
  | "left"
  | "revoked"
  | "withdrawn"
  | "ended"
  | "widened"
  | "levelRaised"
  | "levelLowered"
  | "changed";

export interface ShareWords {
  ru: string;
  en: string;
}

/** the thing a notice is about, as its owner's side names it */
export interface ShareSubject {
  /** what its owner called it; null when nothing can tell any more */
  title: string | null;
  kindTitle: ShareWords;
}

const TEXTS = {
  ru: {
    offered: "{name} предлагает вам доступ",
    accepted: "{name} принимает доступ",
    declined: "{name} отклоняет предложение",
    left: "{name} отказывается от доступа",
    revoked: "{name} закрывает вам доступ",
    withdrawn: "{name} отзывает предложение",
    ended: "Доступ закончился: {name}",
    widened: "Вашим доступом теперь видно больше",
    levelRaised: "{name} разрешает вам менять",
    levelLowered: "{name} оставляет вам только чтение",
    changed: "{name} меняет общие данные",
    changedBody: "Правок за час: {count}",
    readOnly: "Только чтение",
    canEdit: "Можно читать и править",
    assistant: "Ваш ассистент тоже сможет это читать",
    widenedBody: "После обновления получателю видно больше: {name}",
    accept: "Принять",
    decline: "Отклонить",
    open: "Открыть",
  },
  en: {
    offered: "{name} offers you access",
    accepted: "{name} accepted the access",
    declined: "{name} declined the offer",
    left: "{name} gave up the access",
    revoked: "{name} closed your access",
    withdrawn: "{name} withdrew the offer",
    ended: "The access has ended: {name}",
    widened: "Your sharing now shows more",
    levelRaised: "{name} lets you edit",
    levelLowered: "{name} left you read only",
    changed: "{name} changed shared data",
    changedBody: "Changes this hour: {count}",
    readOnly: "Read only",
    canEdit: "You may read and edit it",
    assistant: "Your assistant may read it too",
    widenedBody: "After an update the other side sees more: {name}",
    accept: "Accept",
    decline: "Decline",
    open: "Open",
  },
} as const;

export const SHARING_SCREEN = "/settings/sharing";

/** the one row an offer has in the notifications of its recipient */
const offerKey = (grantId: string): string => `share-offer:${grantId}`;

export interface NoticeRequest {
  /** who reads it */
  userId: string;
  notice: ShareNotice;
  /** the other person, named as the reader knows them */
  otherName: string;
  subject: ShareSubject;
  grantId: string;
  /** an offer the assistant of the recipient may read */
  assistant?: boolean | undefined;
  /** what an offer lets the recipient do; read when absent */
  level?: "read" | "write" | undefined;
  /** the hour's notice of changes: one row per key, its count goes up */
  changes?: { key: string; count: number } | undefined;
}

export async function sendShareNotice(prisma: SharingStore, request: NoticeRequest): Promise<void> {
  const { userId, notice, subject, grantId } = request;
  await runAsSystem(async () => {
    const reader = await prisma.user.findUnique({
      where: { id: userId },
      select: { language: true },
    });
    if (!reader) return;
    const locale = reader.language === "en" ? "en" : "ru";
    const words = TEXTS[locale];
    const name = quotable(request.otherName);
    // until accepted the recipient reads the kind of thing and who offers it, no word the sender chose
    const unaccepted = notice === "offered" || notice === "withdrawn";
    const thing = [
      subject.kindTitle[locale],
      subject.title === null || unaccepted ? "" : `«${quotable(subject.title)}»`,
    ]
      .filter(Boolean)
      .join(" ");
    const lines =
      notice === "offered"
        ? [
            `${thing}. ${request.level === "write" ? words.canEdit : words.readOnly}`,
            ...(request.assistant ? [words.assistant] : []),
          ]
        : notice === "widened"
          ? [thing, words.widenedBody.replace("{name}", () => name)]
          : request.changes
            ? [thing, words.changedBody.replace("{count}", String(request.changes.count))]
            : [thing];
    const offer = notice === "offered";
    const data = {
      title: words[notice].replace("{name}", () => name),
      body: lines.join("\n"),
      actions: offer
        ? [
            { label: words.accept, tool: "share.accept", input: { grantId } },
            { label: words.decline, tool: "share.decline", input: { grantId } },
            { label: words.open, navigate: SHARING_SCREEN },
          ]
        : [{ label: words.open, navigate: SHARING_SCREEN }],
    };
    if (request.changes) {
      const { key, count } = request.changes;
      const kept = { ...data, ref: { type: "share-changes", grantId, count } };
      // the same row comes back as new: unread and not delivered, with the count of the hour so far
      await prisma.notification.upsert({
        where: { userId_source_dedupeKey: { userId, source: "core", dedupeKey: key } },
        create: { userId, source: "core", dedupeKey: key, ...kept },
        update: { ...kept, createdAt: new Date(), deliveredAt: null, readAt: null, attempts: 0 },
      });
      return;
    }
    await prisma.notification.create({
      data: {
        userId,
        source: "core",
        ...data,
        ...(offer && { dedupeKey: offerKey(grantId), ref: { type: "share-offer", grantId } }),
      },
    });
  });
}

/** an offer that was answered keeps its text and loses its buttons */
export async function settleOffer(
  prisma: SharingStore,
  recipientId: string,
  grantId: string,
): Promise<void> {
  await runAsSystem(() =>
    prisma.notification.updateMany({
      where: { userId: recipientId, source: "core", dedupeKey: offerKey(grantId) },
      data: { actions: Prisma.DbNull, readAt: new Date() },
    }),
  );
}

/** an offer taken back before it left for Telegram never does */
export async function dropUnsentOffer(
  prisma: SharingStore,
  recipientId: string,
  grantId: string,
): Promise<void> {
  await runAsSystem(() =>
    prisma.notification.deleteMany({
      where: {
        userId: recipientId,
        source: "core",
        dedupeKey: offerKey(grantId),
        deliveredAt: null,
      },
    }),
  );
  await settleOffer(prisma, recipientId, grantId);
}
