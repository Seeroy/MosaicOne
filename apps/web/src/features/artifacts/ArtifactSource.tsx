"use client";

export function ArtifactSource({ text }: { text: string }) {
  return (
    <pre className="min-h-0 overflow-auto p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap">
      <code>{text}</code>
    </pre>
  );
}
