export {
  type AdminAuditEntry,
  recordAdminAudit,
  type AuditChange,
  type AuditEntry,
  type AuditNote,
  type AuditSource,
  diffChanges,
  AUDIT_RETENTION_BOUNDS,
  auditRetention,
  type AuditRetention,
  chooseAuditRetention,
  purgeAudit,
  rememberDefaultRetention,
  recordAudit,
  subjectOf,
} from "./audit/audit.ts";
export { Audit, AuditInterceptor, type AuditOptions } from "./audit/audit.interceptor.ts";
export { AuditModule } from "./audit/audit.module.ts";
export { toJson } from "./db/json.ts";
export { isActiveAccount } from "./access/active-account.ts";
export { IS_PUBLIC, Public } from "./access/public.decorator.ts";
export { ADMIN_ONLY, AdminOnly } from "./access/admin-only.decorator.ts";
export {
  hiddenModules,
  loadModuleScope,
  moduleRefusal,
  type ModuleState,
  moduleStates,
  readModulesOff,
  setModuleSwitch,
} from "./access/module-access.ts";
export {
  type AccountLimits,
  AccountLimitsSchema,
  DEFAULT_LIMITS,
  LIMIT_BOUNDS,
  LIMIT_KEYS,
  LimitErrors,
  type LimitKey,
  MIB,
} from "./access/limits.ts";
export {
  type AccountRate,
  countAccountUse,
  type RateGate,
  type RateRefusal,
  takeAccountRate,
} from "./access/rates.ts";
export { slotsOfOne } from "./access/share.ts";
export {
  CORE_SPACE,
  type LiveShare,
  type LiveShareFilter,
  liveShares,
  ownerMayServe,
  type ShareLevel,
} from "./sharing/access.ts";
export {
  type EndedShares,
  endShares,
  peopleLosingAccess,
  tellOwnersWidened,
} from "./sharing/ending.ts";
export {
  ASSISTANT_CONFIRMED,
  ASSISTANT_READS,
  openingShares,
  PERSON_READS,
  PERSON_SHARES,
  type ShareOpening,
  type ShareSeen,
  shareOpening,
  withoutShares,
} from "./sharing/entry.ts";
export { ShareErrors } from "./sharing/errors.ts";
export { isMutedBy, mutedSenders, muteSender, unmuteSender } from "./sharing/mutes.ts";
export {
  accessOfShare,
  noteSharedWriters,
  openOfCore,
  receivedOfCore,
} from "./sharing/shared-open.ts";
export type { SharedAccess } from "./sharing/shared-scope.ts";
export {
  GRANT_WRITES_PER_MINUTE,
  recordSharedWrite,
  type SharedWrite,
  takeGrantWrite,
} from "./sharing/shared-write.ts";
export {
  acceptShare,
  declineShare,
  leaveShare,
  offerShare,
  revokeShare,
  setShareAssistant,
  setShareInBrief,
  setShareLevel,
  setShareNotifyOwner,
  type ShareDeps,
  type ShareOffer,
} from "./sharing/grants.ts";
export {
  ACCOUNT_NAME_FIELDS,
  accountLabel,
  accountName,
  cleanName,
  type NamedAccount,
  quotable,
} from "./sharing/names.ts";
export {
  sendShareNotice,
  SHARING_SCREEN,
  type NoticeRequest,
  type ShareNotice,
  type ShareSubject,
  type ShareWords,
} from "./sharing/notices.ts";
export type { SharingStore } from "./sharing/store.ts";
export { tellOwnerOfChange } from "./sharing/writes.ts";
export { type SharedRow, type ShareStep } from "./sharing/trail.ts";
export {
  readStorageUsage,
  requireFileSize,
  type RoomRequest,
  storageQuota,
  type StorageUsage,
  withStorageRoom,
} from "./access/storage.ts";
export {
  type AccountRights,
  AccountRightsSchema,
  DEFAULT_RIGHTS,
  DEFAULT_SHARED_CAP_RUB,
  DEFAULT_SHARED_CAP_TOKENS,
  MAX_SHARED_CAP_TOKENS,
  readLimits,
  type EffectiveRights,
  hasRight,
  MAX_SHARED_CAP_RUB,
  type ModulePolicy,
  ModulePolicySchema,
  parseRights,
  readRights,
  requireRight,
  RIGHT_SWITCHES,
  rightRefusal,
  RightsErrors,
  type RightSwitch,
  type SharedModel,
  SharedModelSchema,
} from "./access/rights.ts";
export {
  findAdministrator,
  isAdministrator,
  requireAdministrator,
} from "./access/administrator.ts";
export {
  readUserSetting,
  removeUserSetting,
  writeUserSetting,
  addUserSetting,
} from "./db/user-setting.ts";
export { loadEnv } from "./config/load-env.ts";
export { buildOpenApiDocument, type OpenApiInfo } from "./contract/build-openapi-document.ts";
export { configureHttpApp } from "./contract/configure-http-app.ts";
export { Endpoint, type EndpointContract } from "./contract/endpoint.decorator.ts";
export {
  RequestContext,
  type RequestContextStore,
  runAsSystem,
  runAsUser,
} from "./context/request-context.ts";
export { runForWidget, type WidgetRun, widgetRun } from "./context/widget-run.ts";
export { type Opened, SecretBox } from "./crypto/secret-box.ts";
export {
  AMBER,
  contrast,
  contrastWarnings,
  patchTheme,
  readableTheme,
  ThemePatchSchema,
  themeCss,
  type ThemePalette,
  type ThemeTokens,
  ThemeTokensSchema,
  type ThemeWarning,
  ThemeWarningSchema,
} from "./theme/theme.ts";
export { hashToken, newToken } from "./crypto/tokens.ts";
export { DbModule, InjectPrisma, PRISMA } from "./db/db.module.ts";
export { createScopedClient, type Database, type Transaction } from "./db/user-scope.ts";
export { isUniqueViolation } from "./db/unique-violation.ts";
export { EventBusModule } from "./events/event-bus.module.ts";
export {
  EventSubscriber,
  type EventSubscriberOptions,
  type HandlesEvents,
} from "./events/event-subscriber.decorator.ts";
export { OutboxRelay } from "./events/outbox-relay.ts";
export { type EventMeta, type OutboxWriter, recordEvent } from "./events/record-event.ts";
export { type RateLimit, RateLimiter, type RateLimitResult } from "./redis/rate-limiter.ts";
export { type Branded, brandedUuid, type UserId, UserIdSchema } from "./ids/branded-id.ts";
export { RedisModule } from "./redis/redis.module.ts";
export { InjectRedis, REDIS } from "./redis/redis.token.ts";
export {
  checkRedis,
  RedisConnectionError,
  type RedisConnectionOptions,
  type RedisProblemCode,
  redisConnectionOptions,
  redisProblemCode,
  redisTarget,
} from "./redis/redis-connection.ts";
export { AppError, type AppErrorOptions } from "./errors/app-error.ts";
export { fieldError } from "./errors/validation-error.ts";
export {
  CommonErrors,
  defineErrorCodes,
  type ErrorCode,
  type ErrorDefinition,
  registeredErrorCodes,
} from "./errors/error-catalog.ts";
export {
  type FieldError,
  FieldErrorSchema,
  type ProblemDetails,
  ProblemDetailsSchema,
  type ProblemTexts,
} from "./errors/problem-details.ts";
export {
  isProblem,
  ModuleProblem,
  ModuleProblemErrors,
  moduleProblemText,
} from "./errors/module-problem.ts";
export { purgeSessions } from "./auth/purge-sessions.ts";
export { DbLogger, type DbLoggerOptions, purgeLogs } from "./logging/db-logger.ts";
export { redact } from "./logging/redact.ts";
export { newTotpSecret, otpauthUrl, totpCode, totpStep, verifyTotp } from "./crypto/totp.ts";
