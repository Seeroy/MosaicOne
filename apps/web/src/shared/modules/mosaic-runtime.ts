"use client";

import * as ReactDomClient from "react-dom/client";
import * as ReactDom from "react-dom";
import * as ReactQuery from "@tanstack/react-query";
import * as React from "react";
import * as JsxRuntime from "react/jsx-runtime";
import * as ChartReadout from "@mosaic/ui/components/chart-readout";
import * as ChatMarkdown from "@mosaic/ui/components/chat/markdown";
import * as Disclosure from "@mosaic/ui/components/disclosure";
import * as EditorDialog from "@mosaic/ui/components/editor-dialog";
import * as EditorMark from "@mosaic/ui/components/editor-mark";
import * as ErrorNotice from "@mosaic/ui/components/error-notice";
import * as Icon from "@mosaic/ui/components/icon";
import * as Masonry from "@mosaic/ui/components/masonry";
import * as Page from "@mosaic/ui/components/page";
import * as Metric from "@mosaic/ui/components/metric";
import * as ModuleTile from "@mosaic/ui/components/module-tile";
import * as SchemaForm from "@mosaic/ui/components/schema-form";
import * as SearchField from "@mosaic/ui/components/search-field";
import * as Segmented from "@mosaic/ui/components/segmented";
import * as SelectField from "@mosaic/ui/components/select-field";
import * as Badge from "@mosaic/ui/components/ui/badge";
import * as Button from "@mosaic/ui/components/ui/button";
import * as Card from "@mosaic/ui/components/ui/card";
import * as Checkbox from "@mosaic/ui/components/ui/checkbox";
import * as Dialog from "@mosaic/ui/components/ui/dialog";
import * as DropdownMenu from "@mosaic/ui/components/ui/dropdown-menu";
import * as Input from "@mosaic/ui/components/ui/input";
import * as Progress from "@mosaic/ui/components/ui/progress";
import * as Switch from "@mosaic/ui/components/ui/switch";
import * as Tabs from "@mosaic/ui/components/ui/tabs";
import * as Textarea from "@mosaic/ui/components/ui/textarea";
import * as Toggle from "@mosaic/ui/components/ui/toggle";
import * as Tooltip from "@mosaic/ui/components/ui/tooltip";
import * as UiSchema from "@mosaic/ui/components/ui-schema/render";
import * as MovingList from "@mosaic/ui/components/moving-list";
import * as RollingNumber from "@mosaic/ui/components/rolling-number";
import * as Sortable from "@mosaic/ui/components/sortable";
import * as DateRangeField from "@mosaic/ui/components/date-range-field";
import * as NumberPlate from "@mosaic/ui/components/number-plate";
import * as PhotoHero from "@mosaic/ui/components/photo-hero";
import * as ProgressPill from "@mosaic/ui/components/progress-pill";
import * as SwipeRow from "@mosaic/ui/components/swipe-row";
import * as BigField from "@mosaic/ui/components/big-field";
import * as ChipRail from "@mosaic/ui/components/chip-rail";
import * as FieldGroup from "@mosaic/ui/components/field-group";
import * as FieldPair from "@mosaic/ui/components/field-pair";
import * as FormSheet from "@mosaic/ui/components/form-sheet";
import * as IconTile from "@mosaic/ui/components/icon-tile";
import * as ListCard from "@mosaic/ui/components/list-card";
import * as ListRow from "@mosaic/ui/components/list-row";
import * as NoteBox from "@mosaic/ui/components/note-box";
import * as SwitchLine from "@mosaic/ui/components/switch-line";
import * as Series from "@mosaic/ui/lib/series";
import * as Grow from "@mosaic/ui/lib/grow";
import * as ReadQr from "@mosaic/ui/lib/read-qr";
import * as Utils from "@mosaic/ui/lib/utils";
import * as Modals from "@mosaic/ui/modals";
import * as SdkFrontend from "@mosaic/sdk/frontend";
import { scopedModules } from "./scoped-modules";

