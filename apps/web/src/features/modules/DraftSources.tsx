"use client";

import { getModuleSourceFilesOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { Disclosure } from "@mosaic/ui/components/disclosure";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@mosaic/ui/components/ui/accordion";

/** Loaded on demand, shown as plain text and never run */
export function DraftSources({ name }: { name: string }) {
  const t = useTranslations("modules.studio");
  const [open, setOpen] = useState(false);
  const sources = useQuery({ ...getModuleSourceFilesOptions({ path: { name } }), enabled: open });
  return (
    <Disclosure
      title={t("code")}
      onOpenChange={setOpen}
      className="text-sm"
      titleClassName="text-accent-text"
    >
      <FailureNotice error={sources.error} />
      <Accordion<string> multiple>
        {sources.data?.files.map((file) => (
          <AccordionItem key={file.path} value={file.path}>
            <AccordionTrigger className="font-mono text-xs">{file.path}</AccordionTrigger>
            <AccordionContent>
              <pre className="bg-surface-warm rounded-small max-h-64 overflow-auto p-3 font-mono text-xs">
                {file.content}
              </pre>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Disclosure>
  );
}
