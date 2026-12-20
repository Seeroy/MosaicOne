// the two settings every connection handed to a module carries, both set each time so the pool leaves nothing over

/** the account the call works for, which the policies compare `user_id` with */
export const USER_SETTING = "mosaic.user_id";
/** empty, or the one grant opened for this connection (ADR-0079) */
export const SHARE_SETTING = "mosaic.share";

/** `on` only for a connection opened to write: a handle opened to read cannot change what it shows */
export const SHARE_WRITE_SETTING = "mosaic.share_write";

/** a uuid held in a setting, null while it is empty */
export const settingId = (name: string): string =>
  `NULLIF(current_setting('${name}', true), '')::uuid`;
