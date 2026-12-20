const offsetName = (zone: string, at: Date): string =>
  new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value ?? "";

const HALF_YEAR_MS = 182 * 24 * 60 * 60 * 1000;

/** Aliases and neighbours whose clocks agree all year are one zone for the owner */
export function sameClock(one: string, other: string, now: Date): boolean {
  if (one === other) return true;
  try {
    return [now, new Date(now.getTime() + HALF_YEAR_MS)].every(
      (at) => offsetName(one, at) === offsetName(other, at),
    );
  } catch {
    // a zone this browser does not know cannot be compared, so nothing is offered
    return true;
  }
}

/** What a dismissed offer is remembered by: another trip or another profile zone asks again */
export const offerKey = (device: string, profile: string): string => `${device}|${profile}`;
