/** Form fields the server may reject by name */
export type ProviderField =
  | "name"
  | "baseUrl"
  | "apiKey"
  | "allowPrivateAddress"
  | `params.${string}`;

export const trimmed = (params: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(params).map(([key, value]) => [key, value.trim()]));
