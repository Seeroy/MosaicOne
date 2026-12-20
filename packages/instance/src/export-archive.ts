import { exportCalendars } from "@mosaic/calendar";
import { type Database, RequestContext } from "@mosaic/core";
import { exportExtensions } from "@mosaic/extensions";
import { zipSync } from "fflate";
import { addConversations, addLibrary, addPages, addProjects } from "./export-chats.ts";
import { type ArchiveFiles, type ArchiveSources, json, safeName, text } from "./export-files.ts";
import { addModules } from "./export-modules.ts";
import { addAsks, addRecords, addSettings, addShares } from "./export-records.ts";

async function addCalendars(files: ArchiveFiles, prisma: Database): Promise<void> {
  const calendar = await exportCalendars(prisma);
  files["calendar/calendar.json"] = json(calendar.data);
  for (const file of calendar.files) {
    files[`calendar/${safeName(file.name)}-${file.calendarId.slice(-8)}.ics`] = text(file.ics);
  }
}

async function addModuleDrafts(files: ArchiveFiles, { drafts }: ArchiveSources): Promise<void> {
  for (const [path, content] of await drafts.exportSources(RequestContext.userId())) {
    files[`module-drafts/${path}`] = text(content);
  }
}

/** keys, tokens and secrets are left out (spec 11.7) */
export async function buildArchive(sources: ArchiveSources): Promise<Uint8Array> {
  const { prisma, artifacts, dataDir } = sources;
  const files: ArchiveFiles = {};
  await addConversations(files, prisma);
  await addLibrary(files, prisma, artifacts);
  await addAsks(files, prisma);
  await addProjects(files, prisma);
  await addSettings(files, prisma);
  await addPages(files, prisma);
  await addRecords(files, prisma);
  await addShares(files, prisma);
  await addCalendars(files, prisma);
  Object.assign(files, await exportExtensions(prisma, dataDir));
  await addModules(files, sources);
  await addModuleDrafts(files, sources);
  files["README.md"] = text(
    "# MosaicOne export\n\nchats and memory are Markdown, calendars are iCalendar files, artifacts are in artifacts.zip in their original formats, skills of the agent are folders under extensions, sources of the modules the agent wrote are under module-drafts, shares.json lists what was given to other people and what they gave, the rest is JSON; a module that could not give its own export left export-error.txt in its folder. Provider keys, tokens and secrets are not included.\n",
  );
  return zipSync(files);
}
