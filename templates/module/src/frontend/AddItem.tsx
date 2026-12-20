import { useT } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Plus } from "@phosphor-icons/react";
import { type FormEvent, useState } from "react";

/** One line to add a thing; the field keeps the words until the hub has taken them */
export function AddItem({ onAdd }: { onAdd: (title: string) => Promise<boolean> }) {
  const t = useT();
  const [title, setTitle] = useState("");

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const words = title.trim();
    if (!words) return;
    void onAdd(words).then((added) => added && setTitle(""));
  };

  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={200}
        placeholder={t("addPlaceholder")}
        aria-label={t("addPlaceholder")}
      />
      <Button type="submit" variant="primary">
        <Plus weight="bold" aria-hidden="true" />
        {t("add")}
      </Button>
    </form>
  );
}
