// the order of keys must not matter: the value went through a database, a model or a client
export const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, inner: unknown) =>
    typeof inner === "object" && inner !== null && !Array.isArray(inner)
      ? Object.fromEntries(
          Object.entries(inner).toSorted(([left], [right]) => left.localeCompare(right)),
        )
      : inner,
  ) ?? "null";
