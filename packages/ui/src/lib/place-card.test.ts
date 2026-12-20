import { describe, expect, test } from "bun:test";
import { type Box, CARD_MARGIN, placeCard, type Size } from "./place-card.ts";

const desk: Size = { width: 1440, height: 900 };
const phone: Size = { width: 390, height: 780 };
const card: Size = { width: 360, height: 240 };
const wide: Size = { width: 366, height: 240 };

const overlaps = (target: Box, size: Size, at: { top: number; left: number }): boolean =>
  at.left < target.left + target.width &&
  at.left + size.width > target.left &&
  at.top < target.top + target.height &&
  at.top + size.height > target.top;

describe("placeCard", () => {
  test("stands in the middle without a target", () => {
    expect(placeCard(null, card, desk)).toEqual({ top: 330, left: 540 });
  });

  test("stands beside a row of the side column", () => {
    const row = { top: 200, left: 12, width: 224, height: 36 };
    const at = placeCard(row, card, desk);
    expect(at.left).toBeGreaterThan(row.left + row.width);
    expect(at.top).toBe(200);
  });

  test("goes below a control of the content and above one at the bottom", () => {
    const top = { top: 80, left: 700, width: 200, height: 40 };
    expect(placeCard(top, card, desk).top).toBeGreaterThan(120);
    const bottom = { top: 820, left: 500, width: 600, height: 60 };
    const at = placeCard(bottom, card, desk);
    expect(at.top + card.height).toBeLessThan(bottom.top);
    expect(overlaps(bottom, card, at)).toBe(false);
  });

  test("on a phone keeps to the edge the target leaves free", () => {
    const header = { top: 8, left: 300, width: 40, height: 40 };
    expect(placeCard(header, wide, phone).top).toBe(phone.height - CARD_MARGIN - wide.height);
    const tab = { top: 724, left: 300, width: 70, height: 56 };
    expect(placeCard(tab, wide, phone).top).toBe(CARD_MARGIN);
  });

  test("stays on the screen when the target fills it", () => {
    for (const viewport of [desk, phone]) {
      const size = viewport === desk ? card : wide;
      const at = placeCard({ top: 0, left: 0, ...viewport }, size, viewport);
      expect(at.top).toBeGreaterThanOrEqual(CARD_MARGIN);
      expect(at.top + size.height).toBeLessThanOrEqual(viewport.height - CARD_MARGIN);
      expect(at.left + size.width).toBeLessThanOrEqual(viewport.width - CARD_MARGIN);
    }
  });

  test("keeps out of the safe area of the Mini App", () => {
    const tab = { top: 724, left: 300, width: 70, height: 56 };
    expect(placeCard(tab, wide, phone, { top: 47, bottom: 34 }).top).toBe(47 + CARD_MARGIN);
  });
});
