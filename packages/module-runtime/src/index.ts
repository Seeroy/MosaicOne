export { CORE_VERSION } from "./core-version.ts";
export {
  installPackage,
  type InstallDeps,
  type InstallOptions,
  type InstalledModule,
  type Trust,
  uninstallPackage,
} from "./installer.ts";
export { type BuiltinUpgrade, upgradeBuiltins } from "./builtin-upgrade.ts";
export { InstallError, type InstallFailure } from "./install-error.ts";
export {
  type CreatedInstallRequest,
  createInstallRequest,
  INSTALL_REQUEST_LIFETIME_MS,
  INSTALL_REQUESTS_CHANNEL,
  InstallRequestNoticeSchema,
  publishInstallRequest,
  withdrawInstallRequest,
} from "./install-requests.ts";
export {
  grantHolds,
  grantScope,
  ModuleGrantErrors,
  OWNER_GRANTS,
  type OwnerGrant,
  requestedGrants,
} from "./owner-grants.ts";
export { isOfficial, type SignatureStatus } from "@mosaic/module-pack/signature";
export {
  describePermissions,
  type ManifestReview,
  PERMISSION_IDS,
  type PermissionGrant,
  type PermissionReview,
  reviewPermissions,
} from "./permissions.ts";
export { HostInstance } from "./host/host-instance.ts";
export type { HostSpawnOptions, HostStats } from "./host/host-process.ts";
export type {
  AutomationInfo,
  AutomationRun,
  CalendarLayerInfo,
  EntityCheck,
  EntityCommit,
  EntityEvaluation,
  EntityInfo,
  ModuleDescription,
  ModuleInstance,
  RenderedView,
  RouteInfo,
  SearchProviderInfo,
  ToolCallContext,
  ToolInfo,
  ViewInfo,
} from "./instance.ts";
export type { ArtifactsSink, ProviderSink, SchedulerSink } from "./ctx/options.ts";
export { CoreGateway, type CoreLink } from "./capabilities.ts";
export { type CoreServices } from "./gateway-services.ts";
export { grantsOf, type ModuleGrants } from "./grants.ts";
export { PermissionDenied } from "./permission-denied.ts";
export { type ModuleContribution, screensOf, slotsOf } from "./contributions.ts";
export type { IntakeTarget, ModuleRecord } from "./asks.ts";
export { publishUiChange, UI_CHANGES_CHANNEL, UiChangeSchema } from "./nest/ui-changes.ts";
export { createCoreServices } from "./core-services.ts";
export {
  type CarriedOut,
  draftErrorText,
  draftResult,
  draftRevision,
  saveDraftOnce,
  STALE_SAVING_MS,
  waitingDraft,
} from "./draft-save.ts";
export { createDraftTools, type DraftModules } from "./draft-tools.ts";
export { DRAFT_LIFETIME_MS, type DraftsSink, MAX_OPEN_DRAFTS } from "./drafts.ts";
export { CoreRpcClient, serveCoreRpc } from "./host/core-rpc.ts";
export { type ActiveModuleView, ModuleManager } from "./manager.ts";
export type { ManagerOptions } from "./manager/options.ts";
export { moduleDatabaseUrl, provisionSchema, schemaName } from "./module-db.ts";
export { measureModuleData, type MeasureDeps } from "./storage-measure.ts";
export { type ModulePackageContents, readPackage } from "./package-io.ts";
export { type ModuleChange, publishModuleChange } from "./nest/module-changes.ts";
export {
  manifestOf,
  ModulePackages,
  type OwnerGrantState,
  type PackageReview,
} from "./nest/module-packages.ts";
export { USER_SETTING } from "./rls/policies.ts";
export { queryAsUser } from "./rls/scoped-pool.ts";
export { type ForeignKey, foreignKeysOf, type TableRow, tablesOf } from "./rls/tables.ts";
export {
  isConfigurable,
  readSettingsForm,
  saveSettings,
  type SettingsReader,
} from "./settings-form.ts";
export {
  ModuleRuntimeModule,
  type ModuleRuntimeOptions,
  ModuleSync,
} from "./nest/module-runtime.module.ts";
export type { ModuleExport } from "./manager/gather.ts";
export type { ShareKind } from "./manager/shares.ts";
