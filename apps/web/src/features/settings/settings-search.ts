import type { SettingsPageKey } from "./sections.ts";

interface SettingsEntry {
  /** names the words of the entry in `settings.search.entries` */
  key: string;
  page: SettingsPageKey;
  /** the id of the element on the page */
  anchor?: string;
  query?: `?${string}`;
  administrator?: true;
}

/** Single settings the command palette finds by name; their pages it finds by itself */
export const SETTINGS_ENTRIES = [
  { key: "name", page: "account", anchor: "person-title" },
  { key: "language", page: "account", anchor: "profile-title" },
  { key: "timeZone", page: "account", anchor: "profile-title" },
  { key: "colorMode", page: "account", anchor: "profile-title" },
  { key: "totp", page: "security", anchor: "totp-title" },
  { key: "sessions", page: "security", anchor: "sessions-title" },
  { key: "export", page: "data", anchor: "export-title" },
  { key: "deleteData", page: "data", anchor: "delete-title" },
  { key: "deleteAccount", page: "data", anchor: "erase-title" },
  { key: "chatText", page: "appearance", anchor: "chat-text-title" },
  { key: "toasts", page: "appearance", anchor: "toast-place-title" },
  { key: "quietHours", page: "notifications", anchor: "quiet-title" },
  { key: "focus", page: "notifications", anchor: "focus" },
  { key: "push", page: "notifications", anchor: "push-title" },
  { key: "askBeforeWrite", page: "ai", anchor: "write" },
  { key: "plans", page: "ai", anchor: "write" },
  { key: "newConversation", page: "ai", anchor: "conversation" },
  { key: "voiceReplies", page: "ai", anchor: "voice-replies" },
  { key: "initiative", page: "ai", anchor: "initiative" },
  { key: "evening", page: "ai", anchor: "initiative" },
  { key: "searchSections", page: "ai", anchor: "search-sections" },
  { key: "thinking", page: "models" },
  { key: "spares", page: "models" },
  { key: "visionModel", page: "models", query: "?role=vision" },
  { key: "voiceModel", page: "models", query: "?role=voice" },
  { key: "imageModel", page: "models", query: "?role=image" },
  { key: "speechModel", page: "models", query: "?role=tts" },
  { key: "budget", page: "usage", anchor: "budget" },
  { key: "bot", page: "telegram", anchor: "bot-title", administrator: true },
  { key: "miniApp", page: "telegram", anchor: "miniapp-title", administrator: true },
  { key: "answerPrice", page: "telegram", anchor: "behaviour-title" },
  { key: "endpoint", page: "api-keys", anchor: "api-address" },
  { key: "registration", page: "users", anchor: "registration-title" },
  { key: "wizard", page: "about", anchor: "wizard", administrator: true },
] as const satisfies readonly SettingsEntry[];
