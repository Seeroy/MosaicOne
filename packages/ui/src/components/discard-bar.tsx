"use client";

import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import { Button } from "@mosaic/ui/components/ui/button";

/** the question a window asks before it throws away what was typed */
export function DiscardBar({ onStay, onDiscard }: { onStay: () => void; onDiscard: () => void }) {
  const texts = useUiTexts();
  return (
    <>
      <p role="alert" className="mr-auto text-sm font-medium">
        {texts.unsaved}
      </p>
      <Button variant="outline" onClick={onStay} autoFocus>
        {texts.stay}
      </Button>
      <Button variant="destructive" onClick={onDiscard}>
        {texts.discard}
      </Button>
    </>
  );
}
