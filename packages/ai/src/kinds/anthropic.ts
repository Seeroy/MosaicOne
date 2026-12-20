import type { CoreProvider } from "../adapter.ts";
import type { ProviderOptions } from "../model-traits.ts";
import { messagesChat } from "../anthropic/chat.ts";
import type { MessagesAuth } from "../anthropic/client.ts";
import { guessMessagesModel, listMessagesModels } from "../anthropic/models.ts";
import { anthropicPrices } from "../catalog/anthropic.ts";

type MessagesKind = Pick<CoreProvider, "id" | "label" | "baseUrl" | "editableUrl" | "group"> &
  Partial<Pick<CoreProvider, "keysUrl" | "options" | "catalog">> & {
    auth(options: ProviderOptions): MessagesAuth;
  };

const messagesKind = ({ auth, ...kind }: MessagesKind): CoreProvider => ({
  ...kind,
  chat: messagesChat(auth),
  listModels: (connection) => listMessagesModels(connection, auth(connection.options)),
  guessModel: guessMessagesModel,
  // the transport turns a level into parameters itself, they depend on what the model can do
  thinking: { levels: ["off", "low", "medium", "high"], extras: () => ({}) },
  // the Messages API has no endpoint for speech or pictures
  unservedRoles: ["voice", "image", "tts"],
  audioFormats: [],
});

export const anthropic: CoreProvider = messagesKind({
  id: "anthropic",
  label: "Anthropic",
  group: "abroad",
  baseUrl: "https://api.anthropic.com",
  keysUrl: "https://platform.claude.com/keys/api-keys",
  editableUrl: false,
  catalog: { pricesFor: anthropicPrices },
  auth: () => "sdk",
});

/** Any endpoint that speaks the Messages API: the owner types the address, nobody knows its prices */
export const anthropicCompatible: CoreProvider = messagesKind({
  id: "anthropic-compatible",
  label: "Anthropic-compatible",
  group: "custom",
  baseUrl: null,
  editableUrl: true,
  options: [
    {
      key: "bearer",
      label: "Bearer token",
      hint: "send the key as Authorization: Bearer instead of x-api-key",
    },
  ],
  auth: (options) => (options["bearer"] ? "bearer" : "x-api-key"),
});
