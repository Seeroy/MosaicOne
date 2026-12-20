import { UpdateMark } from "@/shared/updates/UpdateMark";
import type { SettingsSectionKey } from "./sections.ts";

/** The mark of the section where the newer version is installed or read about */
export function SectionUpdateMark({
  section,
  className,
}: {
  section: SettingsSectionKey;
  className?: string;
}) {
  if (section !== "about" && section !== "modules") return null;
  return (
    <UpdateMark of={section === "about" ? "hub" : "modules"} {...(className && { className })} />
  );
}
