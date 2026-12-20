/** A secret the module wrote for an owner; `revision` changes with every write */
export interface VaultEntry {
  value: string;
  revision: string;
}

/** gets the stored value and answers the one that replaces it; `signal` fires when its time is up */
export type VaultRenew = (current: string, signal: AbortSignal) => Promise<string>;

/** Secrets the module writes itself, per owner, sealed by the core; needs `permissions.vault` */
export interface ModuleVault {
  get(userId: string, name: string): Promise<VaultEntry | null>;
  /** stores the value whatever was there, a refresh going on meanwhile is discarded */
  set(userId: string, name: string, value: string): Promise<VaultEntry>;
  /** writes only over the given revision; null when somebody wrote in between or nothing is stored */
  replace(
    userId: string,
    name: string,
    revision: string,
    value: string,
  ): Promise<VaultEntry | null>;
  delete(userId: string, name: string): Promise<boolean>;
  /** names that start with `prefix`, in order, never the values */
  names(userId: string, prefix?: string): Promise<string[]>;
  /** replaces a rotating token once, however many processes ask; `renew` is skipped when it already changed */
  refresh(
    userId: string,
    name: string,
    revision: string,
    renew: VaultRenew,
  ): Promise<VaultEntry | null>;
}
