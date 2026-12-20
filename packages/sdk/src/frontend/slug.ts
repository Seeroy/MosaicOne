import { createContext, useContext } from "react";

export const SlugContext = createContext<string | null>(null);

export function useSlug(hook: string): string {
  const slug = useContext(SlugContext);
  if (slug === null) throw new Error(`${hook} works only inside a module component`);
  return slug;
}
