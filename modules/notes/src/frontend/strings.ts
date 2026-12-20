import { localeStrings } from "@mosaic/sdk/frontend";
import en from "../../locales/en.json";
import ru from "../../locales/ru.json";

export type Strings = typeof ru;

export const strings = localeStrings<Strings>(ru, en);
