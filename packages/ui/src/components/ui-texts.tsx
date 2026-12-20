"use client";

import { createContext, type ReactNode, useContext } from "react";

/** The few words the primitives say on their own; the app passes them in its language */
export interface UiTexts {
  close: string;
  cancel: string;
  confirm: string;
  delete: string;
  save: string;
  /** of an editor closed with changes in it */
  unsaved: string;
  stay: string;
  discard: string;
  copy: string;
  copied: string;
  /** of the menu behind a row */
  more: string;
  /** the two sides of a date range */
  from: string;
  to: string;
}

const UiTextsContext = createContext<UiTexts>({
  close: "Закрыть",
  cancel: "Отмена",
  confirm: "Подтвердить",
  delete: "Удалить",
  save: "Сохранить",
  unsaved: "Есть несохранённые изменения",
  stay: "Остаться",
  discard: "Отбросить",
  copy: "Скопировать",
  copied: "Скопировано",
  more: "Ещё действия",
  from: "С",
  to: "По",
});

export function UiTextsProvider({ texts, children }: { texts: UiTexts; children: ReactNode }) {
  return <UiTextsContext value={texts}>{children}</UiTextsContext>;
}

export const useUiTexts = (): UiTexts => useContext(UiTextsContext);
