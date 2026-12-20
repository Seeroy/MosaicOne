export type WidgetProblemCode =
  | "HOME_WIDGET_SOURCE_UNAVAILABLE"
  | "HOME_WIDGET_SOURCE_FAILED"
  | "AI_REFUSED_IN_WIDGET"
  | "HOME_WIDGET_TOO_SLOW"
  | "HOME_WIDGET_DATA_MISMATCH"
  | "HOME_WIDGET_DATA_TOO_LARGE";

/** Why a widget cannot be computed: the catalog code the owner reads and the details the model can act on */
export class WidgetProblem extends Error {
  readonly code: WidgetProblemCode;
  readonly params: Record<string, string>;

  constructor(code: WidgetProblemCode, params: Record<string, string>, detail: string) {
    super(detail);
    this.name = "WidgetProblem";
    this.code = code;
    this.params = params;
  }
}
