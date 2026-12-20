import { Global, Module } from "@nestjs/common";
import { SharingService } from "./sharing.service.ts";

/** global, so that the buttons of a notification can answer an offer without a second copy of the steps */
@Global()
@Module({ providers: [SharingService], exports: [SharingService] })
export class SharingModule {}
