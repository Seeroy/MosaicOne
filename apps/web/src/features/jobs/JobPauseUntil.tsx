"use client";

import type { Job } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Pause } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PauseForm } from "./PauseForm";

export function JobPauseUntil({ job }: { job: Job }) {
  const t = useTranslations("jobs.pauseUntil");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <Pause weight="duotone" />
        {t("open")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("text")}</DialogDescription>
          </DialogHeader>
          {open && <PauseForm job={job} onClose={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
