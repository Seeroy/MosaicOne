import { z } from "zod";
import { Localized } from "./manifest-fields.ts";

/** a choice shown as it is, like a currency code, or a value with the words the owner reads */
const SettingOption = z.union([
  z.string().min(1),
  z.object({ value: z.string().min(1), label: Localized }),
]);
export type SettingOption = z.output<typeof SettingOption>;

export const optionValue = (option: SettingOption): string =>
  typeof option === "string" ? option : option.value;

const SettingBase = {
  key: z.string().regex(/^[a-z][A-Za-z0-9_]*$/, "a letter, then letters, digits and underscores"),
  label: Localized,
  /** whose value it is: each user's own, or one for the installation that only the administrator sets */
  scope: z.enum(["user", "instance"]).default("user"),
};

/** secrets are stored sealed and reach only the module */
export const SettingSchema = z.discriminatedUnion("type", [
  z.object({ ...SettingBase, type: z.literal("string"), default: z.string().optional() }),
  z.object({ ...SettingBase, type: z.literal("number"), default: z.number().optional() }),
  z.object({ ...SettingBase, type: z.literal("boolean"), default: z.boolean().optional() }),
  z.object({
    ...SettingBase,
    type: z.literal("time"),
    default: z
      .string()
      .regex(/^\d\d:\d\d$/)
      .optional(),
  }),
  z.object({ ...SettingBase, type: z.literal("cron"), default: z.string().optional() }),
  z.object({ ...SettingBase, type: z.literal("secret") }),
  z.object({
    ...SettingBase,
    type: z.literal("select"),
    options: z.array(SettingOption).min(1),
    default: z.string().optional(),
  }),
  z.object({
    ...SettingBase,
    type: z.literal("multiselect"),
    options: z.array(SettingOption).min(1),
    default: z.array(z.string()).optional(),
  }),
]);
export type Setting = z.output<typeof SettingSchema>;
