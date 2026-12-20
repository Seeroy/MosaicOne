import { AdminOnly, Audit, Endpoint, RequestContext } from "@mosaic/core";
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from "@nestjs/common";
import { z } from "zod";
import { SecurityService } from "./security.service.ts";
import { StepUp } from "./step-up.decorator.ts";
import { SessionOnly } from "../auth/token-scope.ts";
import { SecurityStatusSchema } from "./security.schemas.ts";

const SetupSchema = z
  .object({ secret: z.string(), otpauthUrl: z.string() })
  .meta({ id: "TotpSetup" });

const CodeBodySchema = z.object({ code: z.string().regex(/^\d{6}$/) }).meta({ id: "TotpCode" });

const EnabledSchema = z.object({ recoveryCodes: z.array(z.string()) }).meta({ id: "TotpEnabled" });

const StepUpBodySchema = z
  .object({
    code: z
      .string()
      .regex(/^\d{6}$/)
      .optional(),
    recoveryCode: z.string().min(8).max(20).optional(),
  })
  .refine((body) => (body.code === undefined) !== (body.recoveryCode === undefined), {
    message: "Send a code or a recovery code",
  })
  .meta({ id: "StepUpRequest" });

const StepUpSchema = z.object({ until: z.date() }).meta({ id: "StepUpResult" });

const EncryptionKeySchema = z
  .object({
    /** the environment variable that holds it */
    name: z.string(),
    value: z.string(),
  })
  .meta({ id: "EncryptionKey" });

export const ENCRYPTION_KEY = Symbol("ENCRYPTION_KEY");

@SessionOnly()
@Controller("security")
export class SecurityController {
  constructor(
    private readonly security: SecurityService,
    @Inject(ENCRYPTION_KEY) private readonly encryptionKey: string,
  ) {}

  @AdminOnly()
  @StepUp()
  @Audit({ action: "security.key.reveal", category: "security", resourceType: "encryption_key" })
  @Post("encryption-key")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  @Endpoint({
    operationId: "revealEncryptionKey",
    summary:
      "The key that seals provider keys and other secrets, to be saved outside the backups (needs a fresh code)",
    response: EncryptionKeySchema,
    status: HttpStatus.OK,
  })
  reveal(): z.output<typeof EncryptionKeySchema> {
    const name = "SECRETS_ENCRYPTION_KEY";
    RequestContext.auditNote({ resourceName: name });
    return { name, value: this.encryptionKey };
  }

  @Get("status")
  @Endpoint({
    operationId: "getSecurityStatus",
    summary: "Whether the second factor is on and whether dangerous actions are open now",
    response: SecurityStatusSchema,
  })
  status(): Promise<z.output<typeof SecurityStatusSchema>> {
    return this.security.status(RequestContext.userId(), RequestContext.sessionId());
  }

  @Audit({ skip: true })
  @Post("totp/setup")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "startTotpSetup",
    summary: "A new TOTP secret to scan; it counts only after a code confirms it",
    response: SetupSchema,
    status: HttpStatus.OK,
  })
  setup(): Promise<z.output<typeof SetupSchema>> {
    return this.security.startSetup(RequestContext.userId());
  }

  @Audit({ action: "security.totp.enable", category: "security", resourceType: "totp" })
  @Post("totp/enable")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "enableTotp",
    summary: "Turn the second factor on with a code; returns the recovery codes once",
    response: EnabledSchema,
    status: HttpStatus.OK,
  })
  async enable(
    @Body({ schema: CodeBodySchema }) body: z.output<typeof CodeBodySchema>,
  ): Promise<z.output<typeof EnabledSchema>> {
    const recoveryCodes = await this.security.enable(
      RequestContext.userId(),
      RequestContext.sessionId(),
      body.code,
    );
    return { recoveryCodes };
  }

  @Audit({ action: "security.step-up", category: "security", resourceType: "session" })
  @Post("step-up")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "stepUp",
    summary: "Open dangerous actions for ten minutes with a code or a recovery code",
    response: StepUpSchema,
    status: HttpStatus.OK,
  })
  async stepUp(
    @Body({ schema: StepUpBodySchema }) body: z.output<typeof StepUpBodySchema>,
  ): Promise<z.output<typeof StepUpSchema>> {
    RequestContext.auditNote({
      details: { method: body.code === undefined ? "recovery" : "totp" },
    });
    const until = await this.security.stepUp(
      RequestContext.userId(),
      RequestContext.sessionId(),
      body,
    );
    return { until };
  }

  @StepUp()
  @Audit({ action: "security.totp.disable", category: "security", resourceType: "totp" })
  @Delete("totp")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "disableTotp",
    summary: "Turn the second factor off (needs a fresh code)",
    status: HttpStatus.NO_CONTENT,
  })
  async disable(): Promise<void> {
    await this.security.disable(RequestContext.userId());
  }

  @StepUp()
  @Audit({ action: "security.recovery.regenerate", category: "security", resourceType: "totp" })
  @Post("recovery-codes")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "regenerateRecoveryCodes",
    summary: "Replace the recovery codes with new ones, shown once",
    response: EnabledSchema,
    status: HttpStatus.OK,
  })
  async regenerate(): Promise<z.output<typeof EnabledSchema>> {
    return { recoveryCodes: await this.security.regenerateRecoveryCodes(RequestContext.userId()) };
  }
}
