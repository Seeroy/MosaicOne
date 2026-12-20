"use client";

import { uploadAttachmentMutation } from "@mosaic/api-client";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { toBase64 } from "@/shared/files/to-base64.ts";
import { fileProblem } from "./attachments.ts";

export interface PendingFile {
  key: string;
  name: string;
  size: number;
  /** object URL of an image */
  preview: string | null;
  state: "uploading" | "ready" | "failed";
  /** artifact id once uploaded */
  id?: string;
  /** error catalog code from the upload or the local check */
  failure?: string;
}

export interface Attachments {
  files: PendingFile[];
  setFiles: Dispatch<SetStateAction<PendingFile[]>>;
  add(incoming: File[]): void;
  remove(key: string): void;
}

export function useAttachments(conversationId: string): Attachments {
  const t = useTranslations("chat");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const upload = useMutation({ ...uploadAttachmentMutation(), meta: OWN_FEEDBACK });

  // object URLs live until revoked
  const previews = useRef<string[]>([]);
  useEffect(
    () => () => {
      for (const url of previews.current) URL.revokeObjectURL(url);
    },
    [],
  );

  const patch = (key: string, change: Partial<PendingFile>): void =>
    setFiles((current) =>
      current.map((item) => (item.key === key ? { ...item, ...change } : item)),
    );

  const add = (incoming: File[]): void => {
    let count = files.length;
    for (const file of incoming) {
      const key = crypto.randomUUID();
      const problem = fileProblem(file, count);
      const preview =
        file.type.startsWith("image/") && problem === null ? URL.createObjectURL(file) : null;
      if (preview) previews.current.push(preview);
      const entry: PendingFile = {
        key,
        name: file.name || t("attach.unnamed"),
        size: file.size,
        preview,
        state: problem === null ? "uploading" : "failed",
        ...(problem !== null && { failure: problem }),
      };
      setFiles((current) => [...current, entry]);
      if (problem !== null) continue;
      count += 1;
      void toBase64(file)
        .then((contentBase64) =>
          upload.mutateAsync({
            body: { fileName: entry.name, mime: file.type, contentBase64, conversationId },
          }),
        )
        .then((made) => patch(key, { state: "ready", id: made.id }))
        .catch((error: unknown) => patch(key, { state: "failed", failure: toProblem(error).code }));
    }
  };

  const remove = (key: string): void =>
    setFiles((current) => current.filter((item) => item.key !== key));

  return { files, setFiles, add, remove };
}
