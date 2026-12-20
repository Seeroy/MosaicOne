/** every bound on declaring and computing a widget (ADR-0049) */
export const WIDGET_LIMITS = {
  sources: 4,
  blocks: 6,
  conditions: 5,
  /** numbers one operation of a formula takes */
  operands: 4,
  /** characters of the arguments of one call, as JSON */
  inputChars: 1000,
  /** characters of the whole definition, as JSON */
  definitionChars: 4000,
  /** characters of one answer of a tool */
  answerChars: 200_000,
  /** items a list may hold before it is too much to count over */
  rows: 500,
  listRows: 20,
  chartPoints: 31,
  textChars: 200,
  placeholders: 6,
  /** characters of the drawn schema, as JSON */
  nodeChars: 16_000,
  sourceTimeoutMs: 8000,
  /** a widget is never computed more often than this, whatever changed */
  floorMs: 15_000,
  /** the schedule of a widget, in minutes */
  minEveryMinutes: 5,
  maxEveryMinutes: 1440,
  defaultEveryMinutes: 15,
  titleChars: 80,
} as const;
