const JOIN_PREFIX = "join_";

/** Whether the Mini App was opened by an invitation link; the api reads the code from the signed data itself */
export function isInvited(initData: string): boolean {
  return new URLSearchParams(initData).get("start_param")?.startsWith(JOIN_PREFIX) === true;
}
