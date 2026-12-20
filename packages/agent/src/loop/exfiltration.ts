import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type { LoopParams } from "./params.ts";
import type { ToolSpec } from "../ports.ts";

/** Tools that send what the model wrote to a site; after a private read that is a way to carry the data out */
const NETWORK_TOOLS: ReadonlySet<string> = new Set([
  "web_fetch",
  "web_search",
  "feed_read",
  "source_search",
]);

/** Tools that touch nothing private, so calling them does not taint a run */
const NEUTRAL_TOOLS: ReadonlySet<string> = new Set(["get_help", "use_module"]);

/** The longest search text a tainted run may send out in one call */
const TAINTED_QUERY_CHARS = 100;
/** The most search text a tainted run may send out in all */
const TAINTED_QUERY_BUDGET = 600;
/** A feed named instead of addressed is looked up among the owner's own feeds */
const FEED_NAME = /^[^\s./:?#]{1,64}$/;

const URL_PATTERN = /https?:\/\/[^\s"'<>\\)\]}]+/g;

export interface Exfiltration {
  /** the run has read something private, so the network tools take only addresses it has already seen */
  tainted: boolean;
  /** addresses the owner typed or an earlier network tool returned, the only ones a tainted run may open */
  seen: Set<string>;
  /** search text sent out since the run is tainted */
  queryChars: number;
}

/** The address without its fragment, so the same page matches however it was written down */
function addressOf(raw: string): string | null {
  try {
    const url = new URL(raw.replace(/[.,;:!?]+$/, ""));
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

function addressesIn(text: string): string[] {
  return (text.match(URL_PATTERN) ?? []).flatMap((raw) => addressOf(raw) ?? []);
}

function textOfMessage(message: ChatCompletionMessageParam): string {
  if (message.role !== "user") return "";
  if (typeof message.content === "string") return message.content;
  return message.content.map((part) => (part.type === "text" ? part.text : "")).join("\n");
}

export function newExfiltration(params: LoopParams): Exfiltration {
  const seen = new Set<string>();
  for (const message of params.messages) {
    for (const address of addressesIn(textOfMessage(message))) seen.add(address);
  }
  // a job or a task has nobody to watch it, so it is careful from its first step
  return { tainted: params.draftOnly === true || params.task !== undefined, seen, queryChars: 0 };
}

const isNetworkTool = (spec: ToolSpec): boolean => NETWORK_TOOLS.has(spec.name);

function stringField(input: unknown, key: string): string {
  if (typeof input !== "object" || input === null) return "";
  const value: unknown = Reflect.get(input, key);
  return typeof value === "string" ? value : "";
}

const searchTextOf = (input: unknown): string =>
  `${stringField(input, "query")}${stringField(input, "source")}`;

/** Why a network call must not run now, or null when it may; the model reads the text and answers without the call */
export function exfiltrationRefusal(
  state: Exfiltration,
  spec: ToolSpec,
  input: unknown,
): string | null {
  if (!state.tainted || !isNetworkTool(spec)) return null;
  const why =
    "This run has read private data, so the web tools cannot send it out. Answer without this call";
  switch (spec.name) {
    case "web_fetch":
    case "feed_read": {
      const url = stringField(input, "url");
      const address = addressOf(url);
      if (address === null) {
        if (spec.name === "feed_read" && FEED_NAME.test(url)) return null;
        return `${why}: the address is not a link.`;
      }
      return state.seen.has(address)
        ? null
        : `${why}: only links the owner wrote or a search result, a feed or a page of this run gave can be opened.`;
    }
    default: {
      const text = searchTextOf(input);
      if (text.length > TAINTED_QUERY_CHARS)
        return `${why}: the search text must be short, up to ${TAINTED_QUERY_CHARS} characters.`;
      if (state.queryChars + text.length > TAINTED_QUERY_BUDGET)
        return `${why}: the limit of search text for this run is used up.`;
      return null;
    }
  }
}

/** Counts a network call that is about to run */
export function noteOutgoing(state: Exfiltration, spec: ToolSpec, input: unknown): void {
  if (!state.tainted || !isNetworkTool(spec)) return;
  if (spec.name === "web_fetch" || spec.name === "feed_read") return;
  state.queryChars += searchTextOf(input).length;
}

/** What a finished call changes: a network answer lends its links, anything private taints the run */
export function noteResult(state: Exfiltration, spec: ToolSpec, output: string): void {
  if (isNetworkTool(spec)) {
    for (const address of addressesIn(output)) state.seen.add(address);
    return;
  }
  // a write returns what the model itself wrote, only a read brings the owner's data into view
  if (spec.kind === "read" && !NEUTRAL_TOOLS.has(spec.name)) state.tainted = true;
}
