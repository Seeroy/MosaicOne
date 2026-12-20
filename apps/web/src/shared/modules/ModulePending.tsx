"use client";

const BONE = "bg-track";

/** Shown after a delay, so quick loads go straight to content */
export function ModulePending({ screen = false }: { screen?: boolean }) {
  if (!screen)
    return <div className="late bg-track rounded-small h-6 w-24 motion-reduce:animate-none" />;
  return (
    <div className="late mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-5 py-8">
      <div className="flex flex-col gap-2">
        <div className={`rounded-small h-8 w-48 ${BONE}`} />
        <div className={`rounded-small h-4 w-72 max-w-full ${BONE}`} />
      </div>
      <div className={`rounded-card h-11 w-full ${BONE}`} />
      <div className={`rounded-card h-40 w-full ${BONE}`} />
    </div>
  );
}
