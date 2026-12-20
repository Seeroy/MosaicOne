/** An artifact as the chat sends it; the api decides which file stands for it */
export type ChatArtifact =
  | {
      kind: "ready";
      id: string;
      title: string;
      /** `page` runs only inside the hub, so a button that opens it there is preferred to the file */
      shape: "image" | "page" | "file";
      file: { fileName: string; mime: string; bytes: Uint8Array };
    }
  /** trashed meanwhile, as after "Undo" */
  | { kind: "gone" }
  /** `code` of the error catalog says why the file cannot be had */
  | { kind: "failed"; id: string; code: string };
