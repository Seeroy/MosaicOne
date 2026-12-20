/** A file the owner sent in a chat, as a module may see it */
export interface ChatAttachment {
  /** the "attachment id" the model reads next to the file, so a tool can take it as input */
  id: string;
  name: string;
  mime: string;
  /** bytes */
  size: number;
  /** a path of the hub that serves the file to the owner's browser, for `<img src>` or a link */
  path: string;
}

/** The files of the owner's messages in the talk a tool was called from */
export interface ToolAttachments {
  /** newest first, at most twenty; `current` marks the files of the message being answered */
  list(): Promise<ReadonlyArray<ChatAttachment & { current: boolean }>>;
  /** lets the module read this file from now on, also at a draft confirmed days later */
  keep(id: string): Promise<ChatAttachment>;
}

export interface AttachmentContent extends ChatAttachment {
  bytes: Uint8Array;
}

/** Files the module kept from a chat; needs `permissions.attachments` */
export interface ModuleAttachments {
  /** null when the module never kept the file or the owner deleted it */
  get(userId: string, id: string): Promise<ChatAttachment | null>;
  read(userId: string, id: string): Promise<AttachmentContent | null>;
  /** gives the file up, the file itself stays with the owner; false when it was not kept */
  release(userId: string, id: string): Promise<boolean>;
}
