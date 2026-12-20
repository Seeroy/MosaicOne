"use client";

import { useRef } from "react";

/** On a phone, pulling the handle down closes the sheet */
export function SheetHandle({ onClose }: { onClose: () => void }) {
  const from = useRef<number | null>(null);
  return (
    <div
      aria-hidden="true"
      onPointerDown={(event) => {
        from.current = event.clientY;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerUp={(event) => {
        if (from.current !== null && event.clientY - from.current > 60) onClose();
        from.current = null;
      }}
      onPointerCancel={() => {
        from.current = null;
      }}
      className="-mt-2 flex h-5 touch-none items-center justify-center sm:hidden"
    >
      <span className="bg-track h-1 w-10 rounded-full" />
    </div>
  );
}
