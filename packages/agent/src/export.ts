import { toLocale } from "@mosaic/i18n";
const AUTHORS = {
  ru: { user: "Я", assistant: "Агент", files: "Файлы" },
  en: { user: "Me", assistant: "Assistant", files: "Files" },
} as const;

export interface ExportedMessage {
  role: "user" | "assistant";
  text: string;
  createdAt: Date;
  /** names of the files attached to it */
  files: readonly string[];
}

/** A chat as a Markdown file, with times on the wall clock of the owner */
export function chatMarkdown(chat: {
  title: string;
  messages: readonly ExportedMessage[];
  locale: string;
  timeZone: string;
}): string {
  const authors = AUTHORS[toLocale(chat.locale)];
  const time = new Intl.DateTimeFormat(chat.locale === "en" ? "en-GB" : "ru-RU", {
    timeZone: chat.timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  });
  const body = chat.messages.map((message) =>
    [
      `## ${authors[message.role]} · ${time.format(message.createdAt)}`,
      message.files.length > 0 ? `${authors.files}: ${message.files.join(", ")}` : "",
      message.text,
    ]
      .filter(Boolean)
      .join("\n\n"),
  );
  return `${[`# ${chat.title.replaceAll("\n", " ")}`, ...body].join("\n\n")}\n`;
}
