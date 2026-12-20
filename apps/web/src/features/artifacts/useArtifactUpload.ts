"use client";

import { useState } from "react";
import { type FailedUpload, type Uploaded, uploadEach } from "@/shared/drop/upload-each.ts";
import { toBase64 } from "@/shared/files/to-base64.ts";
import { artifactFileProblem } from "./artifact-file.ts";
import { useArtifactActions } from "./useArtifacts.ts";

export interface ArtifactUpload {
  busy: boolean;
  failed: readonly FailedUpload[];
  /** `then` runs for each stored file and its refusal counts as the file's own */
  send(files: readonly File[], then?: (id: string) => Promise<unknown>): Promise<Uploaded<string>>;
  clear(): void;
}

export function useArtifactUpload(): ArtifactUpload {
  const { upload } = useArtifactActions();
  const [running, setRunning] = useState(0);
  const [failed, setFailed] = useState<readonly FailedUpload[]>([]);

  const one = async (file: File, then?: (id: string) => Promise<unknown>): Promise<string> => {
    const made = await upload.mutateAsync({
      body: {
        title: file.name,
        fileName: file.name,
        ...(file.type !== "" && { mime: file.type }),
        contentBase64: await toBase64(file),
      },
    });
    await then?.(made.id);
    return made.id;
  };

  return {
    busy: running > 0,
    failed,
    send: async (files, then) => {
      if (running === 0) setFailed([]);
      setRunning((count) => count + 1);
      const result = await uploadEach(files, (file) => one(file, then), artifactFileProblem);
      setFailed((current) => [...current, ...result.failed]);
      setRunning((count) => count - 1);
      return result;
    },
    clear: () => setFailed([]),
  };
}
