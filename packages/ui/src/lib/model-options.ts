// stored models of every connection plus entries made from what is typed

export interface ModelValue {
  providerId: string;
  model: string;
}

export interface ListedModel {
  id: string;
  vision?: boolean | undefined;
  webSearch?: boolean | undefined;
  reasoning?: boolean | null | undefined;
  /** made for what is being chosen: such models are never cut off */
  fit?: boolean | undefined;
}

export interface ModelGroup {
  providerId: string;
  label: string;
  models: readonly ListedModel[];
}

export interface ModelItem extends ModelValue {
  key: string;
  /** `none` clears the choice, `custom` is an id typed by hand */
  kind: "model" | "custom" | "none";
  vision?: boolean | undefined;
  webSearch?: boolean | undefined;
  reasoning?: boolean | undefined;
}

export interface ModelItemGroup {
  value: string;
  label: string;
  items: ModelItem[];
}

// a provider may list hundreds of models, the ones past the limit are found by search
const PER_GROUP = 60;
const OTHERS_AT_LEAST = 20;

// the fitting ones first and whole, and an id typed in full never falls past the cut
function shownModels(matched: readonly ListedModel[], query: string): ListedModel[] {
  const fitting = matched.filter((model) => model.fit);
  const others = matched
    .filter((model) => !model.fit)
    .toSorted((a, b) => Number(b.id === query) - Number(a.id === query));
  return [...fitting, ...others.slice(0, Math.max(PER_GROUP - fitting.length, OTHERS_AT_LEAST))];
}

/** Every word of the query must appear in the model id or the name of its connection */
export function matchesModel(query: string, model: string, provider: string): boolean {
  const haystack = `${provider} ${model}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

export function groupsFor(
  groups: readonly ModelGroup[],
  options: { query: string; noneLabel?: string | undefined },
): ModelItemGroup[] {
  const query = options.query.trim();
  const listed = groups.map((group): ModelItemGroup => {
    const matched = group.models.filter((model) => matchesModel(query, model.id, group.label));
    const items = shownModels(matched, query).map((model): ModelItem => ({
      key: `${group.providerId}:${model.id}`,
      kind: "model",
      providerId: group.providerId,
      model: model.id,
      vision: model.vision,
      webSearch: model.webSearch,
      reasoning: model.reasoning === true,
    }));
    // an id has no spaces, so only such a query can be one
    if (query !== "" && !/\s/.test(query) && !group.models.some((model) => model.id === query)) {
      items.push({
        key: `${group.providerId}:${query}`,
        kind: "custom",
        providerId: group.providerId,
        model: query,
      });
    }
    return { value: group.providerId, label: group.label, items };
  });
  const none: ModelItemGroup[] =
    options.noneLabel !== undefined && query === ""
      ? [
          {
            value: "none",
            label: "",
            items: [{ key: "none", kind: "none", providerId: "", model: options.noneLabel }],
          },
        ]
      : [];
  return [...none, ...listed.filter((group) => group.items.length > 0)];
}
