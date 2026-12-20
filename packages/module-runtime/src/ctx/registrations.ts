import type {
  AutomationDefinition,
  BriefProvider,
  CalendarLayer,
  CommandDefinition,
  CounterProvider,
  DataExportProvider,
  ExpectationProvider,
  ExportHandler,
  FollowUp,
  HttpRoute,
  Intake,
  KnowledgeProvider,
  LinkableKind,
  MissingField,
  ModuleEventHandler,
  ProviderDefinition,
  SearchProvider,
  ShareDefinition,
  ToolDefinition,
  ViewDefinition,
} from "@mosaic/sdk";
import type { StoredEntity } from "./stored-entity.ts";

/** Everything a module registered in `activate` */
export interface Registrations {
  tools: Map<string, ToolDefinition>;
  routes: HttpRoute[];
  asks: {
    intakes: Map<string, Intake>;
    followUps: Map<string, FollowUp>;
    missing: Map<string, MissingField>;
    expectations: Map<string, ExpectationProvider>;
  };
  dataExports: Map<string, DataExportProvider>;
  briefProviders: BriefProvider[];
  counters: Array<{ section: string | undefined; provider: CounterProvider }>;
  layers: Map<string, CalendarLayer>;
  entities: Map<string, StoredEntity>;
  views: Map<string, ViewDefinition>;
  automations: Map<string, AutomationDefinition>;
  searchProviders: Map<string, SearchProvider>;
  knowledgeProviders: Map<string, KnowledgeProvider>;
  linkables: Map<string, LinkableKind>;
  shares: Map<string, ShareDefinition>;
  commands: Map<string, CommandDefinition>;
  hostProviders: Map<string, ProviderDefinition>;
  eventHandlers: Map<string, ModuleEventHandler[]>;
  exported: Map<string, ExportHandler>;
  /** what has to be taken back when the module stops */
  disposers: Array<() => void>;
}

export function createRegistrations(): Registrations {
  return {
    tools: new Map(),
    routes: [],
    asks: {
      intakes: new Map(),
      followUps: new Map(),
      missing: new Map(),
      expectations: new Map(),
    },
    dataExports: new Map(),
    briefProviders: [],
    counters: [],
    layers: new Map(),
    entities: new Map(),
    views: new Map(),
    automations: new Map(),
    searchProviders: new Map(),
    knowledgeProviders: new Map(),
    linkables: new Map(),
    shares: new Map(),
    commands: new Map(),
    hostProviders: new Map(),
    eventHandlers: new Map(),
    exported: new Map(),
    disposers: [],
  };
}

export function once<T>(registry: Map<string, T>, kind: string, key: string, value: T): void {
  if (registry.has(key)) throw new Error(`${kind} ${key} is registered twice`);
  registry.set(key, value);
}

export function registeredOf<T>(registry: ReadonlyMap<string, T>, kind: string, key: string): T {
  const value = registry.get(key);
  if (value === undefined) throw new Error(`Unknown ${kind} ${key}`);
  return value;
}