/** The module-pack plugin rewrites bundle imports to this, so bundles carry no React copy */
const hostModules: Record<string, unknown> = {
  react: React,
  "react-dom": ReactDom,
  "react-dom/client": ReactDomClient,
  "react/jsx-runtime": JsxRuntime,
  // the app instance, so module queries use the app client
  "@tanstack/react-query": ReactQuery,
  "@mosaic/ui/components/chart-readout": ChartReadout,
  "@mosaic/ui/components/chat/markdown": ChatMarkdown,
  "@mosaic/ui/components/disclosure": Disclosure,
  "@mosaic/ui/components/editor-dialog": EditorDialog,
  "@mosaic/ui/components/editor-mark": EditorMark,
  "@mosaic/ui/components/error-notice": ErrorNotice,
  "@mosaic/ui/components/icon": Icon,
  "@mosaic/ui/components/masonry": Masonry,
  "@mosaic/ui/components/page": Page,
  "@mosaic/ui/components/metric": Metric,
  "@mosaic/ui/components/module-tile": ModuleTile,
  "@mosaic/ui/components/schema-form": SchemaForm,
  "@mosaic/ui/components/search-field": SearchField,
  "@mosaic/ui/components/segmented": Segmented,
  "@mosaic/ui/components/select-field": SelectField,
  "@mosaic/ui/components/ui/badge": Badge,
  "@mosaic/ui/components/ui/button": Button,
  "@mosaic/ui/components/ui/card": Card,
  "@mosaic/ui/components/ui/checkbox": Checkbox,
  "@mosaic/ui/components/ui/dialog": Dialog,
  "@mosaic/ui/components/ui/dropdown-menu": DropdownMenu,
  "@mosaic/ui/components/ui/input": Input,
  "@mosaic/ui/components/ui/progress": Progress,
  "@mosaic/ui/components/ui/switch": Switch,
  "@mosaic/ui/components/ui/tabs": Tabs,
  "@mosaic/ui/components/ui/textarea": Textarea,
  "@mosaic/ui/components/ui/toggle": Toggle,
  "@mosaic/ui/components/ui/tooltip": Tooltip,
  "@mosaic/ui/components/ui-schema/render": UiSchema,
  "@mosaic/ui/components/moving-list": MovingList,
  "@mosaic/ui/components/rolling-number": RollingNumber,
  "@mosaic/ui/components/sortable": Sortable,
  "@mosaic/ui/components/date-range-field": DateRangeField,
  "@mosaic/ui/components/number-plate": NumberPlate,
  "@mosaic/ui/components/photo-hero": PhotoHero,
  "@mosaic/ui/components/progress-pill": ProgressPill,
  "@mosaic/ui/components/swipe-row": SwipeRow,
  "@mosaic/ui/components/big-field": BigField,
  "@mosaic/ui/components/chip-rail": ChipRail,
  "@mosaic/ui/components/field-group": FieldGroup,
  "@mosaic/ui/components/field-pair": FieldPair,
  "@mosaic/ui/components/form-sheet": FormSheet,
  "@mosaic/ui/components/icon-tile": IconTile,
  "@mosaic/ui/components/list-card": ListCard,
  "@mosaic/ui/components/list-row": ListRow,
  "@mosaic/ui/components/note-box": NoteBox,
  "@mosaic/ui/components/switch-line": SwitchLine,
  "@mosaic/ui/lib/series": Series,
  "@mosaic/ui/lib/grow": Grow,
  "@mosaic/ui/lib/read-qr": ReadQr,
  "@mosaic/ui/lib/utils": Utils,
  "@mosaic/ui/modals": Modals,
  "@mosaic/sdk/frontend": SdkFrontend,
};

interface MosaicGlobal {
  modules: Record<string, unknown>;
  /** the libraries that are wrapped for the package asking, see `scopedModules` */
  scoped: (slug: string) => Record<string, unknown>;
}

declare global {
  interface Window {
    Mosaic?: MosaicGlobal;
  }
}

/** Bundles read `window.Mosaic.modules` on evaluation, so set it before the first import() */
export function installMosaicRuntime(): void {
  window.Mosaic ??= { modules: hostModules, scoped: scopedModules };
}
