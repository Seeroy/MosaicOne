const SHELVES = ["all", "pinned", "tags", "archived"] as const;

export type Shelf = (typeof SHELVES)[number];

const PATHS = {
  all: "",
  pinned: "/pinned",
  tags: "/tags",
  archived: "/archive",
} as const satisfies Record<Shelf, string>;

/** The shelf a screen of the manifest shows; `/tags/:id` is the tags with a note open over them */
export function shelfOf(path: string): Shelf {
  const own = path.replace(/\/(:id)?$/, "");
  return SHELVES.find((shelf) => PATHS[shelf] === own) ?? "all";
}

export const addressOf = (shelf: Shelf): string => `/m/notes${PATHS[shelf]}`;
