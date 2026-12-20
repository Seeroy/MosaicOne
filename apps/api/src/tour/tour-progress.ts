import { type Database, RequestContext } from "@mosaic/core";
import type { TourSchema } from "./tour.schemas.ts";
import type { z } from "zod";

export type TourState = z.output<typeof TourSchema>;

// far above the steps of any hub, so that a client in a loop cannot grow the row
const MAX_SEEN = 200;

export async function readTour(prisma: Database): Promise<TourState> {
  const row = await prisma.tourProgress.findFirst();
  return { seen: row?.seen ?? [], done: Boolean(row?.finishedAt) };
}

async function writeTour(
  prisma: Database,
  change: { seen?: string[]; finishedAt?: Date | null },
): Promise<TourState> {
  const userId = RequestContext.userId();
  const row = await prisma.tourProgress.upsert({
    where: { userId },
    create: { userId, seen: [], ...change },
    update: change,
  });
  return { seen: row.seen, done: Boolean(row.finishedAt) };
}

export async function passTourStep(prisma: Database, step: string): Promise<TourState> {
  const state = await readTour(prisma);
  if (state.seen.includes(step) || state.seen.length >= MAX_SEEN) return state;
  return writeTour(prisma, { seen: [...state.seen, step] });
}

export const finishTour = (prisma: Database, now: Date = new Date()): Promise<TourState> =>
  writeTour(prisma, { finishedAt: now });

export const restartTour = (prisma: Database): Promise<TourState> =>
  writeTour(prisma, { seen: [], finishedAt: null });
