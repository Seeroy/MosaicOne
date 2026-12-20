import { ArtifactService } from "@mosaic/artifacts";
import { Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from "@nestjs/common";

const SWEEP_EVERY_MS = 60 * 60 * 1000;

/** ADR-0016 */
@Injectable()
export class ArtifactSweeper implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Artifacts");
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly artifacts: ArtifactService) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.sweep(), SWEEP_EVERY_MS);
    // a restart after a long stop catches up at once instead of waiting an hour
    void this.sweep();
  }

  private async sweep(): Promise<void> {
    try {
      const { purged, collapsed } = await this.artifacts.sweep();
      if (purged > 0 || collapsed > 0) {
        this.logger.log(`purged ${purged} from the trash, collapsed ${collapsed} old versions`);
      }
    } catch (error: unknown) {
      this.logger.error(`artifact sweep failed: ${String(error)}`);
    }
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
