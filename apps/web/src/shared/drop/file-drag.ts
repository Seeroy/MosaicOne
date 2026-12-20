/** Whether a drag brings files, as opposed to text or a link */
export function carriesFiles(types: ArrayLike<string> | undefined): boolean {
  return types !== undefined && Array.from(types).includes("Files");
}

export interface DroppedItem {
  readonly kind: string;
  getAsFile(): File | null;
  webkitGetAsEntry?(): { readonly isDirectory: boolean } | null;
}

export interface DroppedData {
  readonly items: ArrayLike<DroppedItem>;
  readonly files: ArrayLike<File>;
}

export interface Dropped {
  files: File[];
  folders: number;
}

/** Must run inside the drop event: the browser empties the transfer right after */
export function readDrop(data: DroppedData): Dropped {
  const items = Array.from(data.items).filter((item) => item.kind === "file");
  if (items.length === 0) return { files: Array.from(data.files), folders: 0 };
  const files: File[] = [];
  let folders = 0;
  for (const item of items) {
    // a folder also arrives as a file that cannot be read
    if (item.webkitGetAsEntry?.()?.isDirectory === true) {
      folders += 1;
      continue;
    }
    const file = item.getAsFile();
    if (file !== null) files.push(file);
  }
  return { files, folders };
}
