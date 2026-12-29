import { type ArtifactKind, ArtifactKindSchema } from "@mosaic/artifacts";
import type { Database } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import {
  clipLine,
  type LinkableRecord,
  type LinkableResolveRequest,
  type Localized,
  type OwnerContext,
  type PointedRef,
  uuidsOf,
} from "@mosaic/sdk";
import type { LinkableSource, LinkKind } from "./source.ts";

export const ARTIFACT_TYPE = "core/artifact";
export const PROJECT_TYPE = "core/project";
export const EVENT_TYPE = "core/event";

const CORE_SLUG = "core";
const SUBTITLE = 80;
const TEXT = 8000;

export type CoreRecordsPrisma = Pick<Database, "artifact" | "project" | "calendarEvent">;

const coreKind = (type: string, icon: string, title: Localized, section: Localized): LinkKind => ({
  type,
  slug: CORE_SLUG,
  moduleName: section,
  tile: { color: CORE_SLUG, icon },
  title,
  icon,
});

const KINDS: readonly LinkKind[] = [
  coreKind(ARTIFACT_TYPE, "file", { ru: "Файл", en: "File" }, { ru: "Артефакты", en: "Artifacts" }),
  coreKind(
    PROJECT_TYPE,
    "folder",
    { ru: "Проект", en: "Project" },
    { ru: "Проекты", en: "Projects" },
  ),
  coreKind(
    EVENT_TYPE,
    "calendar",
    { ru: "Событие", en: "Event" },
    { ru: "Календарь", en: "Calendar" },
  ),
];

/** the files of a project live in its knowledge base, never in links as well */
export const isProjectFilePair = (one: PointedRef, other: PointedRef): boolean =>
  (one.type === PROJECT_TYPE && other.type === ARTIFACT_TYPE) ||
  (one.type === ARTIFACT_TYPE && other.type === PROJECT_TYPE);

const KIND_WORDS = {
  document: { ru: "Документ", en: "Document" },
  html: { ru: "Страница", en: "Page" },
  code: { ru: "Код", en: "Code" },
  table: { ru: "Таблица", en: "Table" },
  diagram: { ru: "Схема", en: "Diagram" },
  image: { ru: "Картинка", en: "Image" },
  audio: { ru: "Аудио", en: "Audio" },
  pdf: { ru: "PDF", en: "PDF" },
  file: { ru: "Файл", en: "File" },
} as const satisfies Record<ArtifactKind, Localized>;

/** a memory file and a trashed one are not there; restoring from the trash brings the links back */
const libraryFiles = (userId: string) => ({ userId, deletedAt: null, memoryPath: null });

async function artifacts(
  prisma: CoreRecordsPrisma,
  { userId, locale }: OwnerContext,
  where: object,
  take: number,
): Promise<LinkableRecord[]> {
  const rows = await prisma.artifact.findMany({
    where: { ...libraryFiles(userId), ...where },
    orderBy: { updatedAt: "desc" },
    take,
    select: { id: true, title: true, kind: true, searchText: true },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: KIND_WORDS[ArtifactKindSchema.catch("file").parse(row.kind)][toLocale(locale)],
    // the search column is the title and then the text
    text: row.searchText.slice(row.title.length + 1, row.title.length + 1 + TEXT),
  }));
}

async function projects(
  prisma: CoreRecordsPrisma,
  userId: string,
  where: object,
  take: number,
): Promise<LinkableRecord[]> {
  const rows = await prisma.project.findMany({
    where: { userId, deletedAt: null, ...where },
    orderBy: { updatedAt: "desc" },
    take,
    select: { id: true, title: true, instruction: true },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    ...(row.instruction !== "" && { subtitle: clipLine(row.instruction, SUBTITLE) }),
  }));
}

/** a series is one record; only a single event can be opened by its own link */
async function events(
  prisma: CoreRecordsPrisma,
  { userId, locale }: OwnerContext,
  where: object,
  take: number,
): Promise<LinkableRecord[]> {
  const rows = await prisma.calendarEvent.findMany({
    where: { userId, ...where },
    orderBy: { startsAt: "desc" },
    take,
    select: { id: true, title: true, notes: true, location: true, startLocal: true, rrule: true },
  });
  return rows.map((row) => {
    const day = row.startLocal.slice(0, 10);
    const link = new URLSearchParams({
      view: "day",
      date: day,
      ...(row.rrule === null && { event: row.id }),
    });
    const about = [row.location, row.notes].filter((part) => part !== "").join("\n");
    return {
      id: row.id,
      title: row.title,
      subtitle: new Intl.DateTimeFormat(toLocale(locale), {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${day}T00:00:00Z`)),
      ...(about !== "" && { text: about.slice(0, TEXT) }),
      path: `/calendar?${link.toString()}`,
    };
  });
}

const named = (query: string) =>
  query === "" ? {} : { title: { contains: query, mode: "insensitive" as const } };

const ofIds = ({ ids }: LinkableResolveRequest) => ({ id: { in: uuidsOf(ids) } });

/** The records of the core beside those of the modules: files of the library and projects */
export function withCoreRecords(
  prisma: CoreRecordsPrisma,
  modules: LinkableSource,
): LinkableSource {
  return {
    linkKinds: () => [...modules.linkKinds(), ...KINDS],
    resolveRecords: (type, request) => {
      if (type === ARTIFACT_TYPE)
        return artifacts(prisma, request, ofIds(request), request.ids.length);
      if (type === PROJECT_TYPE)
        return projects(prisma, request.userId, ofIds(request), request.ids.length);
      if (type === EVENT_TYPE) return events(prisma, request, ofIds(request), request.ids.length);
      return modules.resolveRecords(type, request);
    },
    searchRecords: (type, request) => {
      if (type === ARTIFACT_TYPE)
        return artifacts(prisma, request, named(request.query), request.limit);
      if (type === PROJECT_TYPE)
        return projects(prisma, request.userId, named(request.query), request.limit);
      if (type === EVENT_TYPE) return events(prisma, request, named(request.query), request.limit);
      return modules.searchRecords(type, request);
    },
    linkOf: (ref) => corePath(ref) ?? modules.linkOf(ref),
  };
}

function corePath(ref: unknown): string | null {
  if (typeof ref !== "object" || ref === null || !("type" in ref) || !("id" in ref)) return null;
  const { type, id } = ref;
  if (typeof id !== "string") return null;
  if (type === ARTIFACT_TYPE) return `/artifacts?open=${encodeURIComponent(id)}`;
  return type === PROJECT_TYPE ? `/projects/${encodeURIComponent(id)}` : null;
}
