"use client";

import { Check } from "@phosphor-icons/react";
import { createWebSourceMutation, listWebSourcesQueryKey } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";

const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;

export function AddSourceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("sources");
  const common = useTranslations("common");
  const queryClient = useQueryClient();
  const create = useMutation({
    ...createWebSourceMutation(),
    meta: { success: t("added"), error: false },
  });
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const refused = useFieldErrors(create.error, {
    slug: { codes: ["WEB_SOURCE_NAME_TAKEN"] },
    title: {},
    url: { codes: ["WEB_SOURCE_URL_REJECTED"] },
  });
  const slugField = refused.field("slug", "source-slug", "source-slug-hint");
  const titleField = refused.field("title", "source-title");
  const urlField = refused.field("url", "source-url", "source-url-hint");

  const ready = SLUG.test(slug) && title.trim() !== "" && url.trim() !== "";

  const submit = (): void => {
    create.mutate(
      { body: { slug, title: title.trim(), url: url.trim() } },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: listWebSourcesQueryKey() });
          setSlug("");
          setTitle("");
          setUrl("");
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("addTitle")}</DialogTitle>
          <DialogDescription>{t("addHint")}</DialogDescription>
        </DialogHeader>
        <form
          ref={refused.form}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) submit();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="source-slug">{t("slug")}</Label>
            <Input
              id="source-slug"
              {...slugField.control}
              value={slug}
              onChange={(event) => setSlug(event.target.value.toLowerCase())}
              placeholder="acme-blog"
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
            />
            {slugField.error}
            <p id="source-slug-hint" className="text-muted-foreground text-xs">
              {t("slugHint")}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="source-title">{t("name")}</Label>
            <Input
              id="source-title"
              {...titleField.control}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Acme Blog"
              autoComplete="off"
            />
            {titleField.error}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="source-url">{t("url")}</Label>
            <Input
              id="source-url"
              {...urlField.control}
              type="url"
              inputMode="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://acme.test/feed.xml"
              autoComplete="off"
              spellCheck={false}
            />
            {urlField.error}
            <p id="source-url-hint" className="text-muted-foreground text-xs">
              {t("urlHint")}
            </p>
          </div>
          {refused.rest && <ProblemNotice problem={refused.rest} />}
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {common("cancel")}
            </Button>
            <Button type="submit" variant="primary" loading={create.isPending} disabled={!ready}>
              <Check weight="bold" aria-hidden="true" />
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
