import { AllowedOrigins } from "./allowed-origins.ts";
import { SecretBox } from "@mosaic/core";
import { ENCRYPTION_KEY, SecurityController } from "../security/security.controller.ts";
import { SessionRevocations } from "./session-revocations.ts";
import { StreamSlots } from "../http/stream-slots.ts";
import { UiChangesHub } from "../modules/ui-changes-hub.ts";
import { ProfileService } from "../accounts/profile.service.ts";
import { RegistrationService } from "../accounts/registration.service.ts";
import { SignInRequests } from "./sign-in-requests.service.ts";
import { SecurityService } from "../security/security.service.ts";
import { type DynamicModule, Global, Module, type OnModuleInit } from "@nestjs/common";
import { AuthController } from "./auth.controller.ts";
import { AUTH_SECURE_COOKIE, AuthService, OWNER_TELEGRAM_ID } from "./auth.service.ts";

export interface AuthOptions {
  ownerTelegramId: bigint;
  /** PUBLIC_URL is https, so the session cookie gets the Secure flag */
  secureCookie: boolean;
  /** the key that seals the TOTP secret */
  secretsKey: string;
}

@Global()
@Module({})
export class AuthModule implements OnModuleInit {
  constructor(private readonly auth: AuthService) {}

  static forRoot(options: AuthOptions): DynamicModule {
    return {
      module: AuthModule,
      controllers: [AuthController, SecurityController],
      providers: [
        AuthService,
        SignInRequests,
        RegistrationService,
        ProfileService,
        SecurityService,
        SessionRevocations,
        StreamSlots,
        UiChangesHub,
        AllowedOrigins,
        { provide: ENCRYPTION_KEY, useValue: options.secretsKey },
        { provide: SecretBox, useFactory: () => new SecretBox(options.secretsKey) },
        { provide: OWNER_TELEGRAM_ID, useValue: options.ownerTelegramId },
        { provide: AUTH_SECURE_COOKIE, useValue: options.secureCookie },
      ],
      exports: [
        AuthService,
        SignInRequests,
        RegistrationService,
        ProfileService,
        SecurityService,
        SessionRevocations,
        StreamSlots,
        UiChangesHub,
        AllowedOrigins,
        AUTH_SECURE_COOKIE,
      ],
    };
  }

  async onModuleInit(): Promise<void> {
    await this.auth.appointOnStart();
  }
}
