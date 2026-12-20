import {
  HOME_CORE_SIZES,
  HOME_CORE_WIDGET_IDS,
  type HomeState,
  homeSideOf,
  layoutOf,
  paramFields,
} from "@mosaic/agent";
import { withCalendarViews } from "@mosaic/calendar";
import { type Database, InjectPrisma } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { Injectable } from "@nestjs/common";
import type { z } from "zod";
import type { HomeBoardSchema } from "./home.schemas.ts";

/** The main screen as the api describes it, one place for every route that answers with it */
@Injectable()
export class HomeBoards {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  board(state: HomeState): z.output<typeof HomeBoardSchema> {
    const side = homeSideOf(this.modules);
    const views = withCalendarViews(this.prisma, this.modules);
    return {
      wide: layoutOf(state, "wide", side),
      phone: layoutOf(state, "phone", side),
      standard: { wide: state.wide === null, phone: state.phone === null },
      own: state.own.map((widget) => ({
        ...widget,
        module: views.isCore?.(widget.view) === true ? null : (widget.view.split(".")[0] ?? null),
        fields: paramFields(views, widget.view, widget.params),
      })),
      built: state.built,
      pages: state.pages,
      core: HOME_CORE_WIDGET_IDS.map((id) => ({ id, ...HOME_CORE_SIZES[id] })),
    };
  }
}
