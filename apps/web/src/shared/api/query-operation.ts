// the first key part of a generated query names the operation
export function operationOf([head]: readonly unknown[]): string | undefined {
  if (typeof head !== "object" || head === null || !("_id" in head)) return undefined;
  const { _id: operation } = head;
  return typeof operation === "string" ? operation : undefined;
}
