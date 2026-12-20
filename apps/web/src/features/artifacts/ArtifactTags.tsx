"use client";

export function ArtifactTags({ tags }: { tags: readonly string[] }) {
  if (tags.length === 0) return null;
  return (
    <span className="text-meta truncate font-mono text-[11px]">
      {tags.map((tag) => `#${tag}`).join(" ")}
    </span>
  );
}
