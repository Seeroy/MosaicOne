import {
  RelatedRecords,
  type ScreenProps,
  useModuleApi,
  useT,
  useToast,
} from "@mosaic/sdk/frontend";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { useCallback, useEffect, useState } from "react";
import { AddItem } from "./AddItem.tsx";
import { ItemRow } from "./ItemRow.tsx";
import { type Item, ItemListSchema, OkSchema } from "./items-api.ts";

/** The screen at `/m/template`; `/m/template/<id>` marks one thing */
export function TemplateScreen({ params }: Partial<ScreenProps>) {
  const t = useT();
  const api = useModuleApi();
  const toast = useToast();
  const [items, setItems] = useState<Item[] | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      setItems((await api.get("/items", ItemListSchema)).items);
    } catch (error: unknown) {
      toast.fail(error);
    }
  }, [api, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (work: () => Promise<unknown>): Promise<boolean> => {
    try {
      await work();
    } catch (error: unknown) {
      toast.fail(error);
      return false;
    }
    await load();
    return true;
  };

  // no "are you sure?": the line goes at once and "Undo" brings it back
  const remove = async (item: Item): Promise<void> => {
    const query = { id: item.id };
    if (!(await run(() => api.send("DELETE", "/item", OkSchema, { query })))) return;
    toast.show(t("deleted", { title: item.title }), {
      undo: () => void run(() => api.send("POST", "/item/restore", OkSchema, { query })),
    });
  };

  const opened = items?.find((item) => item.id === params?.["id"]);

  return (
    <Page>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {/* the step of the package in the tour of the hub lights this */}
      <div data-tour="template.add">
        <AddItem
          onAdd={(title) => run(() => api.send("POST", "/items", OkSchema, { body: { title } }))}
        />
      </div>
      {/* an address of a thing that is not there, or is not the owner's, says so */}
      {items !== null && params?.["id"] !== undefined && !opened && (
        <p role="alert" className="text-muted-foreground text-sm">
          {t("notFound")}
        </p>
      )}
      {items === null ? null : items.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label={t("title")}>
          {items.map((item) => (
            <li key={item.id}>
              <ItemRow
                item={item}
                linked={item.id === params?.["id"]}
                onRemove={() => void remove(item)}
              />
            </li>
          ))}
        </ul>
      )}
      {/* the card of the opened thing shows what it is linked to */}
      {opened && <RelatedRecords entity="item" id={opened.id} />}
    </Page>
  );
}
