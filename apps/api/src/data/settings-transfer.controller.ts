import { AdminOnly, Audit, Endpoint, RequestContext } from "@mosaic/core";
import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  StreamableFile,
} from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { StepUp } from "../security/step-up.decorator.ts";
import { BotService } from "../telegram/bot.service.ts";
import { SETTINGS_ARCHIVE_LIMIT, SettingsTransfer } from "./settings-transfer.ts";

const ImportSettings = z
  .object({
    archive: z.string().min(1).max(SETTINGS_ARCHIVE_LIMIT),
    sourceKey: z.string().trim().min(1).max(128).optional(),
  })
  .meta({ id: "ImportSettingsArchive" });

const ImportedSettings = z.object({ written: z.number().int() }).meta({ id: "ImportedSettings" });

@AdminOnly()
@SessionOnly()
@Controller("data/settings")
export class SettingsTransferController {
  private readonly logger = new Logger(SettingsTransferController.name);

  constructor(
    private readonly transfer: SettingsTransfer,
    private readonly bot: BotService,
  ) {}

  @StepUp()
  @Audit({ action: "settings.archive.export", category: "data", resourceType: "settings" })
  @Post("export")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  @Header("Content-Disposition", 'attachment; filename="mosaicone-settings.mosaicsettings"')
  @Endpoint({
    operationId: "exportSettingsArchive",
    summary: "Download instance and account settings encrypted with the instance key",
    binary: { contentType: "application/octet-stream" },
    status: HttpStatus.OK,
  })
  async export(): Promise<StreamableFile> {
    const archive = await this.transfer.export(RequestContext.userId());
    return new StreamableFile(Buffer.from(archive), { type: "application/octet-stream" });
  }

  @StepUp()
  @Audit({ action: "settings.archive.import", category: "data", resourceType: "settings" })
  @Post("import")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  @Endpoint({
    operationId: "importSettingsArchive",
    summary: "Merge an encrypted settings archive and reseal its secrets under this instance key",
    response: ImportedSettings,
    status: HttpStatus.OK,
  })
  async import(@Body({ schema: ImportSettings }) body: z.output<typeof ImportSettings>) {
    const { written, telegramChanged } = await this.transfer.import(
      RequestContext.userId(),
      body.archive,
      body.sourceKey,
    );
    RequestContext.auditNote({ details: { written } });
    if (telegramChanged) {
      await this.bot
        .reload()
        .catch(() => this.logger.warn("Telegram reload failed after settings import"));
    }
    return { written };
  }
}
