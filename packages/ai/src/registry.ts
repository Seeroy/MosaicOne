import { AppError } from "@mosaic/core";
import type { ProviderDefinition } from "@mosaic/sdk";
import {
  adapterFromDefinition,
  type CoreProvider,
  type ProviderAdapter,
  type ProviderGroup,
  type ProviderHooks,
} from "./adapter.ts";
import { AiErrors } from "./errors.ts";
import type { AiRole } from "./gateway.ts";
import { aiTunnel } from "./kinds/aitunnel.ts";
import { anthropic, anthropicCompatible } from "./kinds/anthropic.ts";
import { cloudRu } from "./kinds/cloudru.ts";
import { custom } from "./kinds/custom.ts";
import { deepSeek } from "./kinds/deepseek.ts";
import { gemini } from "./kinds/gemini.ts";
import { gptTunnel } from "./kinds/gptunnel.ts";
import { ollama } from "./kinds/ollama.ts";
import { openAi } from "./kinds/openai.ts";
import { openRouter } from "./kinds/openrouter.ts";
import { polza } from "./kinds/polza.ts";
import { proxyApi } from "./kinds/proxyapi.ts";
import type { ThinkingLevel } from "@mosaic/sdk";
import { speechKit } from "./kinds/speechkit.ts";
import { vseGpt } from "./kinds/vsegpt.ts";
import { yandex } from "./kinds/yandex.ts";

/** The providers the core ships. Others come from modules (ADR-0022) */
// within a group of the picker the kinds stand in this order
const CORE: readonly CoreProvider[] = [
  openAi,
  anthropic,
  gemini,
  deepSeek,
  openRouter,
  gptTunnel,
  polza,
  aiTunnel,
  proxyApi,
  vseGpt,
  cloudRu,
  yandex,
  speechKit,
  ollama,
  custom,
  anthropicCompatible,
];

export interface ProviderKindInfo {
  kind: string;
  label: string;
  baseUrl: string | null;
  editableUrl: boolean;
  keysUrl: string | null;
  options: Array<{ key: string; label: string; hint: string }>;
  /** strings the connection needs besides the key, all required */
  params: Array<{ key: string; label: string; hint: string }>;
  group: ProviderGroup;
  keyOptional: boolean;
  /** a connection may be let reach a local or private address */
  privateAddress: boolean;
  /** `core` or the slug of the module that contributed it */
  source: string;
  /** the reasoning levels the owner may pick; empty: the provider has no such setting */
  thinkingLevels: ThinkingLevel[];
  /** roles the kind cannot serve */
  unservedRoles: AiRole[];
}

interface Entry {
  adapter: ProviderAdapter;
  source: string;
}

/** api and worker each hold their own, module kinds come and go with their module */
export class ProviderRegistry {
  private readonly entries = new Map<string, Entry>();

  constructor() {
    for (const definition of CORE) {
      this.entries.set(definition.id, {
        adapter: adapterFromDefinition(definition),
        source: "core",
      });
    }
  }

  /** Returns the function that removes the provider again; ids must start with the module slug */
  register(definition: ProviderDefinition, owner: string, hooks?: ProviderHooks): () => void {
    const own = definition.id === owner || definition.id.startsWith(`${owner}.`);
    if (!own) throw new Error(`Provider ${definition.id} must be named after its module ${owner}`);
    if (CORE.some((core) => core.id === definition.id)) {
      throw new Error(`Provider ${definition.id} is a core provider and cannot be replaced`);
    }
    if (this.entries.has(definition.id))
      throw new Error(`Provider ${definition.id} is already registered`);
    // only a kind of the core may ask the owner to open a private address
    const adapter: ProviderAdapter = {
      ...adapterFromDefinition(definition, hooks),
      group: "other",
      privateAddress: false,
    };
    this.entries.set(definition.id, { adapter, source: owner });
    return () => {
      this.entries.delete(definition.id);
    };
  }

  has(kind: string): boolean {
    return this.entries.has(kind);
  }

  /** A kind whose module is gone or switched off is a typed error, not a crash */
  adapterFor(kind: string): ProviderAdapter {
    const entry = this.entries.get(kind);
    if (!entry) throw new AppError(AiErrors.AI_PROVIDER_KIND_UNAVAILABLE, { params: { kind } });
    return entry.adapter;
  }

  kinds(): ProviderKindInfo[] {
    return [...this.entries.values()].map(({ adapter, source }) => ({
      kind: adapter.id,
      label: adapter.label,
      baseUrl: adapter.baseUrl,
      editableUrl: adapter.editableUrl,
      keysUrl: adapter.keysUrl ?? null,
      options: adapter.options ?? [],
      params: (adapter.params ?? []).map(({ key, label, hint }) => ({ key, label, hint })),
      group: adapter.group,
      keyOptional: adapter.keyOptional ?? false,
      privateAddress: adapter.privateAddress ?? false,
      source,
      thinkingLevels: [...(adapter.thinking?.levels ?? [])],
      unservedRoles: [...(adapter.unservedRoles ?? [])],
    }));
  }
}
