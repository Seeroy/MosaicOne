/** What an exported function gets: the owner and the module that asked */
export interface ExportCallContext {
  userId: string;
  /** the id of the calling module */
  caller: string;
  /** the owner's, as the core knows them: the caller cannot choose them */
  timeZone: string;
  locale: string;
}

export type ExportHandler = (args: unknown, ctx: ExportCallContext) => Promise<unknown> | unknown;
