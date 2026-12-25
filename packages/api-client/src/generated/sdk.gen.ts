// @ts-nocheck

import type { Client, ClientMeta, Options as Options2, RequestResult, TDataShape } from './client';
import { client } from './client.gen';
import { addArtifactVersionResponseTransformer, addJobFeedbackResponseTransformer, addMcpServerResponseTransformer, addOwnMcpServerResponseTransformer, addProjectFilesResponseTransformer, answerAskResponseTransformer, answerAskValueResponseTransformer, answerQuestionResponseTransformer, approveModuleInstallRequestResponseTransformer, blockAccountResponseTransformer, changeMcpServerResponseTransformer, changeOwnMcpServerResponseTransformer, changeSkillResponseTransformer, checkHubUpdateResponseTransformer, checkMcpServerResponseTransformer, checkOwnMcpServerResponseTransformer, checkTelegramResponseTransformer, clearTelegramStrangersResponseTransformer, confirmAskCardResponseTransformer, createAiProviderResponseTransformer, createApiTokenResponseTransformer, createArtifactResponseTransformer, createBackgroundTaskResponseTransformer, createCalendarEventResponseTransformer, createConversationResponseTransformer, createInviteResponseTransformer, createJobResponseTransformer, createLoginChallengeResponseTransformer, createModuleDraftResponseTransformer, createProjectResponseTransformer, createWebSourceResponseTransformer, decideAskResponseTransformer, decideModuleDraftResponseTransformer, decideToolCallResponseTransformer, disableModulePackageResponseTransformer, dropTelegramTokenResponseTransformer, enableModulePackageResponseTransformer, getAboutResponseTransformer, getAccountProfileResponseTransformer, getAccountResponseTransformer, getArtifactResponseTransformer, getAskResponseTransformer, getAuditEntryResponseTransformer, getAuditStorageResponseTransformer, getBackgroundTaskResponseTransformer, getCalendarEventResponseTransformer, getJobResponseTransformer, getJobRunResponseTransformer, getMemoryFileResponseTransformer, getModuleCallsResponseTransformer, getNotificationSettingsResponseTransformer, getPrivacyResponseTransformer, getProjectResponseTransformer, getPushStateResponseTransformer, getRunResponseTransformer, getSecurityStatusResponseTransformer, getTelegramConnectionResponseTransformer, getTelegramReachResponseTransformer, getUsageSummaryResponseTransformer, grantModulePermissionResponseTransformer, installModulePackageResponseTransformer, installModuleSourceResponseTransformer, installSkillResponseTransformer, listAccountsResponseTransformer, listAdminAuditResponseTransformer, listAiModelsResponseTransformer, listAiProvidersResponseTransformer, listApiTokensResponseTransformer, listArtifactsResponseTransformer, listArtifactVersionsResponseTransformer, listAsksResponseTransformer, listAuditResponseTransformer, listAutomationRunsResponseTransformer, listAutomationsResponseTransformer, listBackgroundTasksResponseTransformer, listCalendarEventsResponseTransformer, listConversationsResponseTransformer, listDataExportsResponseTransformer, listExtensionCallsResponseTransformer, listExtensionsResponseTransformer, listHomeDraftsResponseTransformer, listInvitesResponseTransformer, listJobRunsResponseTransformer, listJobsResponseTransformer, listLogsResponseTransformer, listMessagesResponseTransformer, listModuleDraftsResponseTransformer, listModuleInstallRequestsResponseTransformer, listModulePackagesResponseTransformer, listNotificationsResponseTransformer, listOwnMcpServersResponseTransformer, listPendingToolCallsResponseTransformer, listProjectsResponseTransformer, listQueuesResponseTransformer, listRunsResponseTransformer, listSessionsResponseTransformer, listSharedCalendarEventsResponseTransformer, listSharesGivenResponseTransformer, listSharesReceivedResponseTransformer, listTelegramStrangersResponseTransformer, listWebSourcesResponseTransformer, openProjectTopicResponseTransformer, pauseBackgroundTaskResponseTransformer, readHomePageDataResponseTransformer, readHomeWidgetResponseTransformer, reconnectTelegramResponseTransformer, recordAskFormResponseTransformer, refreshAiModelsResponseTransformer, requestDataExportResponseTransformer, restoreArtifactVersionResponseTransformer, restoreProjectResponseTransformer, resumeBackgroundTaskResponseTransformer, revokeModulePermissionResponseTransformer, runJobNowResponseTransformer, runModuleActionResponseTransformer, runNotificationActionResponseTransformer, runViewActionResponseTransformer, searchConversationsResponseTransformer, setAccountProfileResponseTransformer, setAiProviderLimitsResponseTransformer, setBackgroundTaskLevelResponseTransformer, setConversationConfirmationResponseTransformer, setNotificationFocusResponseTransformer, setNotificationSettingsResponseTransformer, setPrivacyResponseTransformer, setPrivacyThemeResponseTransformer, setTelegramMiniAppResponseTransformer, setTelegramMiniAppUrlResponseTransformer, setTelegramModeResponseTransformer, setTelegramTokenResponseTransformer, stepUpResponseTransformer, stopBackgroundTaskResponseTransformer, trustModulePackageResponseTransformer, unblockAccountResponseTransformer, undoModuleDraftResponseTransformer, undoToolCallResponseTransformer, updateAiProviderResponseTransformer, updateArtifactResponseTransformer, updateAuditStorageResponseTransformer, updateAutomationResponseTransformer, updateCalendarEventResponseTransformer, updateConversationResponseTransformer, updateJobResponseTransformer, updateMcpServerResponseTransformer, updateModuleDraftResponseTransformer, updateOwnMcpServerResponseTransformer, updateProjectResponseTransformer, updateSkillResponseTransformer, updateWebSourceResponseTransformer } from './transformers.gen';
import type { AcceptInvitationData, AcceptInvitationErrors, AcceptInvitationResponses, AcceptShareData, AcceptShareErrors, AcceptShareResponses, ActivateThemeData, ActivateThemeErrors, ActivateThemeResponses, AddArtifactVersionData, AddArtifactVersionErrors, AddArtifactVersionResponses, AddJobFeedbackData, AddJobFeedbackErrors, AddJobFeedbackResponses, AddMcpServerData, AddMcpServerErrors, AddMcpServerResponses, AddOwnMcpServerData, AddOwnMcpServerErrors, AddOwnMcpServerResponses, AddProjectFilesData, AddProjectFilesErrors, AddProjectFilesResponses, AllowHomePageData, AllowHomePageErrors, AllowHomePageResponses, AnswerAskData, AnswerAskErrors, AnswerAskResponses, AnswerAskValueData, AnswerAskValueErrors, AnswerAskValueResponses, AnswerQuestionData, AnswerQuestionErrors, AnswerQuestionResponses, ApproveModuleInstallRequestData, ApproveModuleInstallRequestErrors, ApproveModuleInstallRequestResponses, AskSearchData, AskSearchErrors, AskSearchResponses, AuthorizeMcpServerData, AuthorizeMcpServerErrors, AuthorizeMcpServerResponses, AuthorizeOwnMcpServerData, AuthorizeOwnMcpServerErrors, AuthorizeOwnMcpServerResponses, BlockAccountData, BlockAccountErrors, BlockAccountResponses, BulkArtifactsData, BulkArtifactsErrors, BulkArtifactsResponses, CancelSearchQuestionData, CancelSearchQuestionErrors, CancelSearchQuestionResponses, ChangeCalendarLayerItemData, ChangeCalendarLayerItemErrors, ChangeCalendarLayerItemResponses, ChangeMcpServerData, ChangeMcpServerErrors, ChangeMcpServerResponses, ChangeOwnMcpServerData, ChangeOwnMcpServerErrors, ChangeOwnMcpServerResponses, ChangeSkillData, ChangeSkillErrors, ChangeSkillResponses, CheckHubUpdateData, CheckHubUpdateErrors, CheckHubUpdateResponses, CheckInvitationData, CheckInvitationErrors, CheckInvitationResponses, CheckMcpServerData, CheckMcpServerErrors, CheckMcpServerResponses, CheckModuleCatalogData, CheckModuleCatalogErrors, CheckModuleCatalogResponses, CheckOwnMcpServerData, CheckOwnMcpServerErrors, CheckOwnMcpServerResponses, CheckTelegramData, CheckTelegramErrors, CheckTelegramMiniAppData, CheckTelegramMiniAppErrors, CheckTelegramMiniAppResponses, CheckTelegramResponses, ClearPageStorageData, ClearPageStorageErrors, ClearPageStorageResponses, ClearTelegramStrangersData, ClearTelegramStrangersErrors, ClearTelegramStrangersResponses, CompleteCalendarLayerItemData, CompleteCalendarLayerItemErrors, CompleteCalendarLayerItemResponses, CompleteMcpAuthorizationData, CompleteMcpAuthorizationErrors, CompleteOnboardingData, CompleteOnboardingErrors, CompleteOnboardingResponses, CompleteOwnMcpAuthorizationData, CompleteOwnMcpAuthorizationErrors, CompleteWelcomeData, CompleteWelcomeErrors, CompleteWelcomeResponses, ConfirmAskCardData, ConfirmAskCardErrors, ConfirmAskCardResponses, ContinueConversationPartData, ContinueConversationPartErrors, ContinueConversationPartResponses, CreateAiProviderData, CreateAiProviderErrors, CreateAiProviderResponses, CreateApiTokenData, CreateApiTokenErrors, CreateApiTokenResponses, CreateArtifactData, CreateArtifactErrors, CreateArtifactResponses, CreateBackgroundTaskData, CreateBackgroundTaskErrors, CreateBackgroundTaskResponses, CreateCalendarData, CreateCalendarErrors, CreateCalendarEventData, CreateCalendarEventErrors, CreateCalendarEventResponses, CreateCalendarResponses, CreateConversationData, CreateConversationErrors, CreateConversationResponses, CreateInviteData, CreateInviteErrors, CreateInviteResponses, CreateJobData, CreateJobErrors, CreateJobResponses, CreateLoginChallengeData, CreateLoginChallengeErrors, CreateLoginChallengeResponses, CreateModuleDraftData, CreateModuleDraftErrors, CreateModuleDraftResponses, CreateProjectData, CreateProjectErrors, CreateProjectResponses, CreateRecordLinkData, CreateRecordLinkErrors, CreateRecordLinkResponses, CreateRightsProfileData, CreateRightsProfileErrors, CreateRightsProfileResponses, CreateSharedCalendarEventData, CreateSharedCalendarEventErrors, CreateSharedCalendarEventResponses, CreateThemeData, CreateThemeErrors, CreateThemeResponses, CreateWebSourceData, CreateWebSourceErrors, CreateWebSourceResponses, DecideAskData, DecideAskErrors, DecideAskResponses, DecideModuleDraftData, DecideModuleDraftErrors, DecideModuleDraftResponses, DecideToolCallData, DecideToolCallErrors, DecideToolCallResponses, DeclineModuleInstallRequestData, DeclineModuleInstallRequestErrors, DeclineModuleInstallRequestResponses, DeclineShareData, DeclineShareErrors, DeclineShareResponses, DeleteAccountData, DeleteAccountErrors, DeleteAccountResponses, DeleteAiProviderData, DeleteAiProviderErrors, DeleteAiProviderResponses, DeleteCalendarData, DeleteCalendarErrors, DeleteCalendarEventData, DeleteCalendarEventErrors, DeleteCalendarEventResponses, DeleteCalendarResponses, DeleteDataData, DeleteDataErrors, DeleteDataResponses, DeleteJobData, DeleteJobErrors, DeleteJobResponses, DeleteMemoryFileData, DeleteMemoryFileErrors, DeleteMemoryFileResponses, DeleteOwnAccountData, DeleteOwnAccountErrors, DeleteOwnAccountResponses, DeleteProjectData, DeleteProjectErrors, DeleteProjectResponses, DeleteRecordLinkData, DeleteRecordLinkErrors, DeleteRecordLinkResponses, DeleteRightsProfileData, DeleteRightsProfileErrors, DeleteRightsProfileResponses, DeleteSharedCalendarEventData, DeleteSharedCalendarEventErrors, DeleteSharedCalendarEventResponses, DeleteThemeData, DeleteThemeErrors, DeleteThemeResponses, DeleteWebSourceData, DeleteWebSourceErrors, DeleteWebSourceResponses, DisableModulePackageData, DisableModulePackageErrors, DisableModulePackageResponses, DisableTotpData, DisableTotpErrors, DisableTotpResponses, DiscardModuleSourceData, DiscardModuleSourceErrors, DiscardModuleSourceResponses, DismissConversationPlanData, DismissConversationPlanErrors, DismissConversationPlanResponses, DownloadArtifactArchiveData, DownloadArtifactArchiveErrors, DownloadArtifactArchiveResponses, DownloadArtifactData, DownloadArtifactErrors, DownloadArtifactResponses, DownloadCatalogPackageData, DownloadCatalogPackageErrors, DownloadCatalogPackageResponses, DownloadDataExportData, DownloadDataExportErrors, DownloadDataExportResponses, DropTelegramTokenData, DropTelegramTokenErrors, DropTelegramTokenResponses, EmptyArtifactTrashData, EmptyArtifactTrashErrors, EmptyArtifactTrashResponses, EnableModulePackageData, EnableModulePackageErrors, EnableModulePackageResponses, EnableTotpData, EnableTotpErrors, EnableTotpResponses, EndOtherSessionsData, EndOtherSessionsErrors, EndOtherSessionsResponses, EndSessionData, EndSessionErrors, EndSessionResponses, ExportArtifactData, ExportArtifactErrors, ExportArtifactResponses, ExportAuditData, ExportAuditErrors, ExportAuditResponses, ExportConversationData, ExportConversationErrors, ExportConversationResponses, ExportSettingsArchiveData, ExportSettingsArchiveErrors, ExportSettingsArchiveResponses, FindLinkCandidatesData, FindLinkCandidatesErrors, FindLinkCandidatesResponses, FinishTourData, FinishTourErrors, FinishTourResponses, GetAboutData, GetAboutErrors, GetAboutResponses, GetAccountData, GetAccountErrors, GetAccountProfileData, GetAccountProfileErrors, GetAccountProfileResponses, GetAccountResponses, GetActiveThemeStyleData, GetActiveThemeStyleErrors, GetActiveThemeStyleResponses, GetAiSharedData, GetAiSharedErrors, GetAiSharedResponses, GetAiStatusData, GetAiStatusErrors, GetAiStatusResponses, GetArtifactData, GetArtifactErrors, GetArtifactResponses, GetArtifactUsageData, GetArtifactUsageErrors, GetArtifactUsageResponses, GetAskData, GetAskErrors, GetAskResponses, GetAskSettingsData, GetAskSettingsErrors, GetAskSettingsResponses, GetAuditEntryData, GetAuditEntryErrors, GetAuditEntryResponses, GetAuditStorageData, GetAuditStorageErrors, GetAuditStorageResponses, GetAvatarData, GetAvatarErrors, GetAvatarResponses, GetBackgroundTaskData, GetBackgroundTaskErrors, GetBackgroundTaskResponses, GetBudgetData, GetBudgetErrors, GetBudgetResponses, GetCalendarEventData, GetCalendarEventErrors, GetCalendarEventResponses, GetCalendarSettingsData, GetCalendarSettingsErrors, GetCalendarSettingsResponses, GetCaptureOptionsData, GetCaptureOptionsErrors, GetCaptureOptionsResponses, GetChatTextData, GetChatTextErrors, GetChatTextResponses, GetConfirmationSettingsData, GetConfirmationSettingsErrors, GetConfirmationSettingsResponses, GetConversationContextData, GetConversationContextErrors, GetConversationContextResponses, GetConversationPartSettingsData, GetConversationPartSettingsErrors, GetConversationPartSettingsResponses, GetConversationPlanData, GetConversationPlanErrors, GetConversationPlanResponses, GetCurrentSessionData, GetCurrentSessionErrors, GetCurrentSessionResponses, GetFontFileData, GetFontFileErrors, GetFontFileResponses, GetHomeLayoutData, GetHomeLayoutErrors, GetHomeLayoutResponses, GetHomePageData, GetHomePageErrors, GetHomePageResponses, GetJobData, GetJobErrors, GetJobResponses, GetJobRunData, GetJobRunErrors, GetJobRunResponses, GetMainConversationData, GetMainConversationErrors, GetMainConversationResponses, GetMemoryChangeData, GetMemoryChangeErrors, GetMemoryChangeResponses, GetMemoryFileData, GetMemoryFileErrors, GetMemoryFileResponses, GetMobileNavigationData, GetMobileNavigationErrors, GetMobileNavigationResponses, GetModuleCallsData, GetModuleCallsErrors, GetModuleCallsResponses, GetModuleCatalogData, GetModuleCatalogErrors, GetModuleCatalogResponses, GetModuleMessagesData, GetModuleMessagesErrors, GetModuleMessagesResponses, GetModuleSettingsData, GetModuleSettingsErrors, GetModuleSettingsResponses, GetModuleSourceFilesData, GetModuleSourceFilesErrors, GetModuleSourceFilesResponses, GetMyRightsData, GetMyRightsErrors, GetMyRightsResponses, GetNotificationSettingsData, GetNotificationSettingsErrors, GetNotificationSettingsResponses, GetOnboardingData, GetOnboardingErrors, GetOnboardingResponses, GetPrivacyData, GetPrivacyErrors, GetPrivacyResponses, GetProfileData, GetProfileErrors, GetProfileResponses, GetProjectData, GetProjectErrors, GetProjectResponses, GetPushStateData, GetPushStateErrors, GetPushStateResponses, GetRegistrationData, GetRegistrationErrors, GetRegistrationResponses, GetRunData, GetRunErrors, GetRunResponses, GetSearchAnswerData, GetSearchAnswerErrors, GetSearchAnswerResponses, GetSearchAskStatusData, GetSearchAskStatusErrors, GetSearchAskStatusResponses, GetSecurityStatusData, GetSecurityStatusErrors, GetSecurityStatusResponses, GetSharedCalendarEventData, GetSharedCalendarEventErrors, GetSharedCalendarEventResponses, GetSystemInfoData, GetSystemInfoErrors, GetSystemInfoResponses, GetTelegramConnectionData, GetTelegramConnectionErrors, GetTelegramConnectionResponses, GetTelegramProfileData, GetTelegramProfileErrors, GetTelegramProfileResponses, GetTelegramReachData, GetTelegramReachErrors, GetTelegramReachResponses, GetTelegramSettingsData, GetTelegramSettingsErrors, GetTelegramSettingsResponses, GetTourData, GetTourErrors, GetTourResponses, GetUpdatesData, GetUpdatesErrors, GetUpdatesResponses, GetUsageBreakdownData, GetUsageBreakdownErrors, GetUsageBreakdownResponses, GetUsageSummaryData, GetUsageSummaryErrors, GetUsageSummaryResponses, GetUsageTargetsData, GetUsageTargetsErrors, GetUsageTargetsResponses, GetUsageTopData, GetUsageTopErrors, GetUsageTopResponses, GetVoiceRepliesData, GetVoiceRepliesErrors, GetVoiceRepliesResponses, GetWelcomeData, GetWelcomeErrors, GetWelcomeResponses, GrantModulePermissionData, GrantModulePermissionErrors, GrantModulePermissionResponses, ImportSettingsArchiveData, ImportSettingsArchiveErrors, ImportSettingsArchiveResponses, InstallModulePackageData, InstallModulePackageErrors, InstallModulePackageResponses, InstallModuleSourceData, InstallModuleSourceErrors, InstallModuleSourceResponses, InstallSkillData, InstallSkillErrors, InstallSkillResponses, LeaveShareData, LeaveShareErrors, LeaveShareResponses, ListAccountsData, ListAccountsErrors, ListAccountsResponses, ListAdminAuditData, ListAdminAuditErrors, ListAdminAuditResponses, ListAiBalancesData, ListAiBalancesErrors, ListAiBalancesResponses, ListAiModelsData, ListAiModelsErrors, ListAiModelsResponses, ListAiProviderKindsData, ListAiProviderKindsErrors, ListAiProviderKindsResponses, ListAiProvidersData, ListAiProvidersErrors, ListAiProvidersResponses, ListAiRolesData, ListAiRolesErrors, ListAiRolesResponses, ListApiTokensData, ListApiTokenSectionsData, ListApiTokenSectionsErrors, ListApiTokenSectionsResponses, ListApiTokensErrors, ListApiTokensResponses, ListArtifactOriginsData, ListArtifactOriginsErrors, ListArtifactOriginsResponses, ListArtifactsData, ListArtifactsErrors, ListArtifactsResponses, ListArtifactVersionsData, ListArtifactVersionsErrors, ListArtifactVersionsResponses, ListAsksData, ListAsksErrors, ListAsksResponses, ListAuditData, ListAuditErrors, ListAuditResponses, ListAutomationRunsData, ListAutomationRunsErrors, ListAutomationRunsResponses, ListAutomationsData, ListAutomationsErrors, ListAutomationsResponses, ListBackgroundTasksData, ListBackgroundTasksErrors, ListBackgroundTasksResponses, ListCalendarEventsData, ListCalendarEventsErrors, ListCalendarEventsResponses, ListCalendarLayerItemsData, ListCalendarLayerItemsErrors, ListCalendarLayerItemsResponses, ListCalendarLayersData, ListCalendarLayersErrors, ListCalendarLayersResponses, ListCalendarsData, ListCalendarsErrors, ListCalendarsResponses, ListConversationsData, ListConversationsErrors, ListConversationsResponses, ListDataExportsData, ListDataExportsErrors, ListDataExportsResponses, ListExtensionCallsData, ListExtensionCallsErrors, ListExtensionCallsResponses, ListExtensionsData, ListExtensionsErrors, ListExtensionsResponses, ListHomeDraftsData, ListHomeDraftsErrors, ListHomeDraftsResponses, ListInvitesData, ListInvitesErrors, ListInvitesResponses, ListJobRunsData, ListJobRunsErrors, ListJobRunsResponses, ListJobsData, ListJobsErrors, ListJobsResponses, ListJobTemplatesData, ListJobTemplatesErrors, ListJobTemplatesResponses, ListLogsData, ListLogsErrors, ListLogsResponses, ListMemoryFilesData, ListMemoryFilesErrors, ListMemoryFilesResponses, ListMessagesData, ListMessagesErrors, ListMessagesResponses, ListModuleCommandsData, ListModuleCommandsErrors, ListModuleCommandsResponses, ListModuleCountersData, ListModuleCountersErrors, ListModuleCountersResponses, ListModuleDraftsData, ListModuleDraftsErrors, ListModuleDraftsResponses, ListModuleInstallRequestsData, ListModuleInstallRequestsErrors, ListModuleInstallRequestsResponses, ListModulePackagesData, ListModulePackagesErrors, ListModulePackagesResponses, ListModuleRegistryData, ListModuleRegistryErrors, ListModuleRegistryResponses, ListModuleSourcesData, ListModuleSourcesErrors, ListModuleSourcesResponses, ListMutedShareSendersData, ListMutedShareSendersErrors, ListMutedShareSendersResponses, ListMyModulesData, ListMyModulesErrors, ListMyModulesResponses, ListNotificationsData, ListNotificationsErrors, ListNotificationsResponses, ListOwnMcpServersData, ListOwnMcpServersErrors, ListOwnMcpServersResponses, ListPendingToolCallsData, ListPendingToolCallsErrors, ListPendingToolCallsResponses, ListProjectsData, ListProjectsErrors, ListProjectsResponses, ListQueuesData, ListQueuesErrors, ListQueuesResponses, ListRecordLinksData, ListRecordLinksErrors, ListRecordLinksResponses, ListRightsProfilesData, ListRightsProfilesErrors, ListRightsProfilesResponses, ListRunsData, ListRunsErrors, ListRunsResponses, ListSearchSectionsData, ListSearchSectionsErrors, ListSearchSectionsResponses, ListSessionsData, ListSessionsErrors, ListSessionsResponses, ListSharedCalendarEventsData, ListSharedCalendarEventsErrors, ListSharedCalendarEventsResponses, ListSharedCalendarsData, ListSharedCalendarsErrors, ListSharedCalendarsResponses, ListSharePeopleData, ListSharePeopleErrors, ListSharePeopleResponses, ListSharesGivenData, ListSharesGivenErrors, ListSharesGivenResponses, ListSharesReceivedData, ListSharesReceivedErrors, ListSharesReceivedResponses, ListTelegramStrangersData, ListTelegramStrangersErrors, ListTelegramStrangersResponses, ListThemesData, ListThemesErrors, ListThemesResponses, ListWebSourcesData, ListWebSourcesErrors, ListWebSourcesResponses, LogoutData, LogoutErrors, LogoutResponses, MarkAllNotificationsReadData, MarkAllNotificationsReadErrors, MarkAllNotificationsReadResponses, MarkConversationReadData, MarkConversationReadErrors, MarkConversationReadResponses, MarkNotificationReadData, MarkNotificationReadErrors, MarkNotificationReadResponses, MuteShareSenderData, MuteShareSenderErrors, MuteShareSenderResponses, OfferShareData, OfferShareErrors, OfferShareResponses, OpenProjectTopicData, OpenProjectTopicErrors, OpenProjectTopicResponses, PassTourStepData, PassTourStepErrors, PassTourStepResponses, PauseBackgroundTaskData, PauseBackgroundTaskErrors, PauseBackgroundTaskResponses, PinHomePageData, PinHomePageErrors, PinHomePageResponses, PinHomeWidgetData, PinHomeWidgetErrors, PinHomeWidgetResponses, PollLoginChallengeData, PollLoginChallengeErrors, PollLoginChallengeResponses, PreviewReportData, PreviewReportErrors, PreviewReportResponses, ReadHomePageDataData, ReadHomePageDataErrors, ReadHomePageDataResponses, ReadHomeWidgetData, ReadHomeWidgetErrors, ReadHomeWidgetResponses, ReadPageStorageData, ReadPageStorageErrors, ReadPageStorageResponses, ReconnectTelegramData, ReconnectTelegramErrors, ReconnectTelegramResponses, RecordAskFormData, RecordAskFormErrors, RecordAskFormResponses, RefreshAiModelsData, RefreshAiModelsErrors, RefreshAiModelsResponses, RegenerateAnswerData, RegenerateAnswerErrors, RegenerateAnswerResponses, RegenerateRecoveryCodesData, RegenerateRecoveryCodesErrors, RegenerateRecoveryCodesResponses, RejoinConversationPartData, RejoinConversationPartErrors, RejoinConversationPartResponses, RemoveMcpServerData, RemoveMcpServerErrors, RemoveMcpServerResponses, RemoveModulePackageData, RemoveModulePackageErrors, RemoveModulePackageResponses, RemoveModulePackageWithDataData, RemoveModulePackageWithDataErrors, RemoveModulePackageWithDataResponses, RemoveNotificationData, RemoveNotificationErrors, RemoveNotificationResponses, RemoveOwnMcpServerData, RemoveOwnMcpServerErrors, RemoveOwnMcpServerResponses, RemovePageStorageData, RemovePageStorageErrors, RemovePageStorageResponses, RemoveProjectFileData, RemoveProjectFileErrors, RemoveProjectFileResponses, RemovePushSubscriptionData, RemovePushSubscriptionErrors, RemovePushSubscriptionResponses, RemoveSkillData, RemoveSkillErrors, RemoveSkillResponses, RenderHomeWidgetData, RenderHomeWidgetErrors, RenderHomeWidgetResponses, RenderModuleViewData, RenderModuleViewErrors, RenderModuleViewResponses, RequestDataExportData, RequestDataExportErrors, RequestDataExportResponses, RestartOnboardingData, RestartOnboardingErrors, RestartOnboardingResponses, RestartTourData, RestartTourErrors, RestartTourResponses, RestoreArtifactVersionData, RestoreArtifactVersionErrors, RestoreArtifactVersionResponses, RestoreMemoryVersionData, RestoreMemoryVersionErrors, RestoreMemoryVersionResponses, RestoreProjectData, RestoreProjectErrors, RestoreProjectResponses, ResumeBackgroundTaskData, ResumeBackgroundTaskErrors, ResumeBackgroundTaskResponses, RevealEncryptionKeyData, RevealEncryptionKeyErrors, RevealEncryptionKeyResponses, ReviewModulePackageData, ReviewModulePackageErrors, ReviewModulePackageResponses, RevokeApiTokenData, RevokeApiTokenErrors, RevokeApiTokenResponses, RevokeHomePageData, RevokeHomePageErrors, RevokeHomePageResponses, RevokeInviteData, RevokeInviteErrors, RevokeInviteResponses, RevokeModulePermissionData, RevokeModulePermissionErrors, RevokeModulePermissionResponses, RevokeShareData, RevokeShareErrors, RevokeShareResponses, RunJobNowData, RunJobNowErrors, RunJobNowResponses, RunModuleActionData, RunModuleActionErrors, RunModuleActionResponses, RunModuleAutomationData, RunModuleAutomationErrors, RunModuleAutomationResponses, RunModuleCommandData, RunModuleCommandErrors, RunModuleCommandResponses, RunNotificationActionData, RunNotificationActionErrors, RunNotificationActionResponses, RunViewActionData, RunViewActionErrors, RunViewActionResponses, SaveCaptureData, SaveCaptureErrors, SaveCaptureResponses, SaveModuleSettingsData, SaveModuleSettingsErrors, SaveModuleSettingsResponses, SearchConversationsData, SearchConversationsErrors, SearchConversationsResponses, SearchData, SearchErrors, SearchFontsData, SearchFontsErrors, SearchFontsResponses, SearchMcpRegistryData, SearchMcpRegistryErrors, SearchMcpRegistryResponses, SearchOwnMcpRegistryData, SearchOwnMcpRegistryErrors, SearchOwnMcpRegistryResponses, SearchResponses, SearchSkillCatalogData, SearchSkillCatalogErrors, SearchSkillCatalogResponses, SendMessageData, SendMessageErrors, SendMessageResponses, SetAccountProfileData, SetAccountProfileErrors, SetAccountProfileResponses, SetAccountRightsData, SetAccountRightsErrors, SetAccountRightsResponses, SetAiEnabledData, SetAiEnabledErrors, SetAiEnabledResponses, SetAiProviderLimitsData, SetAiProviderLimitsErrors, SetAiProviderLimitsResponses, SetAiRoleData, SetAiRoleErrors, SetAiRoleResponses, SetAskSettingsData, SetAskSettingsErrors, SetAskSettingsResponses, SetBackgroundTaskLevelData, SetBackgroundTaskLevelErrors, SetBackgroundTaskLevelResponses, SetBudgetData, SetBudgetErrors, SetBudgetResponses, SetChatTextData, SetChatTextErrors, SetChatTextResponses, SetConfirmationSettingsData, SetConfirmationSettingsErrors, SetConfirmationSettingsResponses, SetConversationConfirmationData, SetConversationConfirmationErrors, SetConversationConfirmationResponses, SetConversationPartSettingsData, SetConversationPartSettingsErrors, SetConversationPartSettingsResponses, SetMobileNavigationData, SetMobileNavigationErrors, SetMobileNavigationResponses, SetNotificationFocusData, SetNotificationFocusErrors, SetNotificationFocusResponses, SetNotificationSettingsData, SetNotificationSettingsErrors, SetNotificationSettingsResponses, SetOnboardingStepData, SetOnboardingStepErrors, SetOnboardingStepResponses, SetPrivacyData, SetPrivacyErrors, SetPrivacyResponses, SetPrivacyThemeData, SetPrivacyThemeErrors, SetPrivacyThemeResponses, SetProfileData, SetProfileErrors, SetProfileResponses, SetRegistrationData, SetRegistrationErrors, SetRegistrationResponses, SetSearchSectionsData, SetSearchSectionsErrors, SetSearchSectionsResponses, SetShareAssistantData, SetShareAssistantErrors, SetShareAssistantResponses, SetShareInBriefData, SetShareInBriefErrors, SetShareInBriefResponses, SetShareLevelData, SetShareLevelErrors, SetShareLevelResponses, SetShareNotifyOwnerData, SetShareNotifyOwnerErrors, SetShareNotifyOwnerResponses, SetSpendingLimitData, SetSpendingLimitErrors, SetSpendingLimitResponses, SetTelegramMiniAppData, SetTelegramMiniAppErrors, SetTelegramMiniAppResponses, SetTelegramMiniAppUrlData, SetTelegramMiniAppUrlErrors, SetTelegramMiniAppUrlResponses, SetTelegramModeData, SetTelegramModeErrors, SetTelegramModeResponses, SetTelegramSettingsData, SetTelegramSettingsErrors, SetTelegramSettingsResponses, SetTelegramTokenData, SetTelegramTokenErrors, SetTelegramTokenResponses, SetVoiceRepliesData, SetVoiceRepliesErrors, SetVoiceRepliesResponses, SetWelcomeStepData, SetWelcomeStepErrors, SetWelcomeStepResponses, SignInFromMiniAppData, SignInFromMiniAppErrors, SignInFromMiniAppResponses, StartConversationPartData, StartConversationPartErrors, StartConversationPartResponses, StartTotpSetupData, StartTotpSetupErrors, StartTotpSetupResponses, StepUpData, StepUpErrors, StepUpResponses, StopBackgroundTaskData, StopBackgroundTaskErrors, StopBackgroundTaskResponses, StopRunData, StopRunErrors, StopRunResponses, SubscribePushData, SubscribePushErrors, SubscribePushResponses, SwitchMyModuleData, SwitchMyModuleErrors, SwitchMyModuleResponses, TranscribeVoiceData, TranscribeVoiceErrors, TranscribeVoiceResponses, TrustModulePackageData, TrustModulePackageErrors, TrustModulePackageResponses, UnblockAccountData, UnblockAccountErrors, UnblockAccountResponses, UndoModuleDraftData, UndoModuleDraftErrors, UndoModuleDraftResponses, UndoToolCallData, UndoToolCallErrors, UndoToolCallResponses, UnlinkProjectTopicData, UnlinkProjectTopicErrors, UnlinkProjectTopicResponses, UnmuteShareSenderData, UnmuteShareSenderErrors, UnmuteShareSenderResponses, UpdateAiProviderData, UpdateAiProviderErrors, UpdateAiProviderResponses, UpdateArtifactData, UpdateArtifactErrors, UpdateArtifactResponses, UpdateAuditStorageData, UpdateAuditStorageErrors, UpdateAuditStorageResponses, UpdateAutomationData, UpdateAutomationErrors, UpdateAutomationResponses, UpdateCalendarData, UpdateCalendarErrors, UpdateCalendarEventData, UpdateCalendarEventErrors, UpdateCalendarEventResponses, UpdateCalendarResponses, UpdateCalendarSettingsData, UpdateCalendarSettingsErrors, UpdateCalendarSettingsResponses, UpdateConversationData, UpdateConversationErrors, UpdateConversationResponses, UpdateHomeLayoutData, UpdateHomeLayoutErrors, UpdateHomeLayoutResponses, UpdateHomeWidgetData, UpdateHomeWidgetErrors, UpdateHomeWidgetResponses, UpdateJobData, UpdateJobErrors, UpdateJobResponses, UpdateMcpServerData, UpdateMcpServerErrors, UpdateMcpServerResponses, UpdateModuleDraftData, UpdateModuleDraftErrors, UpdateModuleDraftResponses, UpdateOwnMcpServerData, UpdateOwnMcpServerErrors, UpdateOwnMcpServerResponses, UpdateProjectData, UpdateProjectErrors, UpdateProjectResponses, UpdateRightsProfileData, UpdateRightsProfileErrors, UpdateRightsProfileResponses, UpdateSharedCalendarEventData, UpdateSharedCalendarEventErrors, UpdateSharedCalendarEventResponses, UpdateSkillData, UpdateSkillErrors, UpdateSkillResponses, UpdateThemeData, UpdateThemeErrors, UpdateThemeResponses, UpdateWebSourceData, UpdateWebSourceErrors, UpdateWebSourceResponses, UploadAttachmentData, UploadAttachmentErrors, UploadAttachmentResponses, WriteMemoryFileData, WriteMemoryFileErrors, WriteMemoryFileResponses, WritePageStorageData, WritePageStorageErrors, WritePageStorageResponses } from './types.gen';

export type Options<TData extends TDataShape = TDataShape, ThrowOnError extends boolean = boolean, TResponse = unknown> = Options2<TData, ThrowOnError, TResponse> & {
    /**
     * You can provide a client instance returned by `createClient()` instead of
     * individual options. This might be also useful if you want to implement a
     * custom client.
     */
    client?: Client;
    /**
     * You can pass arbitrary values through the `meta` object. This can be
     * used to access values that aren't defined as part of the SDK function.
     */
    meta?: keyof ClientMeta extends never ? Record<string, unknown> : ClientMeta;
};

/**
 * Name and version of this instance
 */
export const getSystemInfo = <ThrowOnError extends boolean = false>(options?: Options<GetSystemInfoData, ThrowOnError>): RequestResult<GetSystemInfoResponses, GetSystemInfoErrors, ThrowOnError> => (options?.client ?? client).get<GetSystemInfoResponses, GetSystemInfoErrors, ThrowOnError>({ url: '/api/system/info', ...options });

/**
 * Installed modules and what each is to this account
 */
export const listMyModules = <ThrowOnError extends boolean = false>(options?: Options<ListMyModulesData, ThrowOnError>): RequestResult<ListMyModulesResponses, ListMyModulesErrors, ThrowOnError> => (options?.client ?? client).get<ListMyModulesResponses, ListMyModulesErrors, ThrowOnError>({ url: '/api/modules/mine', ...options });

/**
 * Switch a module on or off for this account alone
 */
export const switchMyModule = <ThrowOnError extends boolean = false>(options: Options<SwitchMyModuleData, ThrowOnError>): RequestResult<SwitchMyModuleResponses, SwitchMyModuleErrors, ThrowOnError> => (options.client ?? client).put<SwitchMyModuleResponses, SwitchMyModuleErrors, ThrowOnError>({
    url: '/api/modules/mine/{slug}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Active modules with their frontend entry points
 */
export const listModuleRegistry = <ThrowOnError extends boolean = false>(options?: Options<ListModuleRegistryData, ThrowOnError>): RequestResult<ListModuleRegistryResponses, ListModuleRegistryErrors, ThrowOnError> => (options?.client ?? client).get<ListModuleRegistryResponses, ListModuleRegistryErrors, ThrowOnError>({ url: '/api/modules/registry', ...options });

/**
 * What waits for the owner in each module (overdue, unanswered), for the menu
 */
export const listModuleCounters = <ThrowOnError extends boolean = false>(options?: Options<ListModuleCountersData, ThrowOnError>): RequestResult<ListModuleCountersResponses, ListModuleCountersErrors, ThrowOnError> => (options?.client ?? client).get<ListModuleCountersResponses, ListModuleCountersErrors, ThrowOnError>({ url: '/api/modules/counters', ...options });

/**
 * Installed packages with trust level, signature, permissions, status and last error
 */
export const listModulePackages = <ThrowOnError extends boolean = false>(options?: Options<ListModulePackagesData, ThrowOnError>): RequestResult<ListModulePackagesResponses, ListModulePackagesErrors, ThrowOnError> => (options?.client ?? client).get<ListModulePackagesResponses, ListModulePackagesErrors, ThrowOnError>({
    responseTransformer: listModulePackagesResponseTransformer,
    url: '/api/modules/packages',
    ...options
});

/**
 * Install a package from a .mosaicmod file, or update an installed one
 *
 * A new package runs isolated; an update keeps the current trust level. A package without a valid signature is refused until `confirmUnsigned` is true, an update that asks for new rights until `confirmPermissions` is true.
 */
export const installModulePackage = <ThrowOnError extends boolean = false>(options: Options<InstallModulePackageData, ThrowOnError>): RequestResult<InstallModulePackageResponses, InstallModulePackageErrors, ThrowOnError> => (options.client ?? client).post<InstallModulePackageResponses, InstallModulePackageErrors, ThrowOnError>({
    responseTransformer: installModulePackageResponseTransformer,
    url: '/api/modules/packages',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * What installing a package file would ask of the owner: rights against the installed version, signature and needed modules; nothing is installed
 */
export const reviewModulePackage = <ThrowOnError extends boolean = false>(options: Options<ReviewModulePackageData, ThrowOnError>): RequestResult<ReviewModulePackageResponses, ReviewModulePackageErrors, ThrowOnError> => (options.client ?? client).post<ReviewModulePackageResponses, ReviewModulePackageErrors, ThrowOnError>({
    url: '/api/modules/packages/review',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Switch a package on
 */
export const enableModulePackage = <ThrowOnError extends boolean = false>(options: Options<EnableModulePackageData, ThrowOnError>): RequestResult<EnableModulePackageResponses, EnableModulePackageErrors, ThrowOnError> => (options.client ?? client).post<EnableModulePackageResponses, EnableModulePackageErrors, ThrowOnError>({
    responseTransformer: enableModulePackageResponseTransformer,
    url: '/api/modules/packages/{slug}/enable',
    ...options
});

/**
 * Switch a package off; its data stays
 */
export const disableModulePackage = <ThrowOnError extends boolean = false>(options: Options<DisableModulePackageData, ThrowOnError>): RequestResult<DisableModulePackageResponses, DisableModulePackageErrors, ThrowOnError> => (options.client ?? client).post<DisableModulePackageResponses, DisableModulePackageErrors, ThrowOnError>({
    responseTransformer: disableModulePackageResponseTransformer,
    url: '/api/modules/packages/{slug}/disable',
    ...options
});

/**
 * Promote an isolated package to trusted: its backend then runs inside the hub
 *
 * A package without a valid signature is refused until `confirmUnsigned` is true. With a bot the answer says `confirmation: telegram` and the package changes once the owner confirms there (10 minutes).
 */
export const trustModulePackage = <ThrowOnError extends boolean = false>(options: Options<TrustModulePackageData, ThrowOnError>): RequestResult<TrustModulePackageResponses, TrustModulePackageErrors, ThrowOnError> => (options.client ?? client).post<TrustModulePackageResponses, TrustModulePackageErrors, ThrowOnError>({
    responseTransformer: trustModulePackageResponseTransformer,
    url: '/api/modules/packages/{slug}/trust',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Take a right back from an isolated package; its very next call is refused
 */
export const revokeModulePermission = <ThrowOnError extends boolean = false>(options: Options<RevokeModulePermissionData, ThrowOnError>): RequestResult<RevokeModulePermissionResponses, RevokeModulePermissionErrors, ThrowOnError> => (options.client ?? client).delete<RevokeModulePermissionResponses, RevokeModulePermissionErrors, ThrowOnError>({
    responseTransformer: revokeModulePermissionResponseTransformer,
    url: '/api/modules/packages/{slug}/grants/{grant}',
    ...options
});

/**
 * Allow an isolated package a right it declares: the artifact library or an AI provider
 *
 * Takes effect on the next call, without a reinstall. For `aiProvider` the key of every connection of the module's provider is then sent to the hosts the package lists.
 */
export const grantModulePermission = <ThrowOnError extends boolean = false>(options: Options<GrantModulePermissionData, ThrowOnError>): RequestResult<GrantModulePermissionResponses, GrantModulePermissionErrors, ThrowOnError> => (options.client ?? client).put<GrantModulePermissionResponses, GrantModulePermissionErrors, ThrowOnError>({
    responseTransformer: grantModulePermissionResponseTransformer,
    url: '/api/modules/packages/{slug}/grants/{grant}',
    ...options
});

/**
 * Remove a package and its files; its data in schema mod_<slug> stays
 */
export const removeModulePackage = <ThrowOnError extends boolean = false>(options: Options<RemoveModulePackageData, ThrowOnError>): RequestResult<RemoveModulePackageResponses, RemoveModulePackageErrors, ThrowOnError> => (options.client ?? client).delete<RemoveModulePackageResponses, RemoveModulePackageErrors, ThrowOnError>({ url: '/api/modules/packages/{slug}', ...options });

/**
 * Remove a package, its files and its data: the schema mod_<slug> is dropped
 */
export const removeModulePackageWithData = <ThrowOnError extends boolean = false>(options: Options<RemoveModulePackageWithDataData, ThrowOnError>): RequestResult<RemoveModulePackageWithDataResponses, RemoveModulePackageWithDataErrors, ThrowOnError> => (options.client ?? client).delete<RemoveModulePackageWithDataResponses, RemoveModulePackageWithDataErrors, ThrowOnError>({ url: '/api/modules/packages/{slug}/data', ...options });

/**
 * Modules the agent wrote and built, with the rights each build asks for
 */
export const listModuleSources = <ThrowOnError extends boolean = false>(options?: Options<ListModuleSourcesData, ThrowOnError>): RequestResult<ListModuleSourcesResponses, ListModuleSourcesErrors, ThrowOnError> => (options?.client ?? client).get<ListModuleSourcesResponses, ListModuleSourcesErrors, ThrowOnError>({ url: '/api/studio/modules', ...options });

/**
 * The sources of a module the agent wrote, to be read before installing
 */
export const getModuleSourceFiles = <ThrowOnError extends boolean = false>(options: Options<GetModuleSourceFilesData, ThrowOnError>): RequestResult<GetModuleSourceFilesResponses, GetModuleSourceFilesErrors, ThrowOnError> => (options.client ?? client).get<GetModuleSourceFilesResponses, GetModuleSourceFilesErrors, ThrowOnError>({ url: '/api/studio/modules/{name}/files', ...options });

/**
 * Install the build of a module the agent wrote; it always runs isolated
 *
 * `sha256` is the build the owner reviewed: when the draft was built again since, the answer is a conflict.
 */
export const installModuleSource = <ThrowOnError extends boolean = false>(options: Options<InstallModuleSourceData, ThrowOnError>): RequestResult<InstallModuleSourceResponses, InstallModuleSourceErrors, ThrowOnError> => (options.client ?? client).post<InstallModuleSourceResponses, InstallModuleSourceErrors, ThrowOnError>({
    responseTransformer: installModuleSourceResponseTransformer,
    url: '/api/studio/modules/{name}/install',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Delete the sources and builds of a module the agent wrote; an installed one stays
 */
export const discardModuleSource = <ThrowOnError extends boolean = false>(options: Options<DiscardModuleSourceData, ThrowOnError>): RequestResult<DiscardModuleSourceResponses, DiscardModuleSourceErrors, ThrowOnError> => (options.client ?? client).delete<DiscardModuleSourceResponses, DiscardModuleSourceErrors, ThrowOnError>({ url: '/api/studio/modules/{name}', ...options });

/**
 * The settings form of a module; secrets only say whether they are set
 */
export const getModuleSettings = <ThrowOnError extends boolean = false>(options: Options<GetModuleSettingsData, ThrowOnError>): RequestResult<GetModuleSettingsResponses, GetModuleSettingsErrors, ThrowOnError> => (options.client ?? client).get<GetModuleSettingsResponses, GetModuleSettingsErrors, ThrowOnError>({ url: '/api/modules/packages/{slug}/settings', ...options });

/**
 * Save settings and secrets of a module; nothing is written unless every value fits
 */
export const saveModuleSettings = <ThrowOnError extends boolean = false>(options: Options<SaveModuleSettingsData, ThrowOnError>): RequestResult<SaveModuleSettingsResponses, SaveModuleSettingsErrors, ThrowOnError> => (options.client ?? client).put<SaveModuleSettingsResponses, SaveModuleSettingsErrors, ThrowOnError>({
    url: '/api/modules/packages/{slug}/settings',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The newest notifications and how many are unread
 */
export const listNotifications = <ThrowOnError extends boolean = false>(options?: Options<ListNotificationsData, ThrowOnError>): RequestResult<ListNotificationsResponses, ListNotificationsErrors, ThrowOnError> => (options?.client ?? client).get<ListNotificationsResponses, ListNotificationsErrors, ThrowOnError>({
    responseTransformer: listNotificationsResponseTransformer,
    url: '/api/notifications',
    ...options
});

/**
 * Quiet hours and focus mode for Telegram messages
 */
export const getNotificationSettings = <ThrowOnError extends boolean = false>(options?: Options<GetNotificationSettingsData, ThrowOnError>): RequestResult<GetNotificationSettingsResponses, GetNotificationSettingsErrors, ThrowOnError> => (options?.client ?? client).get<GetNotificationSettingsResponses, GetNotificationSettingsErrors, ThrowOnError>({
    responseTransformer: getNotificationSettingsResponseTransformer,
    url: '/api/notifications/settings',
    ...options
});

/**
 * Set the daily quiet window; critical messages still go through
 */
export const setNotificationSettings = <ThrowOnError extends boolean = false>(options: Options<SetNotificationSettingsData, ThrowOnError>): RequestResult<SetNotificationSettingsResponses, SetNotificationSettingsErrors, ThrowOnError> => (options.client ?? client).put<SetNotificationSettingsResponses, SetNotificationSettingsErrors, ThrowOnError>({
    responseTransformer: setNotificationSettingsResponseTransformer,
    url: '/api/notifications/settings',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Hold Telegram messages back for a while, or end that early
 */
export const setNotificationFocus = <ThrowOnError extends boolean = false>(options: Options<SetNotificationFocusData, ThrowOnError>): RequestResult<SetNotificationFocusResponses, SetNotificationFocusErrors, ThrowOnError> => (options.client ?? client).post<SetNotificationFocusResponses, SetNotificationFocusErrors, ThrowOnError>({
    responseTransformer: setNotificationFocusResponseTransformer,
    url: '/api/notifications/focus',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Mark every notification read
 */
export const markAllNotificationsRead = <ThrowOnError extends boolean = false>(options?: Options<MarkAllNotificationsReadData, ThrowOnError>): RequestResult<MarkAllNotificationsReadResponses, MarkAllNotificationsReadErrors, ThrowOnError> => (options?.client ?? client).post<MarkAllNotificationsReadResponses, MarkAllNotificationsReadErrors, ThrowOnError>({ url: '/api/notifications/read-all', ...options });

/**
 * Mark one notification read
 */
export const markNotificationRead = <ThrowOnError extends boolean = false>(options: Options<MarkNotificationReadData, ThrowOnError>): RequestResult<MarkNotificationReadResponses, MarkNotificationReadErrors, ThrowOnError> => (options.client ?? client).post<MarkNotificationReadResponses, MarkNotificationReadErrors, ThrowOnError>({ url: '/api/notifications/{id}/read', ...options });

/**
 * Take a notification out of the list; one not yet sent to Telegram is not sent
 */
export const removeNotification = <ThrowOnError extends boolean = false>(options: Options<RemoveNotificationData, ThrowOnError>): RequestResult<RemoveNotificationResponses, RemoveNotificationErrors, ThrowOnError> => (options.client ?? client).delete<RemoveNotificationResponses, RemoveNotificationErrors, ThrowOnError>({ url: '/api/notifications/{id}', ...options });

/**
 * Press a button of a notification that runs a tool, under the write policy of the agent
 */
export const runNotificationAction = <ThrowOnError extends boolean = false>(options: Options<RunNotificationActionData, ThrowOnError>): RequestResult<RunNotificationActionResponses, RunNotificationActionErrors, ThrowOnError> => (options.client ?? client).post<RunNotificationActionResponses, RunNotificationActionErrors, ThrowOnError>({
    responseTransformer: runNotificationActionResponseTransformer,
    url: '/api/notifications/{id}/actions/{index}',
    ...options
});

/**
 * Jobs and repeating schedules that run on their own
 */
export const listAutomations = <ThrowOnError extends boolean = false>(options?: Options<ListAutomationsData, ThrowOnError>): RequestResult<ListAutomationsResponses, ListAutomationsErrors, ThrowOnError> => (options?.client ?? client).get<ListAutomationsResponses, ListAutomationsErrors, ThrowOnError>({
    responseTransformer: listAutomationsResponseTransformer,
    url: '/api/automations',
    ...options
});

/**
 * Pause or resume an automation, move the time of a daily job or skip public holidays
 */
export const updateAutomation = <ThrowOnError extends boolean = false>(options: Options<UpdateAutomationData, ThrowOnError>): RequestResult<UpdateAutomationResponses, UpdateAutomationErrors, ThrowOnError> => (options.client ?? client).patch<UpdateAutomationResponses, UpdateAutomationErrors, ThrowOnError>({
    responseTransformer: updateAutomationResponseTransformer,
    url: '/api/automations/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Start an automation of a module now, whatever its schedule says
 */
export const runModuleAutomation = <ThrowOnError extends boolean = false>(options: Options<RunModuleAutomationData, ThrowOnError>): RequestResult<RunModuleAutomationResponses, RunModuleAutomationErrors, ThrowOnError> => (options.client ?? client).post<RunModuleAutomationResponses, RunModuleAutomationErrors, ThrowOnError>({ url: '/api/automations/module/{slug}/{key}/run', ...options });

/**
 * Search the modules, chats, projects, artifacts, the calendar, memory files and jobs
 */
export const search = <ThrowOnError extends boolean = false>(options: Options<SearchData, ThrowOnError>): RequestResult<SearchResponses, SearchErrors, ThrowOnError> => (options.client ?? client).get<SearchResponses, SearchErrors, ThrowOnError>({ url: '/api/search', ...options });

/**
 * Audit entries, newest first, with filters and a cursor
 */
export const listAudit = <ThrowOnError extends boolean = false>(options?: Options<ListAuditData, ThrowOnError>): RequestResult<ListAuditResponses, ListAuditErrors, ThrowOnError> => (options?.client ?? client).get<ListAuditResponses, ListAuditErrors, ThrowOnError>({
    responseTransformer: listAuditResponseTransformer,
    url: '/api/audit',
    ...options
});

/**
 * The entries that match the filters as a CSV or JSON file
 */
export const exportAudit = <ThrowOnError extends boolean = false>(options: Options<ExportAuditData, ThrowOnError>): RequestResult<ExportAuditResponses, ExportAuditErrors, ThrowOnError> => (options.client ?? client).post<ExportAuditResponses, ExportAuditErrors, ThrowOnError>({
    url: '/api/audit/export',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * What administrators did to accounts and to the hub: who, what, when and to whom, never content
 */
export const listAdminAudit = <ThrowOnError extends boolean = false>(options?: Options<ListAdminAuditData, ThrowOnError>): RequestResult<ListAdminAuditResponses, ListAdminAuditErrors, ThrowOnError> => (options?.client ?? client).get<ListAdminAuditResponses, ListAdminAuditErrors, ThrowOnError>({
    responseTransformer: listAdminAuditResponseTransformer,
    url: '/api/audit/administrators',
    ...options
});

/**
 * How long the audit log is kept and how much it holds
 */
export const getAuditStorage = <ThrowOnError extends boolean = false>(options?: Options<GetAuditStorageData, ThrowOnError>): RequestResult<GetAuditStorageResponses, GetAuditStorageErrors, ThrowOnError> => (options?.client ?? client).get<GetAuditStorageResponses, GetAuditStorageErrors, ThrowOnError>({
    responseTransformer: getAuditStorageResponseTransformer,
    url: '/api/audit/storage',
    ...options
});

/**
 * Choose how long the audit log is kept; null goes back to the default of the server. Shortening it needs a fresh code while the second factor is on
 */
export const updateAuditStorage = <ThrowOnError extends boolean = false>(options: Options<UpdateAuditStorageData, ThrowOnError>): RequestResult<UpdateAuditStorageResponses, UpdateAuditStorageErrors, ThrowOnError> => (options.client ?? client).put<UpdateAuditStorageResponses, UpdateAuditStorageErrors, ThrowOnError>({
    responseTransformer: updateAuditStorageResponseTransformer,
    url: '/api/audit/storage',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * One audit entry
 */
export const getAuditEntry = <ThrowOnError extends boolean = false>(options: Options<GetAuditEntryData, ThrowOnError>): RequestResult<GetAuditEntryResponses, GetAuditEntryErrors, ThrowOnError> => (options.client ?? client).get<GetAuditEntryResponses, GetAuditEntryErrors, ThrowOnError>({
    responseTransformer: getAuditEntryResponseTransformer,
    url: '/api/audit/{id}',
    ...options
});

/**
 * Spending today and in the budget period, a forecast and a daily series
 */
export const getUsageSummary = <ThrowOnError extends boolean = false>(options?: Options<GetUsageSummaryData, ThrowOnError>): RequestResult<GetUsageSummaryResponses, GetUsageSummaryErrors, ThrowOnError> => (options?.client ?? client).get<GetUsageSummaryResponses, GetUsageSummaryErrors, ThrowOnError>({
    responseTransformer: getUsageSummaryResponseTransformer,
    url: '/api/usage/summary',
    ...options
});

/**
 * The dearest chats and jobs of the last days
 */
export const getUsageTop = <ThrowOnError extends boolean = false>(options?: Options<GetUsageTopData, ThrowOnError>): RequestResult<GetUsageTopResponses, GetUsageTopErrors, ThrowOnError> => (options?.client ?? client).get<GetUsageTopResponses, GetUsageTopErrors, ThrowOnError>({ url: '/api/usage/top', ...options });

/**
 * The spending of the last days cut by role, model, provider or source
 */
export const getUsageBreakdown = <ThrowOnError extends boolean = false>(options?: Options<GetUsageBreakdownData, ThrowOnError>): RequestResult<GetUsageBreakdownResponses, GetUsageBreakdownErrors, ThrowOnError> => (options?.client ?? client).get<GetUsageBreakdownResponses, GetUsageBreakdownErrors, ThrowOnError>({ url: '/api/usage/breakdown', ...options });

/**
 * What modules and automations spent in the last days and the limits of their own
 */
export const getUsageTargets = <ThrowOnError extends boolean = false>(options?: Options<GetUsageTargetsData, ThrowOnError>): RequestResult<GetUsageTargetsResponses, GetUsageTargetsErrors, ThrowOnError> => (options?.client ?? client).get<GetUsageTargetsResponses, GetUsageTargetsErrors, ThrowOnError>({ url: '/api/usage/targets', ...options });

/**
 * The latest model calls of one module
 */
export const getModuleCalls = <ThrowOnError extends boolean = false>(options: Options<GetModuleCallsData, ThrowOnError>): RequestResult<GetModuleCallsResponses, GetModuleCallsErrors, ThrowOnError> => (options.client ?? client).get<GetModuleCallsResponses, GetModuleCallsErrors, ThrowOnError>({
    responseTransformer: getModuleCallsResponseTransformer,
    url: '/api/usage/modules/{slug}/calls',
    ...options
});

/**
 * Set the limits of one module or automation in roubles; both empty removes them
 */
export const setSpendingLimit = <ThrowOnError extends boolean = false>(options: Options<SetSpendingLimitData, ThrowOnError>): RequestResult<SetSpendingLimitResponses, SetSpendingLimitErrors, ThrowOnError> => (options.client ?? client).put<SetSpendingLimitResponses, SetSpendingLimitErrors, ThrowOnError>({
    url: '/api/usage/limits',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The spending limits
 */
export const getBudget = <ThrowOnError extends boolean = false>(options?: Options<GetBudgetData, ThrowOnError>): RequestResult<GetBudgetResponses, GetBudgetErrors, ThrowOnError> => (options?.client ?? client).get<GetBudgetResponses, GetBudgetErrors, ThrowOnError>({ url: '/api/usage/budget', ...options });

/**
 * Set the daily, period and per answer limits in roubles; null removes a limit
 */
export const setBudget = <ThrowOnError extends boolean = false>(options: Options<SetBudgetData, ThrowOnError>): RequestResult<SetBudgetResponses, SetBudgetErrors, ThrowOnError> => (options.client ?? client).put<SetBudgetResponses, SetBudgetErrors, ThrowOnError>({
    url: '/api/usage/budget',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The journal of automations, the skipped runs with their reason, newest first
 */
export const listAutomationRuns = <ThrowOnError extends boolean = false>(options?: Options<ListAutomationRunsData, ThrowOnError>): RequestResult<ListAutomationRunsResponses, ListAutomationRunsErrors, ThrowOnError> => (options?.client ?? client).get<ListAutomationRunsResponses, ListAutomationRunsErrors, ThrowOnError>({
    responseTransformer: listAutomationRunsResponseTransformer,
    url: '/api/logs/automations',
    ...options
});

/**
 * Background queues with their counts and latest failures
 */
export const listQueues = <ThrowOnError extends boolean = false>(options?: Options<ListQueuesData, ThrowOnError>): RequestResult<ListQueuesResponses, ListQueuesErrors, ThrowOnError> => (options?.client ?? client).get<ListQueuesResponses, ListQueuesErrors, ThrowOnError>({
    responseTransformer: listQueuesResponseTransformer,
    url: '/api/logs/queues',
    ...options
});

/**
 * Warnings and errors of the api, the worker and modules, newest first
 */
export const listLogs = <ThrowOnError extends boolean = false>(options?: Options<ListLogsData, ThrowOnError>): RequestResult<ListLogsResponses, ListLogsErrors, ThrowOnError> => (options?.client ?? client).get<ListLogsResponses, ListLogsErrors, ThrowOnError>({
    responseTransformer: listLogsResponseTransformer,
    url: '/api/logs/errors',
    ...options
});

/**
 * Runs of the agent with their steps, tools, status and error
 */
export const listRuns = <ThrowOnError extends boolean = false>(options?: Options<ListRunsData, ThrowOnError>): RequestResult<ListRunsResponses, ListRunsErrors, ThrowOnError> => (options?.client ?? client).get<ListRunsResponses, ListRunsErrors, ThrowOnError>({
    responseTransformer: listRunsResponseTransformer,
    url: '/api/logs/runs',
    ...options
});

/**
 * The sections a token can be granted, their levels and what each needs
 */
export const listApiTokenSections = <ThrowOnError extends boolean = false>(options?: Options<ListApiTokenSectionsData, ThrowOnError>): RequestResult<ListApiTokenSectionsResponses, ListApiTokenSectionsErrors, ThrowOnError> => (options?.client ?? client).get<ListApiTokenSectionsResponses, ListApiTokenSectionsErrors, ThrowOnError>({ url: '/api/tokens/sections', ...options });

/**
 * Active API tokens
 */
export const listApiTokens = <ThrowOnError extends boolean = false>(options?: Options<ListApiTokensData, ThrowOnError>): RequestResult<ListApiTokensResponses, ListApiTokensErrors, ThrowOnError> => (options?.client ?? client).get<ListApiTokensResponses, ListApiTokensErrors, ThrowOnError>({
    responseTransformer: listApiTokensResponseTransformer,
    url: '/api/tokens',
    ...options
});

/**
 * Create a token; the secret is in this answer only
 */
export const createApiToken = <ThrowOnError extends boolean = false>(options: Options<CreateApiTokenData, ThrowOnError>): RequestResult<CreateApiTokenResponses, CreateApiTokenErrors, ThrowOnError> => (options.client ?? client).post<CreateApiTokenResponses, CreateApiTokenErrors, ThrowOnError>({
    responseTransformer: createApiTokenResponseTransformer,
    url: '/api/tokens',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Revoke a token; it stops working at once
 */
export const revokeApiToken = <ThrowOnError extends boolean = false>(options: Options<RevokeApiTokenData, ThrowOnError>): RequestResult<RevokeApiTokenResponses, RevokeApiTokenErrors, ThrowOnError> => (options.client ?? client).delete<RevokeApiTokenResponses, RevokeApiTokenErrors, ThrowOnError>({ url: '/api/tokens/{id}', ...options });

/**
 * The library, or the trash, with filters and search
 */
export const listArtifacts = <ThrowOnError extends boolean = false>(options?: Options<ListArtifactsData, ThrowOnError>): RequestResult<ListArtifactsResponses, ListArtifactsErrors, ThrowOnError> => (options?.client ?? client).get<ListArtifactsResponses, ListArtifactsErrors, ThrowOnError>({
    responseTransformer: listArtifactsResponseTransformer,
    url: '/api/artifacts',
    ...options
});

/**
 * Add a document or a file to the library
 */
export const createArtifact = <ThrowOnError extends boolean = false>(options: Options<CreateArtifactData, ThrowOnError>): RequestResult<CreateArtifactResponses, CreateArtifactErrors, ThrowOnError> => (options.client ?? client).post<CreateArtifactResponses, CreateArtifactErrors, ThrowOnError>({
    responseTransformer: createArtifactResponseTransformer,
    url: '/api/artifacts',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * How much of the storage quota the artifacts use
 */
export const getArtifactUsage = <ThrowOnError extends boolean = false>(options?: Options<GetArtifactUsageData, ThrowOnError>): RequestResult<GetArtifactUsageResponses, GetArtifactUsageErrors, ThrowOnError> => (options?.client ?? client).get<GetArtifactUsageResponses, GetArtifactUsageErrors, ThrowOnError>({ url: '/api/artifacts/usage', ...options });

/**
 * The modules and chats the artifacts come from, for the filters
 */
export const listArtifactOrigins = <ThrowOnError extends boolean = false>(options?: Options<ListArtifactOriginsData, ThrowOnError>): RequestResult<ListArtifactOriginsResponses, ListArtifactOriginsErrors, ThrowOnError> => (options?.client ?? client).get<ListArtifactOriginsResponses, ListArtifactOriginsErrors, ThrowOnError>({ url: '/api/artifacts/origins', ...options });

/**
 * The latest versions of several artifacts as one zip
 */
export const downloadArtifactArchive = <ThrowOnError extends boolean = false>(options: Options<DownloadArtifactArchiveData, ThrowOnError>): RequestResult<DownloadArtifactArchiveResponses, DownloadArtifactArchiveErrors, ThrowOnError> => (options.client ?? client).get<DownloadArtifactArchiveResponses, DownloadArtifactArchiveErrors, ThrowOnError>({ url: '/api/artifacts/archive', ...options });

/**
 * Trash, restore, delete for good, pin or tag many artifacts
 */
export const bulkArtifacts = <ThrowOnError extends boolean = false>(options: Options<BulkArtifactsData, ThrowOnError>): RequestResult<BulkArtifactsResponses, BulkArtifactsErrors, ThrowOnError> => (options.client ?? client).post<BulkArtifactsResponses, BulkArtifactsErrors, ThrowOnError>({
    url: '/api/artifacts/bulk',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Delete everything in the trash for good
 */
export const emptyArtifactTrash = <ThrowOnError extends boolean = false>(options?: Options<EmptyArtifactTrashData, ThrowOnError>): RequestResult<EmptyArtifactTrashResponses, EmptyArtifactTrashErrors, ThrowOnError> => (options?.client ?? client).delete<EmptyArtifactTrashResponses, EmptyArtifactTrashErrors, ThrowOnError>({ url: '/api/artifacts/trash', ...options });

/**
 * One artifact with the text of a version (the latest by default)
 */
export const getArtifact = <ThrowOnError extends boolean = false>(options: Options<GetArtifactData, ThrowOnError>): RequestResult<GetArtifactResponses, GetArtifactErrors, ThrowOnError> => (options.client ?? client).get<GetArtifactResponses, GetArtifactErrors, ThrowOnError>({
    responseTransformer: getArtifactResponseTransformer,
    url: '/api/artifacts/{id}',
    ...options
});

/**
 * Rename, tag, pin or unpin an artifact
 */
export const updateArtifact = <ThrowOnError extends boolean = false>(options: Options<UpdateArtifactData, ThrowOnError>): RequestResult<UpdateArtifactResponses, UpdateArtifactErrors, ThrowOnError> => (options.client ?? client).patch<UpdateArtifactResponses, UpdateArtifactErrors, ThrowOnError>({
    responseTransformer: updateArtifactResponseTransformer,
    url: '/api/artifacts/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The history of an artifact, newest first
 */
export const listArtifactVersions = <ThrowOnError extends boolean = false>(options: Options<ListArtifactVersionsData, ThrowOnError>): RequestResult<ListArtifactVersionsResponses, ListArtifactVersionsErrors, ThrowOnError> => (options.client ?? client).get<ListArtifactVersionsResponses, ListArtifactVersionsErrors, ThrowOnError>({
    responseTransformer: listArtifactVersionsResponseTransformer,
    url: '/api/artifacts/{id}/versions',
    ...options
});

/**
 * Save a new version of an artifact
 */
export const addArtifactVersion = <ThrowOnError extends boolean = false>(options: Options<AddArtifactVersionData, ThrowOnError>): RequestResult<AddArtifactVersionResponses, AddArtifactVersionErrors, ThrowOnError> => (options.client ?? client).post<AddArtifactVersionResponses, AddArtifactVersionErrors, ThrowOnError>({
    responseTransformer: addArtifactVersionResponseTransformer,
    url: '/api/artifacts/{id}/versions',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Go back to an earlier version; it becomes the newest one
 */
export const restoreArtifactVersion = <ThrowOnError extends boolean = false>(options: Options<RestoreArtifactVersionData, ThrowOnError>): RequestResult<RestoreArtifactVersionResponses, RestoreArtifactVersionErrors, ThrowOnError> => (options.client ?? client).post<RestoreArtifactVersionResponses, RestoreArtifactVersionErrors, ThrowOnError>({
    responseTransformer: restoreArtifactVersionResponseTransformer,
    url: '/api/artifacts/{id}/restore-version',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The file of a version in its original format
 */
export const downloadArtifact = <ThrowOnError extends boolean = false>(options: Options<DownloadArtifactData, ThrowOnError>): RequestResult<DownloadArtifactResponses, DownloadArtifactErrors, ThrowOnError> => (options.client ?? client).get<DownloadArtifactResponses, DownloadArtifactErrors, ThrowOnError>({ url: '/api/artifacts/{id}/download', ...options });

/**
 * A Markdown document as a Word or PDF file
 */
export const exportArtifact = <ThrowOnError extends boolean = false>(options: Options<ExportArtifactData, ThrowOnError>): RequestResult<ExportArtifactResponses, ExportArtifactErrors, ThrowOnError> => (options.client ?? client).get<ExportArtifactResponses, ExportArtifactErrors, ThrowOnError>({ url: '/api/artifacts/{id}/export', ...options });

/**
 * Queue an export of everything of the owner: chats and memory in Markdown, artifacts, module data in JSON
 */
export const requestDataExport = <ThrowOnError extends boolean = false>(options?: Options<RequestDataExportData, ThrowOnError>): RequestResult<RequestDataExportResponses, RequestDataExportErrors, ThrowOnError> => (options?.client ?? client).post<RequestDataExportResponses, RequestDataExportErrors, ThrowOnError>({
    responseTransformer: requestDataExportResponseTransformer,
    url: '/api/data/export',
    ...options
});

/**
 * The latest exports and whether each can still be downloaded
 */
export const listDataExports = <ThrowOnError extends boolean = false>(options?: Options<ListDataExportsData, ThrowOnError>): RequestResult<ListDataExportsResponses, ListDataExportsErrors, ThrowOnError> => (options?.client ?? client).get<ListDataExportsResponses, ListDataExportsErrors, ThrowOnError>({
    responseTransformer: listDataExportsResponseTransformer,
    url: '/api/data/exports',
    ...options
});

/**
 * The zip of a ready export, for 24 hours after it was built (needs a fresh code)
 */
export const downloadDataExport = <ThrowOnError extends boolean = false>(options: Options<DownloadDataExportData, ThrowOnError>): RequestResult<DownloadDataExportResponses, DownloadDataExportErrors, ThrowOnError> => (options.client ?? client).post<DownloadDataExportResponses, DownloadDataExportErrors, ThrowOnError>({ url: '/api/data/exports/{id}/download', ...options });

/**
 * Delete all data (module secrets included), one module's data or everything before a date; the account and provider settings stay
 */
export const deleteData = <ThrowOnError extends boolean = false>(options: Options<DeleteDataData, ThrowOnError>): RequestResult<DeleteDataResponses, DeleteDataErrors, ThrowOnError> => (options.client ?? client).post<DeleteDataResponses, DeleteDataErrors, ThrowOnError>({
    url: '/api/data/delete',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Download instance and account settings encrypted with the instance key
 */
export const exportSettingsArchive = <ThrowOnError extends boolean = false>(options?: Options<ExportSettingsArchiveData, ThrowOnError>): RequestResult<ExportSettingsArchiveResponses, ExportSettingsArchiveErrors, ThrowOnError> => (options?.client ?? client).post<ExportSettingsArchiveResponses, ExportSettingsArchiveErrors, ThrowOnError>({ url: '/api/data/settings/export', ...options });

/**
 * Merge an encrypted settings archive and reseal its secrets under this instance key
 */
export const importSettingsArchive = <ThrowOnError extends boolean = false>(options: Options<ImportSettingsArchiveData, ThrowOnError>): RequestResult<ImportSettingsArchiveResponses, ImportSettingsArchiveErrors, ThrowOnError> => (options.client ?? client).post<ImportSettingsArchiveResponses, ImportSettingsArchiveErrors, ThrowOnError>({
    url: '/api/data/settings/import',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The memory files with their first line
 */
export const listMemoryFiles = <ThrowOnError extends boolean = false>(options?: Options<ListMemoryFilesData, ThrowOnError>): RequestResult<ListMemoryFilesResponses, ListMemoryFilesErrors, ThrowOnError> => (options?.client ?? client).get<ListMemoryFilesResponses, ListMemoryFilesErrors, ThrowOnError>({ url: '/api/memory/files', ...options });

/**
 * Remove a file; its versions are kept
 */
export const deleteMemoryFile = <ThrowOnError extends boolean = false>(options: Options<DeleteMemoryFileData, ThrowOnError>): RequestResult<DeleteMemoryFileResponses, DeleteMemoryFileErrors, ThrowOnError> => (options.client ?? client).delete<DeleteMemoryFileResponses, DeleteMemoryFileErrors, ThrowOnError>({ url: '/api/memory/file', ...options });

/**
 * One memory file with its versions
 */
export const getMemoryFile = <ThrowOnError extends boolean = false>(options: Options<GetMemoryFileData, ThrowOnError>): RequestResult<GetMemoryFileResponses, GetMemoryFileErrors, ThrowOnError> => (options.client ?? client).get<GetMemoryFileResponses, GetMemoryFileErrors, ThrowOnError>({
    responseTransformer: getMemoryFileResponseTransformer,
    url: '/api/memory/file',
    ...options
});

/**
 * Create a file or replace its text; the old text stays as a version
 */
export const writeMemoryFile = <ThrowOnError extends boolean = false>(options: Options<WriteMemoryFileData, ThrowOnError>): RequestResult<WriteMemoryFileResponses, WriteMemoryFileErrors, ThrowOnError> => (options.client ?? client).put<WriteMemoryFileResponses, WriteMemoryFileErrors, ThrowOnError>({
    url: '/api/memory/file',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * What one call of a memory tool changed or proposes, as two texts to compare
 */
export const getMemoryChange = <ThrowOnError extends boolean = false>(options: Options<GetMemoryChangeData, ThrowOnError>): RequestResult<GetMemoryChangeResponses, GetMemoryChangeErrors, ThrowOnError> => (options.client ?? client).get<GetMemoryChangeResponses, GetMemoryChangeErrors, ThrowOnError>({ url: '/api/memory/changes/{toolCallId}', ...options });

/**
 * Put an earlier text of a file back, as a new version
 */
export const restoreMemoryVersion = <ThrowOnError extends boolean = false>(options: Options<RestoreMemoryVersionData, ThrowOnError>): RequestResult<RestoreMemoryVersionResponses, RestoreMemoryVersionErrors, ThrowOnError> => (options.client ?? client).post<RestoreMemoryVersionResponses, RestoreMemoryVersionErrors, ThrowOnError>({
    url: '/api/memory/restore',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Where the first-run wizard stands
 */
export const getOnboarding = <ThrowOnError extends boolean = false>(options?: Options<GetOnboardingData, ThrowOnError>): RequestResult<GetOnboardingResponses, GetOnboardingErrors, ThrowOnError> => (options?.client ?? client).get<GetOnboardingResponses, GetOnboardingErrors, ThrowOnError>({ url: '/api/onboarding', ...options });

/**
 * Remember the step the wizard is on
 */
export const setOnboardingStep = <ThrowOnError extends boolean = false>(options: Options<SetOnboardingStepData, ThrowOnError>): RequestResult<SetOnboardingStepResponses, SetOnboardingStepErrors, ThrowOnError> => (options.client ?? client).put<SetOnboardingStepResponses, SetOnboardingStepErrors, ThrowOnError>({
    url: '/api/onboarding/progress',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Finish the wizard
 */
export const completeOnboarding = <ThrowOnError extends boolean = false>(options?: Options<CompleteOnboardingData, ThrowOnError>): RequestResult<CompleteOnboardingResponses, CompleteOnboardingErrors, ThrowOnError> => (options?.client ?? client).post<CompleteOnboardingResponses, CompleteOnboardingErrors, ThrowOnError>({ url: '/api/onboarding/complete', ...options });

/**
 * Run the wizard again
 */
export const restartOnboarding = <ThrowOnError extends boolean = false>(options?: Options<RestartOnboardingData, ThrowOnError>): RequestResult<RestartOnboardingResponses, RestartOnboardingErrors, ThrowOnError> => (options?.client ?? client).post<RestartOnboardingResponses, RestartOnboardingErrors, ThrowOnError>({ url: '/api/onboarding/restart', ...options });

/**
 * Language and time zone of the owner
 */
export const getProfile = <ThrowOnError extends boolean = false>(options?: Options<GetProfileData, ThrowOnError>): RequestResult<GetProfileResponses, GetProfileErrors, ThrowOnError> => (options?.client ?? client).get<GetProfileResponses, GetProfileErrors, ThrowOnError>({ url: '/api/profile', ...options });

/**
 * Change the language and the time zone
 */
export const setProfile = <ThrowOnError extends boolean = false>(options: Options<SetProfileData, ThrowOnError>): RequestResult<SetProfileResponses, SetProfileErrors, ThrowOnError> => (options.client ?? client).put<SetProfileResponses, SetProfileErrors, ThrowOnError>({
    url: '/api/profile',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The statistics choice and when a report last went out
 */
export const getPrivacy = <ThrowOnError extends boolean = false>(options?: Options<GetPrivacyData, ThrowOnError>): RequestResult<GetPrivacyResponses, GetPrivacyErrors, ThrowOnError> => (options?.client ?? client).get<GetPrivacyResponses, GetPrivacyErrors, ThrowOnError>({
    responseTransformer: getPrivacyResponseTransformer,
    url: '/api/privacy',
    ...options
});

/**
 * Send anonymous statistics or send nothing
 */
export const setPrivacy = <ThrowOnError extends boolean = false>(options: Options<SetPrivacyData, ThrowOnError>): RequestResult<SetPrivacyResponses, SetPrivacyErrors, ThrowOnError> => (options.client ?? client).put<SetPrivacyResponses, SetPrivacyErrors, ThrowOnError>({
    responseTransformer: setPrivacyResponseTransformer,
    url: '/api/privacy',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Tell which theme the browser shows; ignored unless statistics are on
 */
export const setPrivacyTheme = <ThrowOnError extends boolean = false>(options: Options<SetPrivacyThemeData, ThrowOnError>): RequestResult<SetPrivacyThemeResponses, SetPrivacyThemeErrors, ThrowOnError> => (options.client ?? client).put<SetPrivacyThemeResponses, SetPrivacyThemeErrors, ThrowOnError>({
    responseTransformer: setPrivacyThemeResponseTransformer,
    url: '/api/privacy/theme',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * How the bot answers this person: HTML widgets and the usage line
 */
export const getTelegramSettings = <ThrowOnError extends boolean = false>(options?: Options<GetTelegramSettingsData, ThrowOnError>): RequestResult<GetTelegramSettingsResponses, GetTelegramSettingsErrors, ThrowOnError> => (options?.client ?? client).get<GetTelegramSettingsResponses, GetTelegramSettingsErrors, ThrowOnError>({ url: '/api/telegram/settings', ...options });

/**
 * Change how the bot answers; what is not named stays as it is
 */
export const setTelegramSettings = <ThrowOnError extends boolean = false>(options: Options<SetTelegramSettingsData, ThrowOnError>): RequestResult<SetTelegramSettingsResponses, SetTelegramSettingsErrors, ThrowOnError> => (options.client ?? client).put<SetTelegramSettingsResponses, SetTelegramSettingsErrors, ThrowOnError>({
    url: '/api/telegram/settings',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The exact report the next send would carry
 */
export const previewReport = <ThrowOnError extends boolean = false>(options?: Options<PreviewReportData, ThrowOnError>): RequestResult<PreviewReportResponses, PreviewReportErrors, ThrowOnError> => (options?.client ?? client).get<PreviewReportResponses, PreviewReportErrors, ThrowOnError>({ url: '/api/privacy/preview', ...options });

/**
 * Where the personal first run stands
 */
export const getWelcome = <ThrowOnError extends boolean = false>(options?: Options<GetWelcomeData, ThrowOnError>): RequestResult<GetWelcomeResponses, GetWelcomeErrors, ThrowOnError> => (options?.client ?? client).get<GetWelcomeResponses, GetWelcomeErrors, ThrowOnError>({ url: '/api/welcome', ...options });

/**
 * Remember the step the first run is on
 */
export const setWelcomeStep = <ThrowOnError extends boolean = false>(options: Options<SetWelcomeStepData, ThrowOnError>): RequestResult<SetWelcomeStepResponses, SetWelcomeStepErrors, ThrowOnError> => (options.client ?? client).put<SetWelcomeStepResponses, SetWelcomeStepErrors, ThrowOnError>({
    url: '/api/welcome/progress',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Finish the personal first run
 */
export const completeWelcome = <ThrowOnError extends boolean = false>(options?: Options<CompleteWelcomeData, ThrowOnError>): RequestResult<CompleteWelcomeResponses, CompleteWelcomeErrors, ThrowOnError> => (options?.client ?? client).post<CompleteWelcomeResponses, CompleteWelcomeErrors, ThrowOnError>({ url: '/api/welcome/complete', ...options });

/**
 * Which steps of the tour the owner has passed
 */
export const getTour = <ThrowOnError extends boolean = false>(options?: Options<GetTourData, ThrowOnError>): RequestResult<GetTourResponses, GetTourErrors, ThrowOnError> => (options?.client ?? client).get<GetTourResponses, GetTourErrors, ThrowOnError>({ url: '/api/tour', ...options });

/**
 * Remember that a step was shown or skipped
 */
export const passTourStep = <ThrowOnError extends boolean = false>(options: Options<PassTourStepData, ThrowOnError>): RequestResult<PassTourStepResponses, PassTourStepErrors, ThrowOnError> => (options.client ?? client).post<PassTourStepResponses, PassTourStepErrors, ThrowOnError>({
    url: '/api/tour/steps',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Close the tour for good, at its end or by skipping it
 */
export const finishTour = <ThrowOnError extends boolean = false>(options: Options<FinishTourData, ThrowOnError>): RequestResult<FinishTourResponses, FinishTourErrors, ThrowOnError> => (options.client ?? client).post<FinishTourResponses, FinishTourErrors, ThrowOnError>({
    url: '/api/tour/finish',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Take the tour again from the start
 */
export const restartTour = <ThrowOnError extends boolean = false>(options?: Options<RestartTourData, ThrowOnError>): RequestResult<RestartTourResponses, RestartTourErrors, ThrowOnError> => (options?.client ?? client).post<RestartTourResponses, RestartTourErrors, ThrowOnError>({ url: '/api/tour/restart', ...options });

/**
 * Scheduled agent jobs with their next run and last result
 */
export const listJobs = <ThrowOnError extends boolean = false>(options?: Options<ListJobsData, ThrowOnError>): RequestResult<ListJobsResponses, ListJobsErrors, ThrowOnError> => (options?.client ?? client).get<ListJobsResponses, ListJobsErrors, ThrowOnError>({
    responseTransformer: listJobsResponseTransformer,
    url: '/api/jobs',
    ...options
});

/**
 * Create a scheduled agent job
 */
export const createJob = <ThrowOnError extends boolean = false>(options: Options<CreateJobData, ThrowOnError>): RequestResult<CreateJobResponses, CreateJobErrors, ThrowOnError> => (options.client ?? client).post<CreateJobResponses, CreateJobErrors, ThrowOnError>({
    responseTransformer: createJobResponseTransformer,
    url: '/api/jobs',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Delete a job with its journal; what it delivered stays in the chat
 */
export const deleteJob = <ThrowOnError extends boolean = false>(options: Options<DeleteJobData, ThrowOnError>): RequestResult<DeleteJobResponses, DeleteJobErrors, ThrowOnError> => (options.client ?? client).delete<DeleteJobResponses, DeleteJobErrors, ThrowOnError>({ url: '/api/jobs/{id}', ...options });

/**
 * One scheduled agent job
 */
export const getJob = <ThrowOnError extends boolean = false>(options: Options<GetJobData, ThrowOnError>): RequestResult<GetJobResponses, GetJobErrors, ThrowOnError> => (options.client ?? client).get<GetJobResponses, GetJobErrors, ThrowOnError>({
    responseTransformer: getJobResponseTransformer,
    url: '/api/jobs/{id}',
    ...options
});

/**
 * Change a job, pause it or switch it on again
 */
export const updateJob = <ThrowOnError extends boolean = false>(options: Options<UpdateJobData, ThrowOnError>): RequestResult<UpdateJobResponses, UpdateJobErrors, ThrowOnError> => (options.client ?? client).patch<UpdateJobResponses, UpdateJobErrors, ThrowOnError>({
    responseTransformer: updateJobResponseTransformer,
    url: '/api/jobs/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Queue a run now; the result arrives as a notification and a chat message
 */
export const runJobNow = <ThrowOnError extends boolean = false>(options: Options<RunJobNowData, ThrowOnError>): RequestResult<RunJobNowResponses, RunJobNowErrors, ThrowOnError> => (options.client ?? client).post<RunJobNowResponses, RunJobNowErrors, ThrowOnError>({
    responseTransformer: runJobNowResponseTransformer,
    url: '/api/jobs/{id}/run',
    ...options
});

/**
 * The journal of a job: runs with status, cost and result, newest first
 */
export const listJobRuns = <ThrowOnError extends boolean = false>(options: Options<ListJobRunsData, ThrowOnError>): RequestResult<ListJobRunsResponses, ListJobRunsErrors, ThrowOnError> => (options.client ?? client).get<ListJobRunsResponses, ListJobRunsErrors, ThrowOnError>({
    responseTransformer: listJobRunsResponseTransformer,
    url: '/api/jobs/{id}/runs',
    ...options
});

/**
 * One run with the tools the agent called
 */
export const getJobRun = <ThrowOnError extends boolean = false>(options: Options<GetJobRunData, ThrowOnError>): RequestResult<GetJobRunResponses, GetJobRunErrors, ThrowOnError> => (options.client ?? client).get<GetJobRunResponses, GetJobRunErrors, ThrowOnError>({
    responseTransformer: getJobRunResponseTransformer,
    url: '/api/jobs/{id}/runs/{runId}',
    ...options
});

/**
 * "Not this" or "more like this": added to what the next run is told
 */
export const addJobFeedback = <ThrowOnError extends boolean = false>(options: Options<AddJobFeedbackData, ThrowOnError>): RequestResult<AddJobFeedbackResponses, AddJobFeedbackErrors, ThrowOnError> => (options.client ?? client).post<AddJobFeedbackResponses, AddJobFeedbackErrors, ThrowOnError>({
    responseTransformer: addJobFeedbackResponseTransformer,
    url: '/api/jobs/{id}/feedback',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Background tasks that are going on or ended in the last day, or the ended ones alone
 */
export const listBackgroundTasks = <ThrowOnError extends boolean = false>(options?: Options<ListBackgroundTasksData, ThrowOnError>): RequestResult<ListBackgroundTasksResponses, ListBackgroundTasksErrors, ThrowOnError> => (options?.client ?? client).get<ListBackgroundTasksResponses, ListBackgroundTasksErrors, ThrowOnError>({
    responseTransformer: listBackgroundTasksResponseTransformer,
    url: '/api/background-tasks',
    ...options
});

/**
 * Start a background task reporting into a conversation; the worker runs it
 */
export const createBackgroundTask = <ThrowOnError extends boolean = false>(options: Options<CreateBackgroundTaskData, ThrowOnError>): RequestResult<CreateBackgroundTaskResponses, CreateBackgroundTaskErrors, ThrowOnError> => (options.client ?? client).post<CreateBackgroundTaskResponses, CreateBackgroundTaskErrors, ThrowOnError>({
    responseTransformer: createBackgroundTaskResponseTransformer,
    url: '/api/background-tasks',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * One background task with its plan, notes and writes
 */
export const getBackgroundTask = <ThrowOnError extends boolean = false>(options: Options<GetBackgroundTaskData, ThrowOnError>): RequestResult<GetBackgroundTaskResponses, GetBackgroundTaskErrors, ThrowOnError> => (options.client ?? client).get<GetBackgroundTaskResponses, GetBackgroundTaskErrors, ThrowOnError>({
    responseTransformer: getBackgroundTaskResponseTransformer,
    url: '/api/background-tasks/{id}',
    ...options
});

/**
 * Pause a task; a run that is going is cut short
 */
export const pauseBackgroundTask = <ThrowOnError extends boolean = false>(options: Options<PauseBackgroundTaskData, ThrowOnError>): RequestResult<PauseBackgroundTaskResponses, PauseBackgroundTaskErrors, ThrowOnError> => (options.client ?? client).post<PauseBackgroundTaskResponses, PauseBackgroundTaskErrors, ThrowOnError>({
    responseTransformer: pauseBackgroundTaskResponseTransformer,
    url: '/api/background-tasks/{id}/pause',
    ...options
});

/**
 * Let a paused task go on; the time spent on pause is given back
 */
export const resumeBackgroundTask = <ThrowOnError extends boolean = false>(options: Options<ResumeBackgroundTaskData, ThrowOnError>): RequestResult<ResumeBackgroundTaskResponses, ResumeBackgroundTaskErrors, ThrowOnError> => (options.client ?? client).post<ResumeBackgroundTaskResponses, ResumeBackgroundTaskErrors, ThrowOnError>({
    responseTransformer: resumeBackgroundTaskResponseTransformer,
    url: '/api/background-tasks/{id}/resume',
    ...options
});

/**
 * End a task for good; cards of writes it proposed stay for the owner
 */
export const stopBackgroundTask = <ThrowOnError extends boolean = false>(options: Options<StopBackgroundTaskData, ThrowOnError>): RequestResult<StopBackgroundTaskResponses, StopBackgroundTaskErrors, ThrowOnError> => (options.client ?? client).post<StopBackgroundTaskResponses, StopBackgroundTaskErrors, ThrowOnError>({
    responseTransformer: stopBackgroundTaskResponseTransformer,
    url: '/api/background-tasks/{id}/stop',
    ...options
});

/**
 * Set how much the task writes without a card
 */
export const setBackgroundTaskLevel = <ThrowOnError extends boolean = false>(options: Options<SetBackgroundTaskLevelData, ThrowOnError>): RequestResult<SetBackgroundTaskLevelResponses, SetBackgroundTaskLevelErrors, ThrowOnError> => (options.client ?? client).put<SetBackgroundTaskLevelResponses, SetBackgroundTaskLevelErrors, ThrowOnError>({
    responseTransformer: setBackgroundTaskLevelResponseTransformer,
    url: '/api/background-tasks/{id}/confirmation',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The ready jobs the hub offers, in the owner's language
 */
export const listJobTemplates = <ThrowOnError extends boolean = false>(options?: Options<ListJobTemplatesData, ThrowOnError>): RequestResult<ListJobTemplatesResponses, ListJobTemplatesErrors, ThrowOnError> => (options?.client ?? client).get<ListJobTemplatesResponses, ListJobTemplatesErrors, ThrowOnError>({ url: '/api/job-templates', ...options });

/**
 * The owner's calendars; the first call creates the default one
 */
export const listCalendars = <ThrowOnError extends boolean = false>(options?: Options<ListCalendarsData, ThrowOnError>): RequestResult<ListCalendarsResponses, ListCalendarsErrors, ThrowOnError> => (options?.client ?? client).get<ListCalendarsResponses, ListCalendarsErrors, ThrowOnError>({ url: '/api/calendar/calendars', ...options });

/**
 * Create a calendar
 */
export const createCalendar = <ThrowOnError extends boolean = false>(options: Options<CreateCalendarData, ThrowOnError>): RequestResult<CreateCalendarResponses, CreateCalendarErrors, ThrowOnError> => (options.client ?? client).post<CreateCalendarResponses, CreateCalendarErrors, ThrowOnError>({
    url: '/api/calendar/calendars',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Delete a calendar with its events; the last calendar stays
 */
export const deleteCalendar = <ThrowOnError extends boolean = false>(options: Options<DeleteCalendarData, ThrowOnError>): RequestResult<DeleteCalendarResponses, DeleteCalendarErrors, ThrowOnError> => (options.client ?? client).delete<DeleteCalendarResponses, DeleteCalendarErrors, ThrowOnError>({ url: '/api/calendar/calendars/{id}', ...options });

/**
 * Rename a calendar, change its colour or make it the default
 */
export const updateCalendar = <ThrowOnError extends boolean = false>(options: Options<UpdateCalendarData, ThrowOnError>): RequestResult<UpdateCalendarResponses, UpdateCalendarErrors, ThrowOnError> => (options.client ?? client).patch<UpdateCalendarResponses, UpdateCalendarErrors, ThrowOnError>({
    url: '/api/calendar/calendars/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * What is on the calendar in a period, repeats unrolled into occurrences
 */
export const listCalendarEvents = <ThrowOnError extends boolean = false>(options: Options<ListCalendarEventsData, ThrowOnError>): RequestResult<ListCalendarEventsResponses, ListCalendarEventsErrors, ThrowOnError> => (options.client ?? client).get<ListCalendarEventsResponses, ListCalendarEventsErrors, ThrowOnError>({
    responseTransformer: listCalendarEventsResponseTransformer,
    url: '/api/calendar/events',
    ...options
});

/**
 * Create an event, single or repeating, with reminders
 */
export const createCalendarEvent = <ThrowOnError extends boolean = false>(options: Options<CreateCalendarEventData, ThrowOnError>): RequestResult<CreateCalendarEventResponses, CreateCalendarEventErrors, ThrowOnError> => (options.client ?? client).post<CreateCalendarEventResponses, CreateCalendarEventErrors, ThrowOnError>({
    responseTransformer: createCalendarEventResponseTransformer,
    url: '/api/calendar/events',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Delete an event, or with scope `this` one occurrence of a repeating event
 */
export const deleteCalendarEvent = <ThrowOnError extends boolean = false>(options: Options<DeleteCalendarEventData, ThrowOnError>): RequestResult<DeleteCalendarEventResponses, DeleteCalendarEventErrors, ThrowOnError> => (options.client ?? client).delete<DeleteCalendarEventResponses, DeleteCalendarEventErrors, ThrowOnError>({ url: '/api/calendar/events/{id}', ...options });

/**
 * One event as stored, with the occurrences of its series that were changed
 */
export const getCalendarEvent = <ThrowOnError extends boolean = false>(options: Options<GetCalendarEventData, ThrowOnError>): RequestResult<GetCalendarEventResponses, GetCalendarEventErrors, ThrowOnError> => (options.client ?? client).get<GetCalendarEventResponses, GetCalendarEventErrors, ThrowOnError>({
    responseTransformer: getCalendarEventResponseTransformer,
    url: '/api/calendar/events/{id}',
    ...options
});

/**
 * Change an event, or with scope `this` one occurrence of a repeating event
 */
export const updateCalendarEvent = <ThrowOnError extends boolean = false>(options: Options<UpdateCalendarEventData, ThrowOnError>): RequestResult<UpdateCalendarEventResponses, UpdateCalendarEventErrors, ThrowOnError> => (options.client ?? client).patch<UpdateCalendarEventResponses, UpdateCalendarEventErrors, ThrowOnError>({
    responseTransformer: updateCalendarEventResponseTransformer,
    url: '/api/calendar/events/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * How the owner wants the calendar to look; defaults until they change something
 */
export const getCalendarSettings = <ThrowOnError extends boolean = false>(options?: Options<GetCalendarSettingsData, ThrowOnError>): RequestResult<GetCalendarSettingsResponses, GetCalendarSettingsErrors, ThrowOnError> => (options?.client ?? client).get<GetCalendarSettingsResponses, GetCalendarSettingsErrors, ThrowOnError>({ url: '/api/calendar/settings', ...options });

/**
 * Save the view settings of the calendar
 */
export const updateCalendarSettings = <ThrowOnError extends boolean = false>(options: Options<UpdateCalendarSettingsData, ThrowOnError>): RequestResult<UpdateCalendarSettingsResponses, UpdateCalendarSettingsErrors, ThrowOnError> => (options.client ?? client).put<UpdateCalendarSettingsResponses, UpdateCalendarSettingsErrors, ThrowOnError>({
    url: '/api/calendar/settings',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The layers of the active modules
 */
export const listCalendarLayers = <ThrowOnError extends boolean = false>(options?: Options<ListCalendarLayersData, ThrowOnError>): RequestResult<ListCalendarLayersResponses, ListCalendarLayersErrors, ThrowOnError> => (options?.client ?? client).get<ListCalendarLayersResponses, ListCalendarLayersErrors, ThrowOnError>({ url: '/api/calendar/layers', ...options });

/**
 * What the layers put on the calendar in a period
 */
export const listCalendarLayerItems = <ThrowOnError extends boolean = false>(options: Options<ListCalendarLayerItemsData, ThrowOnError>): RequestResult<ListCalendarLayerItemsResponses, ListCalendarLayerItemsErrors, ThrowOnError> => (options.client ?? client).get<ListCalendarLayerItemsResponses, ListCalendarLayerItemsErrors, ThrowOnError>({ url: '/api/calendar/layers/items', ...options });

/**
 * Move or stretch an item of a layer; the module that owns it applies the change
 */
export const changeCalendarLayerItem = <ThrowOnError extends boolean = false>(options: Options<ChangeCalendarLayerItemData, ThrowOnError>): RequestResult<ChangeCalendarLayerItemResponses, ChangeCalendarLayerItemErrors, ThrowOnError> => (options.client ?? client).post<ChangeCalendarLayerItemResponses, ChangeCalendarLayerItemErrors, ThrowOnError>({
    url: '/api/calendar/layers/{layer}/changes',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Tick an item of a layer off, or take the tick back
 */
export const completeCalendarLayerItem = <ThrowOnError extends boolean = false>(options: Options<CompleteCalendarLayerItemData, ThrowOnError>): RequestResult<CompleteCalendarLayerItemResponses, CompleteCalendarLayerItemErrors, ThrowOnError> => (options.client ?? client).post<CompleteCalendarLayerItemResponses, CompleteCalendarLayerItemErrors, ThrowOnError>({
    url: '/api/calendar/layers/{layer}/completions',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The calendars other people shared with the account, each with its owner
 */
export const listSharedCalendars = <ThrowOnError extends boolean = false>(options?: Options<ListSharedCalendarsData, ThrowOnError>): RequestResult<ListSharedCalendarsResponses, ListSharedCalendarsErrors, ThrowOnError> => (options?.client ?? client).get<ListSharedCalendarsResponses, ListSharedCalendarsErrors, ThrowOnError>({ url: '/api/calendar/shared', ...options });

/**
 * What is on the shared calendars in a period, repeats unrolled into occurrences
 */
export const listSharedCalendarEvents = <ThrowOnError extends boolean = false>(options: Options<ListSharedCalendarEventsData, ThrowOnError>): RequestResult<ListSharedCalendarEventsResponses, ListSharedCalendarEventsErrors, ThrowOnError> => (options.client ?? client).get<ListSharedCalendarEventsResponses, ListSharedCalendarEventsErrors, ThrowOnError>({
    responseTransformer: listSharedCalendarEventsResponseTransformer,
    url: '/api/calendar/shared/events',
    ...options
});

/**
 * Delete an event of a shared calendar that may be edited, or with scope `this` one occurrence
 */
export const deleteSharedCalendarEvent = <ThrowOnError extends boolean = false>(options: Options<DeleteSharedCalendarEventData, ThrowOnError>): RequestResult<DeleteSharedCalendarEventResponses, DeleteSharedCalendarEventErrors, ThrowOnError> => (options.client ?? client).delete<DeleteSharedCalendarEventResponses, DeleteSharedCalendarEventErrors, ThrowOnError>({ url: '/api/calendar/shared/{calendarId}/events/{id}', ...options });

/**
 * One event of a shared calendar as stored
 */
export const getSharedCalendarEvent = <ThrowOnError extends boolean = false>(options: Options<GetSharedCalendarEventData, ThrowOnError>): RequestResult<GetSharedCalendarEventResponses, GetSharedCalendarEventErrors, ThrowOnError> => (options.client ?? client).get<GetSharedCalendarEventResponses, GetSharedCalendarEventErrors, ThrowOnError>({ url: '/api/calendar/shared/{calendarId}/events/{id}', ...options });

/**
 * Change an event of a shared calendar that may be edited, or with scope `this` one occurrence
 */
export const updateSharedCalendarEvent = <ThrowOnError extends boolean = false>(options: Options<UpdateSharedCalendarEventData, ThrowOnError>): RequestResult<UpdateSharedCalendarEventResponses, UpdateSharedCalendarEventErrors, ThrowOnError> => (options.client ?? client).patch<UpdateSharedCalendarEventResponses, UpdateSharedCalendarEventErrors, ThrowOnError>({
    url: '/api/calendar/shared/{calendarId}/events/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Create an event in a shared calendar that may be edited; it lands in the calendar of its owner
 */
export const createSharedCalendarEvent = <ThrowOnError extends boolean = false>(options: Options<CreateSharedCalendarEventData, ThrowOnError>): RequestResult<CreateSharedCalendarEventResponses, CreateSharedCalendarEventErrors, ThrowOnError> => (options.client ?? client).post<CreateSharedCalendarEventResponses, CreateSharedCalendarEventErrors, ThrowOnError>({
    url: '/api/calendar/shared/{calendarId}/events',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Drafts, plans and questions of the agent that wait for the owner, newest first
 */
export const listHomeDrafts = <ThrowOnError extends boolean = false>(options?: Options<ListHomeDraftsData, ThrowOnError>): RequestResult<ListHomeDraftsResponses, ListHomeDraftsErrors, ThrowOnError> => (options?.client ?? client).get<ListHomeDraftsResponses, ListHomeDraftsErrors, ThrowOnError>({
    responseTransformer: listHomeDraftsResponseTransformer,
    url: '/api/home/drafts',
    ...options
});

/**
 * The widgets of the main screen on a wide screen and on a phone
 */
export const getHomeLayout = <ThrowOnError extends boolean = false>(options?: Options<GetHomeLayoutData, ThrowOnError>): RequestResult<GetHomeLayoutResponses, GetHomeLayoutErrors, ThrowOnError> => (options?.client ?? client).get<GetHomeLayoutResponses, GetHomeLayoutErrors, ThrowOnError>({ url: '/api/home/layout', ...options });

/**
 * Change the main screen: a layout, its reset to the default, or the owner's own widgets
 *
 * A part left out stays as it is, a layout set to null goes back to the default one.
 */
export const updateHomeLayout = <ThrowOnError extends boolean = false>(options: Options<UpdateHomeLayoutData, ThrowOnError>): RequestResult<UpdateHomeLayoutResponses, UpdateHomeLayoutErrors, ThrowOnError> => (options.client ?? client).put<UpdateHomeLayoutResponses, UpdateHomeLayoutErrors, ThrowOnError>({
    url: '/api/home/layout',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Keep a view a chat showed on the main screen as the owner's own widget
 */
export const pinHomeWidget = <ThrowOnError extends boolean = false>(options: Options<PinHomeWidgetData, ThrowOnError>): RequestResult<PinHomeWidgetResponses, PinHomeWidgetErrors, ThrowOnError> => (options.client ?? client).post<PinHomeWidgetResponses, PinHomeWidgetErrors, ThrowOnError>({
    url: '/api/home/widgets',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Rename a widget of the owner's own, set the parameters of a view or the refresh
 *
 * New parameters of a pinned view are saved only if the view can be drawn with them, without a model.
 */
export const updateHomeWidget = <ThrowOnError extends boolean = false>(options: Options<UpdateHomeWidgetData, ThrowOnError>): RequestResult<UpdateHomeWidgetResponses, UpdateHomeWidgetErrors, ThrowOnError> => (options.client ?? client).put<UpdateHomeWidgetResponses, UpdateHomeWidgetErrors, ThrowOnError>({
    url: '/api/home/widgets/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The data of an assembled widget, computed from its read tools, no model takes part
 *
 * A failure of the data is not a failure of the request: it comes as `problem` beside the last drawing that worked.
 */
export const readHomeWidget = <ThrowOnError extends boolean = false>(options: Options<ReadHomeWidgetData, ThrowOnError>): RequestResult<ReadHomeWidgetResponses, ReadHomeWidgetErrors, ThrowOnError> => (options.client ?? client).get<ReadHomeWidgetResponses, ReadHomeWidgetErrors, ThrowOnError>({
    responseTransformer: readHomeWidgetResponseTransformer,
    url: '/api/home/widgets/{id}/data',
    ...options
});

/**
 * Draw one of the owner's own widgets with fresh data, no model takes part
 */
export const renderHomeWidget = <ThrowOnError extends boolean = false>(options: Options<RenderHomeWidgetData, ThrowOnError>): RequestResult<RenderHomeWidgetResponses, RenderHomeWidgetErrors, ThrowOnError> => (options.client ?? client).get<RenderHomeWidgetResponses, RenderHomeWidgetErrors, ThrowOnError>({ url: '/api/home/widgets/{id}/view', ...options });

/**
 * Keep an HTML artifact on the main screen as a widget, without any access to data
 */
export const pinHomePage = <ThrowOnError extends boolean = false>(options: Options<PinHomePageData, ThrowOnError>): RequestResult<PinHomePageResponses, PinHomePageErrors, ThrowOnError> => (options.client ?? client).post<PinHomePageResponses, PinHomePageErrors, ThrowOnError>({
    url: '/api/home/pages',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * An HTML widget: the latest page, the data it asks for and whether it is allowed
 */
export const getHomePage = <ThrowOnError extends boolean = false>(options: Options<GetHomePageData, ThrowOnError>): RequestResult<GetHomePageResponses, GetHomePageErrors, ThrowOnError> => (options.client ?? client).get<GetHomePageResponses, GetHomePageErrors, ThrowOnError>({ url: '/api/home/pages/{id}', ...options });

/**
 * Take the access to data away from an HTML widget
 */
export const revokeHomePage = <ThrowOnError extends boolean = false>(options: Options<RevokeHomePageData, ThrowOnError>): RequestResult<RevokeHomePageResponses, RevokeHomePageErrors, ThrowOnError> => (options.client ?? client).delete<RevokeHomePageResponses, RevokeHomePageErrors, ThrowOnError>({ url: '/api/home/pages/{id}/access', ...options });

/**
 * The owner lets the shown version of a page read the listed data
 */
export const allowHomePage = <ThrowOnError extends boolean = false>(options: Options<AllowHomePageData, ThrowOnError>): RequestResult<AllowHomePageResponses, AllowHomePageErrors, ThrowOnError> => (options.client ?? client).post<AllowHomePageResponses, AllowHomePageErrors, ThrowOnError>({
    url: '/api/home/pages/{id}/access',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The answers of the declared read tools, for the allowed version of a page only
 *
 * A failure of a tool is not a failure of the request: it comes as `problem` beside the last answers that worked.
 */
export const readHomePageData = <ThrowOnError extends boolean = false>(options: Options<ReadHomePageDataData, ThrowOnError>): RequestResult<ReadHomePageDataResponses, ReadHomePageDataErrors, ThrowOnError> => (options.client ?? client).get<ReadHomePageDataResponses, ReadHomePageDataErrors, ThrowOnError>({
    responseTransformer: readHomePageDataResponseTransformer,
    url: '/api/home/pages/{id}/data',
    ...options
});

/**
 * Forget everything an HTML page keeps, in the trash or not
 */
export const clearPageStorage = <ThrowOnError extends boolean = false>(options: Options<ClearPageStorageData, ThrowOnError>): RequestResult<ClearPageStorageResponses, ClearPageStorageErrors, ThrowOnError> => (options.client ?? client).delete<ClearPageStorageResponses, ClearPageStorageErrors, ThrowOnError>({ url: '/api/artifacts/{id}/storage', ...options });

/**
 * Everything an HTML page keeps
 */
export const readPageStorage = <ThrowOnError extends boolean = false>(options: Options<ReadPageStorageData, ThrowOnError>): RequestResult<ReadPageStorageResponses, ReadPageStorageErrors, ThrowOnError> => (options.client ?? client).get<ReadPageStorageResponses, ReadPageStorageErrors, ThrowOnError>({ url: '/api/artifacts/{id}/storage', ...options });

/**
 * Forget one value of an HTML page
 */
export const removePageStorage = <ThrowOnError extends boolean = false>(options: Options<RemovePageStorageData, ThrowOnError>): RequestResult<RemovePageStorageResponses, RemovePageStorageErrors, ThrowOnError> => (options.client ?? client).delete<RemovePageStorageResponses, RemovePageStorageErrors, ThrowOnError>({ url: '/api/artifacts/{id}/storage/{key}', ...options });

/**
 * Save one value of an HTML page
 */
export const writePageStorage = <ThrowOnError extends boolean = false>(options: Options<WritePageStorageData, ThrowOnError>): RequestResult<WritePageStorageResponses, WritePageStorageErrors, ThrowOnError> => (options.client ?? client).put<WritePageStorageResponses, WritePageStorageErrors, ThrowOnError>({
    url: '/api/artifacts/{id}/storage/{key}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The owner's themes, the built-in one and which of them is on
 */
export const listThemes = <ThrowOnError extends boolean = false>(options?: Options<ListThemesData, ThrowOnError>): RequestResult<ListThemesResponses, ListThemesErrors, ThrowOnError> => (options?.client ?? client).get<ListThemesResponses, ListThemesErrors, ThrowOnError>({ url: '/api/themes', ...options });

/**
 * Add a theme: a copy of another one or an imported file
 */
export const createTheme = <ThrowOnError extends boolean = false>(options: Options<CreateThemeData, ThrowOnError>): RequestResult<CreateThemeResponses, CreateThemeErrors, ThrowOnError> => (options.client ?? client).post<CreateThemeResponses, CreateThemeErrors, ThrowOnError>({
    url: '/api/themes',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The stylesheet of the theme that is on, empty for the built-in one
 */
export const getActiveThemeStyle = <ThrowOnError extends boolean = false>(options?: Options<GetActiveThemeStyleData, ThrowOnError>): RequestResult<GetActiveThemeStyleResponses, GetActiveThemeStyleErrors, ThrowOnError> => (options?.client ?? client).get<GetActiveThemeStyleResponses, GetActiveThemeStyleErrors, ThrowOnError>({ url: '/api/themes/active', ...options });

/**
 * Put a theme on, or go back to the built-in one with null
 */
export const activateTheme = <ThrowOnError extends boolean = false>(options: Options<ActivateThemeData, ThrowOnError>): RequestResult<ActivateThemeResponses, ActivateThemeErrors, ThrowOnError> => (options.client ?? client).put<ActivateThemeResponses, ActivateThemeErrors, ThrowOnError>({
    url: '/api/themes/active',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Remove a theme; if it was on, the built-in one comes back
 */
export const deleteTheme = <ThrowOnError extends boolean = false>(options: Options<DeleteThemeData, ThrowOnError>): RequestResult<DeleteThemeResponses, DeleteThemeErrors, ThrowOnError> => (options.client ?? client).delete<DeleteThemeResponses, DeleteThemeErrors, ThrowOnError>({ url: '/api/themes/{id}', ...options });

/**
 * Change the name or the tokens of a theme
 */
export const updateTheme = <ThrowOnError extends boolean = false>(options: Options<UpdateThemeData, ThrowOnError>): RequestResult<UpdateThemeResponses, UpdateThemeErrors, ThrowOnError> => (options.client ?? client).put<UpdateThemeResponses, UpdateThemeErrors, ThrowOnError>({
    url: '/api/themes/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Families of Google Fonts that have Cyrillic, by a part of the name
 */
export const searchFonts = <ThrowOnError extends boolean = false>(options?: Options<SearchFontsData, ThrowOnError>): RequestResult<SearchFontsResponses, SearchFontsErrors, ThrowOnError> => (options?.client ?? client).get<SearchFontsResponses, SearchFontsErrors, ThrowOnError>({ url: '/api/themes/fonts', ...options });

/**
 * One file of a font the hub has downloaded
 */
export const getFontFile = <ThrowOnError extends boolean = false>(options: Options<GetFontFileData, ThrowOnError>): RequestResult<GetFontFileResponses, GetFontFileErrors, ThrowOnError> => (options.client ?? client).get<GetFontFileResponses, GetFontFileErrors, ThrowOnError>({ url: '/api/themes/fonts/{slug}/{file}', ...options });

/**
 * The size of the text of chats
 */
export const getChatText = <ThrowOnError extends boolean = false>(options?: Options<GetChatTextData, ThrowOnError>): RequestResult<GetChatTextResponses, GetChatTextErrors, ThrowOnError> => (options?.client ?? client).get<GetChatTextResponses, GetChatTextErrors, ThrowOnError>({ url: '/api/appearance/chat-text', ...options });

/**
 * Change the size of the text of chats
 */
export const setChatText = <ThrowOnError extends boolean = false>(options: Options<SetChatTextData, ThrowOnError>): RequestResult<SetChatTextResponses, SetChatTextErrors, ThrowOnError> => (options.client ?? client).put<SetChatTextResponses, SetChatTextErrors, ThrowOnError>({
    url: '/api/appearance/chat-text',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The account's ordered tabs for the phone and Mini App, or the defaults
 */
export const getMobileNavigation = <ThrowOnError extends boolean = false>(options?: Options<GetMobileNavigationData, ThrowOnError>): RequestResult<GetMobileNavigationResponses, GetMobileNavigationErrors, ThrowOnError> => (options?.client ?? client).get<GetMobileNavigationResponses, GetMobileNavigationErrors, ThrowOnError>({ url: '/api/appearance/mobile-navigation', ...options });

/**
 * Set up to five mobile tabs in display order and choose whether to show labels and where the Mini App opens
 */
export const setMobileNavigation = <ThrowOnError extends boolean = false>(options: Options<SetMobileNavigationData, ThrowOnError>): RequestResult<SetMobileNavigationResponses, SetMobileNavigationErrors, ThrowOnError> => (options.client ?? client).put<SetMobileNavigationResponses, SetMobileNavigationErrors, ThrowOnError>({
    url: '/api/appearance/mobile-navigation',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Drafts and confirmations of modules that wait for the owner, newest first
 */
export const listModuleDrafts = <ThrowOnError extends boolean = false>(options?: Options<ListModuleDraftsData, ThrowOnError>): RequestResult<ListModuleDraftsResponses, ListModuleDraftsErrors, ThrowOnError> => (options?.client ?? client).get<ListModuleDraftsResponses, ListModuleDraftsErrors, ThrowOnError>({
    responseTransformer: listModuleDraftsResponseTransformer,
    url: '/api/drafts',
    ...options
});

/**
 * Propose a record of a module's entity; nothing is written until it is saved
 */
export const createModuleDraft = <ThrowOnError extends boolean = false>(options: Options<CreateModuleDraftData, ThrowOnError>): RequestResult<CreateModuleDraftResponses, CreateModuleDraftErrors, ThrowOnError> => (options.client ?? client).post<CreateModuleDraftResponses, CreateModuleDraftErrors, ThrowOnError>({
    responseTransformer: createModuleDraftResponseTransformer,
    url: '/api/drafts',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Change what a draft holds before it is saved
 */
export const updateModuleDraft = <ThrowOnError extends boolean = false>(options: Options<UpdateModuleDraftData, ThrowOnError>): RequestResult<UpdateModuleDraftResponses, UpdateModuleDraftErrors, ThrowOnError> => (options.client ?? client).patch<UpdateModuleDraftResponses, UpdateModuleDraftErrors, ThrowOnError>({
    responseTransformer: updateModuleDraftResponseTransformer,
    url: '/api/drafts/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Save a draft or confirm a write, or decline it
 */
export const decideModuleDraft = <ThrowOnError extends boolean = false>(options: Options<DecideModuleDraftData, ThrowOnError>): RequestResult<DecideModuleDraftResponses, DecideModuleDraftErrors, ThrowOnError> => (options.client ?? client).post<DecideModuleDraftResponses, DecideModuleDraftErrors, ThrowOnError>({
    responseTransformer: decideModuleDraftResponseTransformer,
    url: '/api/drafts/{id}/decision',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Undo a reversible write of a module screen inside its ten-minute window
 */
export const undoModuleDraft = <ThrowOnError extends boolean = false>(options: Options<UndoModuleDraftData, ThrowOnError>): RequestResult<UndoModuleDraftResponses, UndoModuleDraftErrors, ThrowOnError> => (options.client ?? client).post<UndoModuleDraftResponses, UndoModuleDraftErrors, ThrowOnError>({
    responseTransformer: undoModuleDraftResponseTransformer,
    url: '/api/drafts/{id}/undo',
    ...options
});

/**
 * Press a button of a module's screen, under the write policy of the agent
 *
 * A read and a reversible write run at once, every other write and deletion comes back as a card that waits for a decision.
 */
export const runModuleAction = <ThrowOnError extends boolean = false>(options: Options<RunModuleActionData, ThrowOnError>): RequestResult<RunModuleActionResponses, RunModuleActionErrors, ThrowOnError> => (options.client ?? client).post<RunModuleActionResponses, RunModuleActionErrors, ThrowOnError>({
    responseTransformer: runModuleActionResponseTransformer,
    url: '/api/module-actions',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The commands of the modules the account sees
 */
export const listModuleCommands = <ThrowOnError extends boolean = false>(options?: Options<ListModuleCommandsData, ThrowOnError>): RequestResult<ListModuleCommandsResponses, ListModuleCommandsErrors, ThrowOnError> => (options?.client ?? client).get<ListModuleCommandsResponses, ListModuleCommandsErrors, ThrowOnError>({ url: '/api/module-commands', ...options });

/**
 * Run a command of a module, under the write policy of the agent
 *
 * As in the bot: a read and a reversible write run at once, every other write and deletion comes back as a card that waits for a decision.
 */
export const runModuleCommand = <ThrowOnError extends boolean = false>(options: Options<RunModuleCommandData, ThrowOnError>): RequestResult<RunModuleCommandResponses, RunModuleCommandErrors, ThrowOnError> => (options.client ?? client).post<RunModuleCommandResponses, RunModuleCommandErrors, ThrowOnError>({
    url: '/api/module-commands',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The strings of a module in the owner's language
 */
export const getModuleMessages = <ThrowOnError extends boolean = false>(options: Options<GetModuleMessagesData, ThrowOnError>): RequestResult<GetModuleMessagesResponses, GetModuleMessagesErrors, ThrowOnError> => (options.client ?? client).get<GetModuleMessagesResponses, GetModuleMessagesErrors, ThrowOnError>({ url: '/api/module-ui/{slug}/messages', ...options });

/**
 * Draw a view of a module as a UI schema
 */
export const renderModuleView = <ThrowOnError extends boolean = false>(options: Options<RenderModuleViewData, ThrowOnError>): RequestResult<RenderModuleViewResponses, RenderModuleViewErrors, ThrowOnError> => (options.client ?? client).post<RenderModuleViewResponses, RenderModuleViewErrors, ThrowOnError>({
    url: '/api/module-ui/{slug}/views',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * What is linked to a record
 */
export const listRecordLinks = <ThrowOnError extends boolean = false>(options: Options<ListRecordLinksData, ThrowOnError>): RequestResult<ListRecordLinksResponses, ListRecordLinksErrors, ThrowOnError> => (options.client ?? client).get<ListRecordLinksResponses, ListRecordLinksErrors, ThrowOnError>({ url: '/api/links', ...options });

/**
 * Link two records; linking them again returns the same link
 */
export const createRecordLink = <ThrowOnError extends boolean = false>(options: Options<CreateRecordLinkData, ThrowOnError>): RequestResult<CreateRecordLinkResponses, CreateRecordLinkErrors, ThrowOnError> => (options.client ?? client).post<CreateRecordLinkResponses, CreateRecordLinkErrors, ThrowOnError>({
    url: '/api/links',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Records that may still be linked to a record, by words or the newest ones
 */
export const findLinkCandidates = <ThrowOnError extends boolean = false>(options: Options<FindLinkCandidatesData, ThrowOnError>): RequestResult<FindLinkCandidatesResponses, FindLinkCandidatesErrors, ThrowOnError> => (options.client ?? client).get<FindLinkCandidatesResponses, FindLinkCandidatesErrors, ThrowOnError>({ url: '/api/links/candidates', ...options });

/**
 * Remove a link; both records stay
 */
export const deleteRecordLink = <ThrowOnError extends boolean = false>(options: Options<DeleteRecordLinkData, ThrowOnError>): RequestResult<DeleteRecordLinkResponses, DeleteRecordLinkErrors, ThrowOnError> => (options.client ?? client).delete<DeleteRecordLinkResponses, DeleteRecordLinkErrors, ThrowOnError>({ url: '/api/links/{id}', ...options });

/**
 * The installed skills and the connected MCP servers with their tools
 */
export const listExtensions = <ThrowOnError extends boolean = false>(options?: Options<ListExtensionsData, ThrowOnError>): RequestResult<ListExtensionsResponses, ListExtensionsErrors, ThrowOnError> => (options?.client ?? client).get<ListExtensionsResponses, ListExtensionsErrors, ThrowOnError>({
    responseTransformer: listExtensionsResponseTransformer,
    url: '/api/extensions',
    ...options
});

/**
 * Skills of the known catalogs that mention the words of the query
 */
export const searchSkillCatalog = <ThrowOnError extends boolean = false>(options?: Options<SearchSkillCatalogData, ThrowOnError>): RequestResult<SearchSkillCatalogResponses, SearchSkillCatalogErrors, ThrowOnError> => (options?.client ?? client).get<SearchSkillCatalogResponses, SearchSkillCatalogErrors, ThrowOnError>({ url: '/api/extensions/catalog', ...options });

/**
 * Active latest servers of the official MCP Registry whose name matches the query
 */
export const searchMcpRegistry = <ThrowOnError extends boolean = false>(options?: Options<SearchMcpRegistryData, ThrowOnError>): RequestResult<SearchMcpRegistryResponses, SearchMcpRegistryErrors, ThrowOnError> => (options?.client ?? client).get<SearchMcpRegistryResponses, SearchMcpRegistryErrors, ThrowOnError>({ url: '/api/extensions/registry', ...options });

/**
 * The latest calls the agent made to extensions, newest first
 */
export const listExtensionCalls = <ThrowOnError extends boolean = false>(options?: Options<ListExtensionCallsData, ThrowOnError>): RequestResult<ListExtensionCallsResponses, ListExtensionCallsErrors, ThrowOnError> => (options?.client ?? client).get<ListExtensionCallsResponses, ListExtensionCallsErrors, ThrowOnError>({
    responseTransformer: listExtensionCallsResponseTransformer,
    url: '/api/extensions/journal',
    ...options
});

/**
 * Install a skill from the catalog, by address or from a file; the same name is replaced
 */
export const installSkill = <ThrowOnError extends boolean = false>(options: Options<InstallSkillData, ThrowOnError>): RequestResult<InstallSkillResponses, InstallSkillErrors, ThrowOnError> => (options.client ?? client).post<InstallSkillResponses, InstallSkillErrors, ThrowOnError>({
    responseTransformer: installSkillResponseTransformer,
    url: '/api/extensions/skills',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Delete a skill with its files and keys
 */
export const removeSkill = <ThrowOnError extends boolean = false>(options: Options<RemoveSkillData, ThrowOnError>): RequestResult<RemoveSkillResponses, RemoveSkillErrors, ThrowOnError> => (options.client ?? client).delete<RemoveSkillResponses, RemoveSkillErrors, ThrowOnError>({ url: '/api/extensions/skills/{id}', ...options });

/**
 * Switch a skill on or off and fill in its keys
 */
export const changeSkill = <ThrowOnError extends boolean = false>(options: Options<ChangeSkillData, ThrowOnError>): RequestResult<ChangeSkillResponses, ChangeSkillErrors, ThrowOnError> => (options.client ?? client).patch<ChangeSkillResponses, ChangeSkillErrors, ThrowOnError>({
    responseTransformer: changeSkillResponseTransformer,
    url: '/api/extensions/skills/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Download a skill again from where it came from
 */
export const updateSkill = <ThrowOnError extends boolean = false>(options: Options<UpdateSkillData, ThrowOnError>): RequestResult<UpdateSkillResponses, UpdateSkillErrors, ThrowOnError> => (options.client ?? client).post<UpdateSkillResponses, UpdateSkillErrors, ThrowOnError>({
    responseTransformer: updateSkillResponseTransformer,
    url: '/api/extensions/skills/{id}/update',
    ...options
});

/**
 * Add an MCP server and queue its first check; answers at once with its id, the outcome appears in the list
 */
export const addMcpServer = <ThrowOnError extends boolean = false>(options: Options<AddMcpServerData, ThrowOnError>): RequestResult<AddMcpServerResponses, AddMcpServerErrors, ThrowOnError> => (options.client ?? client).post<AddMcpServerResponses, AddMcpServerErrors, ThrowOnError>({
    responseTransformer: addMcpServerResponseTransformer,
    url: '/api/extensions/servers',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Disconnect a server and forget its keys
 */
export const removeMcpServer = <ThrowOnError extends boolean = false>(options: Options<RemoveMcpServerData, ThrowOnError>): RequestResult<RemoveMcpServerResponses, RemoveMcpServerErrors, ThrowOnError> => (options.client ?? client).delete<RemoveMcpServerResponses, RemoveMcpServerErrors, ThrowOnError>({ url: '/api/extensions/servers/{id}', ...options });

/**
 * Switch a server on or off, choose whether writes ask first, fill in its keys
 */
export const changeMcpServer = <ThrowOnError extends boolean = false>(options: Options<ChangeMcpServerData, ThrowOnError>): RequestResult<ChangeMcpServerResponses, ChangeMcpServerErrors, ThrowOnError> => (options.client ?? client).patch<ChangeMcpServerResponses, ChangeMcpServerErrors, ThrowOnError>({
    responseTransformer: changeMcpServerResponseTransformer,
    url: '/api/extensions/servers/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Queue a new connection to a server; its status and tools change when the check ends
 */
export const checkMcpServer = <ThrowOnError extends boolean = false>(options: Options<CheckMcpServerData, ThrowOnError>): RequestResult<CheckMcpServerResponses, CheckMcpServerErrors, ThrowOnError> => (options.client ?? client).post<CheckMcpServerResponses, CheckMcpServerErrors, ThrowOnError>({
    responseTransformer: checkMcpServerResponseTransformer,
    url: '/api/extensions/servers/{id}/check',
    ...options
});

/**
 * Take the latest version of a server from the registry, keeping its keys, and queue its check
 */
export const updateMcpServer = <ThrowOnError extends boolean = false>(options: Options<UpdateMcpServerData, ThrowOnError>): RequestResult<UpdateMcpServerResponses, UpdateMcpServerErrors, ThrowOnError> => (options.client ?? client).post<UpdateMcpServerResponses, UpdateMcpServerErrors, ThrowOnError>({
    responseTransformer: updateMcpServerResponseTransformer,
    url: '/api/extensions/servers/{id}/update',
    ...options
});

/**
 * Start the sign-in of a remote server through its OAuth
 */
export const authorizeMcpServer = <ThrowOnError extends boolean = false>(options: Options<AuthorizeMcpServerData, ThrowOnError>): RequestResult<AuthorizeMcpServerResponses, AuthorizeMcpServerErrors, ThrowOnError> => (options.client ?? client).post<AuthorizeMcpServerResponses, AuthorizeMcpServerErrors, ThrowOnError>({ url: '/api/extensions/servers/{id}/authorize', ...options });

/**
 * The return from the sign-in of an MCP server; answers with a redirect to the settings
 */
export const completeMcpAuthorization = <ThrowOnError extends boolean = false>(options?: Options<CompleteMcpAuthorizationData, ThrowOnError>): RequestResult<unknown, CompleteMcpAuthorizationErrors, ThrowOnError> => (options?.client ?? client).get<unknown, CompleteMcpAuthorizationErrors, ThrowOnError>({ url: '/api/extensions/oauth/callback', ...options });

/**
 * The MCP servers of this account, and whether it may connect them
 */
export const listOwnMcpServers = <ThrowOnError extends boolean = false>(options?: Options<ListOwnMcpServersData, ThrowOnError>): RequestResult<ListOwnMcpServersResponses, ListOwnMcpServersErrors, ThrowOnError> => (options?.client ?? client).get<ListOwnMcpServersResponses, ListOwnMcpServersErrors, ThrowOnError>({
    responseTransformer: listOwnMcpServersResponseTransformer,
    url: '/api/mcp/servers',
    ...options
});

/**
 * Add a remote MCP server of one's own and queue its first check
 */
export const addOwnMcpServer = <ThrowOnError extends boolean = false>(options: Options<AddOwnMcpServerData, ThrowOnError>): RequestResult<AddOwnMcpServerResponses, AddOwnMcpServerErrors, ThrowOnError> => (options.client ?? client).post<AddOwnMcpServerResponses, AddOwnMcpServerErrors, ThrowOnError>({
    responseTransformer: addOwnMcpServerResponseTransformer,
    url: '/api/mcp/servers',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Servers of the official MCP Registry, for an account that may connect them
 */
export const searchOwnMcpRegistry = <ThrowOnError extends boolean = false>(options?: Options<SearchOwnMcpRegistryData, ThrowOnError>): RequestResult<SearchOwnMcpRegistryResponses, SearchOwnMcpRegistryErrors, ThrowOnError> => (options?.client ?? client).get<SearchOwnMcpRegistryResponses, SearchOwnMcpRegistryErrors, ThrowOnError>({ url: '/api/mcp/registry', ...options });

/**
 * Disconnect a server and forget its keys
 */
export const removeOwnMcpServer = <ThrowOnError extends boolean = false>(options: Options<RemoveOwnMcpServerData, ThrowOnError>): RequestResult<RemoveOwnMcpServerResponses, RemoveOwnMcpServerErrors, ThrowOnError> => (options.client ?? client).delete<RemoveOwnMcpServerResponses, RemoveOwnMcpServerErrors, ThrowOnError>({ url: '/api/mcp/servers/{id}', ...options });

/**
 * Switch a server on or off, choose whether writes ask first, fill in its keys
 */
export const changeOwnMcpServer = <ThrowOnError extends boolean = false>(options: Options<ChangeOwnMcpServerData, ThrowOnError>): RequestResult<ChangeOwnMcpServerResponses, ChangeOwnMcpServerErrors, ThrowOnError> => (options.client ?? client).patch<ChangeOwnMcpServerResponses, ChangeOwnMcpServerErrors, ThrowOnError>({
    responseTransformer: changeOwnMcpServerResponseTransformer,
    url: '/api/mcp/servers/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Queue a new connection to a server
 */
export const checkOwnMcpServer = <ThrowOnError extends boolean = false>(options: Options<CheckOwnMcpServerData, ThrowOnError>): RequestResult<CheckOwnMcpServerResponses, CheckOwnMcpServerErrors, ThrowOnError> => (options.client ?? client).post<CheckOwnMcpServerResponses, CheckOwnMcpServerErrors, ThrowOnError>({
    responseTransformer: checkOwnMcpServerResponseTransformer,
    url: '/api/mcp/servers/{id}/check',
    ...options
});

/**
 * Take the latest version of a server from the registry and queue its check
 */
export const updateOwnMcpServer = <ThrowOnError extends boolean = false>(options: Options<UpdateOwnMcpServerData, ThrowOnError>): RequestResult<UpdateOwnMcpServerResponses, UpdateOwnMcpServerErrors, ThrowOnError> => (options.client ?? client).post<UpdateOwnMcpServerResponses, UpdateOwnMcpServerErrors, ThrowOnError>({
    responseTransformer: updateOwnMcpServerResponseTransformer,
    url: '/api/mcp/servers/{id}/update',
    ...options
});

/**
 * Start the sign-in of a remote server through its OAuth
 */
export const authorizeOwnMcpServer = <ThrowOnError extends boolean = false>(options: Options<AuthorizeOwnMcpServerData, ThrowOnError>): RequestResult<AuthorizeOwnMcpServerResponses, AuthorizeOwnMcpServerErrors, ThrowOnError> => (options.client ?? client).post<AuthorizeOwnMcpServerResponses, AuthorizeOwnMcpServerErrors, ThrowOnError>({ url: '/api/mcp/servers/{id}/authorize', ...options });

/**
 * The return from the sign-in of an own MCP server; redirects to the settings
 */
export const completeOwnMcpAuthorization = <ThrowOnError extends boolean = false>(options?: Options<CompleteOwnMcpAuthorizationData, ThrowOnError>): RequestResult<unknown, CompleteOwnMcpAuthorizationErrors, ThrowOnError> => (options?.client ?? client).get<unknown, CompleteOwnMcpAuthorizationErrors, ThrowOnError>({ url: '/api/mcp/oauth/callback', ...options });

/**
 * Every account with its spending, amounts and error codes, never its content
 */
export const listAccounts = <ThrowOnError extends boolean = false>(options?: Options<ListAccountsData, ThrowOnError>): RequestResult<ListAccountsResponses, ListAccountsErrors, ThrowOnError> => (options?.client ?? client).get<ListAccountsResponses, ListAccountsErrors, ThrowOnError>({
    responseTransformer: listAccountsResponseTransformer,
    url: '/api/accounts',
    ...options
});

/**
 * Who may make an account
 */
export const getRegistration = <ThrowOnError extends boolean = false>(options?: Options<GetRegistrationData, ThrowOnError>): RequestResult<GetRegistrationResponses, GetRegistrationErrors, ThrowOnError> => (options?.client ?? client).get<GetRegistrationResponses, GetRegistrationErrors, ThrowOnError>({ url: '/api/accounts/registration', ...options });

/**
 * Close registration or open it to invitations
 */
export const setRegistration = <ThrowOnError extends boolean = false>(options: Options<SetRegistrationData, ThrowOnError>): RequestResult<SetRegistrationResponses, SetRegistrationErrors, ThrowOnError> => (options.client ?? client).put<SetRegistrationResponses, SetRegistrationErrors, ThrowOnError>({
    url: '/api/accounts/registration',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The latest invitations
 */
export const listInvites = <ThrowOnError extends boolean = false>(options?: Options<ListInvitesData, ThrowOnError>): RequestResult<ListInvitesResponses, ListInvitesErrors, ThrowOnError> => (options?.client ?? client).get<ListInvitesResponses, ListInvitesErrors, ThrowOnError>({
    responseTransformer: listInvitesResponseTransformer,
    url: '/api/accounts/invites',
    ...options
});

/**
 * Make an invitation; its links are in this answer only
 */
export const createInvite = <ThrowOnError extends boolean = false>(options: Options<CreateInviteData, ThrowOnError>): RequestResult<CreateInviteResponses, CreateInviteErrors, ThrowOnError> => (options.client ?? client).post<CreateInviteResponses, CreateInviteErrors, ThrowOnError>({
    responseTransformer: createInviteResponseTransformer,
    url: '/api/accounts/invites',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Stop an invitation from bringing anybody else
 */
export const revokeInvite = <ThrowOnError extends boolean = false>(options: Options<RevokeInviteData, ThrowOnError>): RequestResult<RevokeInviteResponses, RevokeInviteErrors, ThrowOnError> => (options.client ?? client).delete<RevokeInviteResponses, RevokeInviteErrors, ThrowOnError>({ url: '/api/accounts/invites/{id}', ...options });

/**
 * Take away every way in and stop what runs; the data stays
 */
export const blockAccount = <ThrowOnError extends boolean = false>(options: Options<BlockAccountData, ThrowOnError>): RequestResult<BlockAccountResponses, BlockAccountErrors, ThrowOnError> => (options.client ?? client).post<BlockAccountResponses, BlockAccountErrors, ThrowOnError>({
    responseTransformer: blockAccountResponseTransformer,
    url: '/api/accounts/{id}/block',
    ...options
});

/**
 * Let a blocked account sign in again
 */
export const unblockAccount = <ThrowOnError extends boolean = false>(options: Options<UnblockAccountData, ThrowOnError>): RequestResult<UnblockAccountResponses, UnblockAccountErrors, ThrowOnError> => (options.client ?? client).post<UnblockAccountResponses, UnblockAccountErrors, ThrowOnError>({
    responseTransformer: unblockAccountResponseTransformer,
    url: '/api/accounts/{id}/unblock',
    ...options
});

/**
 * The name, handle and picture of the account and whether Telegram supplies them
 */
export const getAccountProfile = <ThrowOnError extends boolean = false>(options?: Options<GetAccountProfileData, ThrowOnError>): RequestResult<GetAccountProfileResponses, GetAccountProfileErrors, ThrowOnError> => (options?.client ?? client).get<GetAccountProfileResponses, GetAccountProfileErrors, ThrowOnError>({
    responseTransformer: getAccountProfileResponseTransformer,
    url: '/api/account/profile',
    ...options
});

/**
 * Choose the name and whether Telegram supplies the profile
 */
export const setAccountProfile = <ThrowOnError extends boolean = false>(options: Options<SetAccountProfileData, ThrowOnError>): RequestResult<SetAccountProfileResponses, SetAccountProfileErrors, ThrowOnError> => (options.client ?? client).put<SetAccountProfileResponses, SetAccountProfileErrors, ThrowOnError>({
    responseTransformer: setAccountProfileResponseTransformer,
    url: '/api/account/profile',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The small picture of an account, for its owner, an administrator and people who share with it
 */
export const getAvatar = <ThrowOnError extends boolean = false>(options: Options<GetAvatarData, ThrowOnError>): RequestResult<GetAvatarResponses, GetAvatarErrors, ThrowOnError> => (options.client ?? client).get<GetAvatarResponses, GetAvatarErrors, ThrowOnError>({ url: '/api/avatars/{userId}', ...options });

/**
 * Delete this account with its data, files, schedules, grants and sign-ins at once; nothing of it is left but a line without content
 */
export const deleteOwnAccount = <ThrowOnError extends boolean = false>(options: Options<DeleteOwnAccountData, ThrowOnError>): RequestResult<DeleteOwnAccountResponses, DeleteOwnAccountErrors, ThrowOnError> => (options.client ?? client).post<DeleteOwnAccountResponses, DeleteOwnAccountErrors, ThrowOnError>({
    url: '/api/account/delete',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Delete another account with its data, files, schedules, grants and sign-ins; nothing of it is left but a line without content
 */
export const deleteAccount = <ThrowOnError extends boolean = false>(options: Options<DeleteAccountData, ThrowOnError>): RequestResult<DeleteAccountResponses, DeleteAccountErrors, ThrowOnError> => (options.client ?? client).post<DeleteAccountResponses, DeleteAccountErrors, ThrowOnError>({
    url: '/api/accounts/{id}/delete',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The named sets of rights an invitation can be made with
 */
export const listRightsProfiles = <ThrowOnError extends boolean = false>(options?: Options<ListRightsProfilesData, ThrowOnError>): RequestResult<ListRightsProfilesResponses, ListRightsProfilesErrors, ThrowOnError> => (options?.client ?? client).get<ListRightsProfilesResponses, ListRightsProfilesErrors, ThrowOnError>({ url: '/api/accounts/profiles', ...options });

/**
 * Keep a set of rights under a name
 */
export const createRightsProfile = <ThrowOnError extends boolean = false>(options: Options<CreateRightsProfileData, ThrowOnError>): RequestResult<CreateRightsProfileResponses, CreateRightsProfileErrors, ThrowOnError> => (options.client ?? client).post<CreateRightsProfileResponses, CreateRightsProfileErrors, ThrowOnError>({
    url: '/api/accounts/profiles',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Forget a profile
 */
export const deleteRightsProfile = <ThrowOnError extends boolean = false>(options: Options<DeleteRightsProfileData, ThrowOnError>): RequestResult<DeleteRightsProfileResponses, DeleteRightsProfileErrors, ThrowOnError> => (options.client ?? client).delete<DeleteRightsProfileResponses, DeleteRightsProfileErrors, ThrowOnError>({ url: '/api/accounts/profiles/{id}', ...options });

/**
 * Change a profile; accounts and invitations made with it keep what they have
 */
export const updateRightsProfile = <ThrowOnError extends boolean = false>(options: Options<UpdateRightsProfileData, ThrowOnError>): RequestResult<UpdateRightsProfileResponses, UpdateRightsProfileErrors, ThrowOnError> => (options.client ?? client).put<UpdateRightsProfileResponses, UpdateRightsProfileErrors, ThrowOnError>({
    url: '/api/accounts/profiles/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Say what an account may do; it holds from its next request on
 */
export const setAccountRights = <ThrowOnError extends boolean = false>(options: Options<SetAccountRightsData, ThrowOnError>): RequestResult<SetAccountRightsResponses, SetAccountRightsErrors, ThrowOnError> => (options.client ?? client).put<SetAccountRightsResponses, SetAccountRightsErrors, ThrowOnError>({
    url: '/api/accounts/{id}/rights',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * What the account that asks may do
 */
export const getMyRights = <ThrowOnError extends boolean = false>(options?: Options<GetMyRightsData, ThrowOnError>): RequestResult<GetMyRightsResponses, GetMyRightsErrors, ThrowOnError> => (options?.client ?? client).get<GetMyRightsResponses, GetMyRightsErrors, ThrowOnError>({ url: '/api/account/rights', ...options });

/**
 * The accounts of the hub by name, whom something can be offered to
 */
export const listSharePeople = <ThrowOnError extends boolean = false>(options?: Options<ListSharePeopleData, ThrowOnError>): RequestResult<ListSharePeopleResponses, ListSharePeopleErrors, ThrowOnError> => (options?.client ?? client).get<ListSharePeopleResponses, ListSharePeopleErrors, ThrowOnError>({ url: '/api/sharing/people', ...options });

/**
 * What the account has offered or opened to others
 */
export const listSharesGiven = <ThrowOnError extends boolean = false>(options?: Options<ListSharesGivenData, ThrowOnError>): RequestResult<ListSharesGivenResponses, ListSharesGivenErrors, ThrowOnError> => (options?.client ?? client).get<ListSharesGivenResponses, ListSharesGivenErrors, ThrowOnError>({
    responseTransformer: listSharesGivenResponseTransformer,
    url: '/api/sharing/given',
    ...options
});

/**
 * What others offered or opened to the account
 */
export const listSharesReceived = <ThrowOnError extends boolean = false>(options?: Options<ListSharesReceivedData, ThrowOnError>): RequestResult<ListSharesReceivedResponses, ListSharesReceivedErrors, ThrowOnError> => (options?.client ?? client).get<ListSharesReceivedResponses, ListSharesReceivedErrors, ThrowOnError>({
    responseTransformer: listSharesReceivedResponseTransformer,
    url: '/api/sharing/received',
    ...options
});

/**
 * The people whose offers of sharing the account does not receive
 */
export const listMutedShareSenders = <ThrowOnError extends boolean = false>(options?: Options<ListMutedShareSendersData, ThrowOnError>): RequestResult<ListMutedShareSendersResponses, ListMutedShareSendersErrors, ThrowOnError> => (options?.client ?? client).get<ListMutedShareSendersResponses, ListMutedShareSendersErrors, ThrowOnError>({ url: '/api/sharing/muted', ...options });

/**
 * Receive offers from a person again
 */
export const unmuteShareSender = <ThrowOnError extends boolean = false>(options: Options<UnmuteShareSenderData, ThrowOnError>): RequestResult<UnmuteShareSenderResponses, UnmuteShareSenderErrors, ThrowOnError> => (options.client ?? client).delete<UnmuteShareSenderResponses, UnmuteShareSenderErrors, ThrowOnError>({ url: '/api/sharing/muted/{id}', ...options });

/**
 * Stop receiving offers from a person; offers that wait from them are taken away
 */
export const muteShareSender = <ThrowOnError extends boolean = false>(options: Options<MuteShareSenderData, ThrowOnError>): RequestResult<MuteShareSenderResponses, MuteShareSenderErrors, ThrowOnError> => (options.client ?? client).put<MuteShareSenderResponses, MuteShareSenderErrors, ThrowOnError>({ url: '/api/sharing/muted/{id}', ...options });

/**
 * Offer a thing of the account to another one for reading; it shows nothing until accepted
 */
export const offerShare = <ThrowOnError extends boolean = false>(options: Options<OfferShareData, ThrowOnError>): RequestResult<OfferShareResponses, OfferShareErrors, ThrowOnError> => (options.client ?? client).post<OfferShareResponses, OfferShareErrors, ThrowOnError>({
    url: '/api/sharing/offers',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Accept an offer, so that what it names shows in the account
 */
export const acceptShare = <ThrowOnError extends boolean = false>(options: Options<AcceptShareData, ThrowOnError>): RequestResult<AcceptShareResponses, AcceptShareErrors, ThrowOnError> => (options.client ?? client).post<AcceptShareResponses, AcceptShareErrors, ThrowOnError>({ url: '/api/sharing/{id}/accept', ...options });

/**
 * Turn an offer down
 */
export const declineShare = <ThrowOnError extends boolean = false>(options: Options<DeclineShareData, ThrowOnError>): RequestResult<DeclineShareResponses, DeclineShareErrors, ThrowOnError> => (options.client ?? client).post<DeclineShareResponses, DeclineShareErrors, ThrowOnError>({ url: '/api/sharing/{id}/decline', ...options });

/**
 * Give up access that was given to the account
 */
export const leaveShare = <ThrowOnError extends boolean = false>(options: Options<LeaveShareData, ThrowOnError>): RequestResult<LeaveShareResponses, LeaveShareErrors, ThrowOnError> => (options.client ?? client).post<LeaveShareResponses, LeaveShareErrors, ThrowOnError>({ url: '/api/sharing/{id}/leave', ...options });

/**
 * Let the assistant of the recipient read what was shared, or not
 */
export const setShareAssistant = <ThrowOnError extends boolean = false>(options: Options<SetShareAssistantData, ThrowOnError>): RequestResult<SetShareAssistantResponses, SetShareAssistantErrors, ThrowOnError> => (options.client ?? client).put<SetShareAssistantResponses, SetShareAssistantErrors, ThrowOnError>({
    url: '/api/sharing/{id}/assistant',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Count what was shared in the calendar and the free time of the recipient, or not
 */
export const setShareInBrief = <ThrowOnError extends boolean = false>(options: Options<SetShareInBriefData, ThrowOnError>): RequestResult<SetShareInBriefResponses, SetShareInBriefErrors, ThrowOnError> => (options.client ?? client).put<SetShareInBriefResponses, SetShareInBriefErrors, ThrowOnError>({
    url: '/api/sharing/{id}/in-brief',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Let the recipient only read what was shared, or also change what lies inside
 */
export const setShareLevel = <ThrowOnError extends boolean = false>(options: Options<SetShareLevelData, ThrowOnError>): RequestResult<SetShareLevelResponses, SetShareLevelErrors, ThrowOnError> => (options.client ?? client).put<SetShareLevelResponses, SetShareLevelErrors, ThrowOnError>({
    url: '/api/sharing/{id}/level',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Hear of the changes an editor makes inside what was shared, or not
 */
export const setShareNotifyOwner = <ThrowOnError extends boolean = false>(options: Options<SetShareNotifyOwnerData, ThrowOnError>): RequestResult<SetShareNotifyOwnerResponses, SetShareNotifyOwnerErrors, ThrowOnError> => (options.client ?? client).put<SetShareNotifyOwnerResponses, SetShareNotifyOwnerErrors, ThrowOnError>({
    url: '/api/sharing/{id}/notify',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Take access back or withdraw an offer
 */
export const revokeShare = <ThrowOnError extends boolean = false>(options: Options<RevokeShareData, ThrowOnError>): RequestResult<RevokeShareResponses, RevokeShareErrors, ThrowOnError> => (options.client ?? client).delete<RevokeShareResponses, RevokeShareErrors, ThrowOnError>({ url: '/api/sharing/{id}', ...options });

/**
 * Installs and updates waiting for the administrator's yes, each with every right it asks for
 */
export const listModuleInstallRequests = <ThrowOnError extends boolean = false>(options?: Options<ListModuleInstallRequestsData, ThrowOnError>): RequestResult<ListModuleInstallRequestsResponses, ListModuleInstallRequestsErrors, ThrowOnError> => (options?.client ?? client).get<ListModuleInstallRequestsResponses, ListModuleInstallRequestsErrors, ThrowOnError>({
    responseTransformer: listModuleInstallRequestsResponseTransformer,
    url: '/api/modules/install-requests',
    ...options
});

/**
 * Install a waiting package: the same yes as the one in Telegram, behind a fresh second factor
 *
 * A request answered, withdrawn or past its day is refused with `MODULE_INSTALL_REQUEST_GONE`; one whose installed version changed since with `MODULE_INSTALL_REQUEST_STALE`.
 */
export const approveModuleInstallRequest = <ThrowOnError extends boolean = false>(options: Options<ApproveModuleInstallRequestData, ThrowOnError>): RequestResult<ApproveModuleInstallRequestResponses, ApproveModuleInstallRequestErrors, ThrowOnError> => (options.client ?? client).post<ApproveModuleInstallRequestResponses, ApproveModuleInstallRequestErrors, ThrowOnError>({
    responseTransformer: approveModuleInstallRequestResponseTransformer,
    url: '/api/modules/install-requests/{id}/approve',
    ...options
});

/**
 * Refuse a waiting package; its file is dropped and nothing is installed
 */
export const declineModuleInstallRequest = <ThrowOnError extends boolean = false>(options: Options<DeclineModuleInstallRequestData, ThrowOnError>): RequestResult<DeclineModuleInstallRequestResponses, DeclineModuleInstallRequestErrors, ThrowOnError> => (options.client ?? client).post<DeclineModuleInstallRequestResponses, DeclineModuleInstallRequestErrors, ThrowOnError>({ url: '/api/modules/install-requests/{id}/decline', ...options });

/**
 * Ask to sign in; the request is confirmed by its code typed to the bot
 */
export const createLoginChallenge = <ThrowOnError extends boolean = false>(options?: Options<CreateLoginChallengeData, ThrowOnError>): RequestResult<CreateLoginChallengeResponses, CreateLoginChallengeErrors, ThrowOnError> => (options?.client ?? client).post<CreateLoginChallengeResponses, CreateLoginChallengeErrors, ThrowOnError>({
    responseTransformer: createLoginChallengeResponseTransformer,
    url: '/api/auth/challenges',
    ...options
});

/**
 * Check whether the request was confirmed; the first poll after that sets the session cookie
 */
export const pollLoginChallenge = <ThrowOnError extends boolean = false>(options: Options<PollLoginChallengeData, ThrowOnError>): RequestResult<PollLoginChallengeResponses, PollLoginChallengeErrors, ThrowOnError> => (options.client ?? client).post<PollLoginChallengeResponses, PollLoginChallengeErrors, ThrowOnError>({
    url: '/api/auth/challenges/{id}/poll',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Sign in from the Telegram Mini App with signed initData
 */
export const signInFromMiniApp = <ThrowOnError extends boolean = false>(options: Options<SignInFromMiniAppData, ThrowOnError>): RequestResult<SignInFromMiniAppResponses, SignInFromMiniAppErrors, ThrowOnError> => (options.client ?? client).post<SignInFromMiniAppResponses, SignInFromMiniAppErrors, ThrowOnError>({
    url: '/api/auth/telegram-app',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Who is signed in
 */
export const getCurrentSession = <ThrowOnError extends boolean = false>(options?: Options<GetCurrentSessionData, ThrowOnError>): RequestResult<GetCurrentSessionResponses, GetCurrentSessionErrors, ThrowOnError> => (options?.client ?? client).get<GetCurrentSessionResponses, GetCurrentSessionErrors, ThrowOnError>({ url: '/api/auth/session', ...options });

/**
 * The signed-in account and the ways to sign in
 */
export const getAccount = <ThrowOnError extends boolean = false>(options?: Options<GetAccountData, ThrowOnError>): RequestResult<GetAccountResponses, GetAccountErrors, ThrowOnError> => (options?.client ?? client).get<GetAccountResponses, GetAccountErrors, ThrowOnError>({
    responseTransformer: getAccountResponseTransformer,
    url: '/api/auth/account',
    ...options
});

/**
 * End the current session
 */
export const logout = <ThrowOnError extends boolean = false>(options?: Options<LogoutData, ThrowOnError>): RequestResult<LogoutResponses, LogoutErrors, ThrowOnError> => (options?.client ?? client).post<LogoutResponses, LogoutErrors, ThrowOnError>({ url: '/api/auth/logout', ...options });

/**
 * Active sessions of the owner
 */
export const listSessions = <ThrowOnError extends boolean = false>(options?: Options<ListSessionsData, ThrowOnError>): RequestResult<ListSessionsResponses, ListSessionsErrors, ThrowOnError> => (options?.client ?? client).get<ListSessionsResponses, ListSessionsErrors, ThrowOnError>({
    responseTransformer: listSessionsResponseTransformer,
    url: '/api/auth/sessions',
    ...options
});

/**
 * End every session except the current one
 */
export const endOtherSessions = <ThrowOnError extends boolean = false>(options?: Options<EndOtherSessionsData, ThrowOnError>): RequestResult<EndOtherSessionsResponses, EndOtherSessionsErrors, ThrowOnError> => (options?.client ?? client).post<EndOtherSessionsResponses, EndOtherSessionsErrors, ThrowOnError>({ url: '/api/auth/sessions/end-others', ...options });

/**
 * End one session
 */
export const endSession = <ThrowOnError extends boolean = false>(options: Options<EndSessionData, ThrowOnError>): RequestResult<EndSessionResponses, EndSessionErrors, ThrowOnError> => (options.client ?? client).delete<EndSessionResponses, EndSessionErrors, ThrowOnError>({ url: '/api/auth/sessions/{id}', ...options });

/**
 * The key that seals provider keys and other secrets, to be saved outside the backups (needs a fresh code)
 */
export const revealEncryptionKey = <ThrowOnError extends boolean = false>(options?: Options<RevealEncryptionKeyData, ThrowOnError>): RequestResult<RevealEncryptionKeyResponses, RevealEncryptionKeyErrors, ThrowOnError> => (options?.client ?? client).post<RevealEncryptionKeyResponses, RevealEncryptionKeyErrors, ThrowOnError>({ url: '/api/security/encryption-key', ...options });

/**
 * Whether the second factor is on and whether dangerous actions are open now
 */
export const getSecurityStatus = <ThrowOnError extends boolean = false>(options?: Options<GetSecurityStatusData, ThrowOnError>): RequestResult<GetSecurityStatusResponses, GetSecurityStatusErrors, ThrowOnError> => (options?.client ?? client).get<GetSecurityStatusResponses, GetSecurityStatusErrors, ThrowOnError>({
    responseTransformer: getSecurityStatusResponseTransformer,
    url: '/api/security/status',
    ...options
});

/**
 * A new TOTP secret to scan; it counts only after a code confirms it
 */
export const startTotpSetup = <ThrowOnError extends boolean = false>(options?: Options<StartTotpSetupData, ThrowOnError>): RequestResult<StartTotpSetupResponses, StartTotpSetupErrors, ThrowOnError> => (options?.client ?? client).post<StartTotpSetupResponses, StartTotpSetupErrors, ThrowOnError>({ url: '/api/security/totp/setup', ...options });

/**
 * Turn the second factor on with a code; returns the recovery codes once
 */
export const enableTotp = <ThrowOnError extends boolean = false>(options: Options<EnableTotpData, ThrowOnError>): RequestResult<EnableTotpResponses, EnableTotpErrors, ThrowOnError> => (options.client ?? client).post<EnableTotpResponses, EnableTotpErrors, ThrowOnError>({
    url: '/api/security/totp/enable',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Open dangerous actions for ten minutes with a code or a recovery code
 */
export const stepUp = <ThrowOnError extends boolean = false>(options: Options<StepUpData, ThrowOnError>): RequestResult<StepUpResponses, StepUpErrors, ThrowOnError> => (options.client ?? client).post<StepUpResponses, StepUpErrors, ThrowOnError>({
    responseTransformer: stepUpResponseTransformer,
    url: '/api/security/step-up',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Turn the second factor off (needs a fresh code)
 */
export const disableTotp = <ThrowOnError extends boolean = false>(options?: Options<DisableTotpData, ThrowOnError>): RequestResult<DisableTotpResponses, DisableTotpErrors, ThrowOnError> => (options?.client ?? client).delete<DisableTotpResponses, DisableTotpErrors, ThrowOnError>({ url: '/api/security/totp', ...options });

/**
 * Replace the recovery codes with new ones, shown once
 */
export const regenerateRecoveryCodes = <ThrowOnError extends boolean = false>(options?: Options<RegenerateRecoveryCodesData, ThrowOnError>): RequestResult<RegenerateRecoveryCodesResponses, RegenerateRecoveryCodesErrors, ThrowOnError> => (options?.client ?? client).post<RegenerateRecoveryCodesResponses, RegenerateRecoveryCodesErrors, ThrowOnError>({ url: '/api/security/recovery-codes', ...options });

/**
 * Chats whose title or messages hold the words
 */
export const searchConversations = <ThrowOnError extends boolean = false>(options?: Options<SearchConversationsData, ThrowOnError>): RequestResult<SearchConversationsResponses, SearchConversationsErrors, ThrowOnError> => (options?.client ?? client).get<SearchConversationsResponses, SearchConversationsErrors, ThrowOnError>({
    responseTransformer: searchConversationsResponseTransformer,
    url: '/api/conversations/search',
    ...options
});

/**
 * A chat as a Markdown file
 */
export const exportConversation = <ThrowOnError extends boolean = false>(options: Options<ExportConversationData, ThrowOnError>): RequestResult<ExportConversationResponses, ExportConversationErrors, ThrowOnError> => (options.client ?? client).get<ExportConversationResponses, ExportConversationErrors, ThrowOnError>({ url: '/api/conversations/{id}/export', ...options });

/**
 * How full the context is and what the next message would cost
 */
export const getConversationContext = <ThrowOnError extends boolean = false>(options: Options<GetConversationContextData, ThrowOnError>): RequestResult<GetConversationContextResponses, GetConversationContextErrors, ThrowOnError> => (options.client ?? client).get<GetConversationContextResponses, GetConversationContextErrors, ThrowOnError>({ url: '/api/conversations/{id}/context', ...options });

/**
 * Cards still waiting for the owner in a conversation
 */
export const listPendingToolCalls = <ThrowOnError extends boolean = false>(options: Options<ListPendingToolCallsData, ThrowOnError>): RequestResult<ListPendingToolCallsResponses, ListPendingToolCallsErrors, ThrowOnError> => (options.client ?? client).get<ListPendingToolCallsResponses, ListPendingToolCallsErrors, ThrowOnError>({
    responseTransformer: listPendingToolCallsResponseTransformer,
    url: '/api/conversations/{id}/pending',
    ...options
});

/**
 * Put away the plan of a conversation
 */
export const dismissConversationPlan = <ThrowOnError extends boolean = false>(options: Options<DismissConversationPlanData, ThrowOnError>): RequestResult<DismissConversationPlanResponses, DismissConversationPlanErrors, ThrowOnError> => (options.client ?? client).delete<DismissConversationPlanResponses, DismissConversationPlanErrors, ThrowOnError>({ url: '/api/conversations/{id}/plan', ...options });

/**
 * The plan of the task in progress, if any
 */
export const getConversationPlan = <ThrowOnError extends boolean = false>(options: Options<GetConversationPlanData, ThrowOnError>): RequestResult<GetConversationPlanResponses, GetConversationPlanErrors, ThrowOnError> => (options.client ?? client).get<GetConversationPlanResponses, GetConversationPlanErrors, ThrowOnError>({ url: '/api/conversations/{id}/plan', ...options });

/**
 * Chats of the owner, newest activity first
 */
export const listConversations = <ThrowOnError extends boolean = false>(options?: Options<ListConversationsData, ThrowOnError>): RequestResult<ListConversationsResponses, ListConversationsErrors, ThrowOnError> => (options?.client ?? client).get<ListConversationsResponses, ListConversationsErrors, ThrowOnError>({
    responseTransformer: listConversationsResponseTransformer,
    url: '/api/conversations',
    ...options
});

/**
 * Start a new chat
 */
export const createConversation = <ThrowOnError extends boolean = false>(options: Options<CreateConversationData, ThrowOnError>): RequestResult<CreateConversationResponses, CreateConversationErrors, ThrowOnError> => (options.client ?? client).post<CreateConversationResponses, CreateConversationErrors, ThrowOnError>({
    responseTransformer: createConversationResponseTransformer,
    url: '/api/conversations',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Rename, pin, change the mode of, move between projects, archive or restore a chat
 */
export const updateConversation = <ThrowOnError extends boolean = false>(options: Options<UpdateConversationData, ThrowOnError>): RequestResult<UpdateConversationResponses, UpdateConversationErrors, ThrowOnError> => (options.client ?? client).patch<UpdateConversationResponses, UpdateConversationErrors, ThrowOnError>({
    responseTransformer: updateConversationResponseTransformer,
    url: '/api/conversations/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Choose how much the agent asks before it writes in a conversation
 */
export const setConversationConfirmation = <ThrowOnError extends boolean = false>(options: Options<SetConversationConfirmationData, ThrowOnError>): RequestResult<SetConversationConfirmationResponses, SetConversationConfirmationErrors, ThrowOnError> => (options.client ?? client).put<SetConversationConfirmationResponses, SetConversationConfirmationErrors, ThrowOnError>({
    responseTransformer: setConversationConfirmationResponseTransformer,
    url: '/api/conversations/{id}/confirmation',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * When the agent asks: before any write, before every plan
 */
export const getConfirmationSettings = <ThrowOnError extends boolean = false>(options?: Options<GetConfirmationSettingsData, ThrowOnError>): RequestResult<GetConfirmationSettingsResponses, GetConfirmationSettingsErrors, ThrowOnError> => (options?.client ?? client).get<GetConfirmationSettingsResponses, GetConfirmationSettingsErrors, ThrowOnError>({ url: '/api/confirmation-settings', ...options });

/**
 * Change when the agent asks: before any write, before every plan
 *
 * A field that is left out keeps its value.
 */
export const setConfirmationSettings = <ThrowOnError extends boolean = false>(options: Options<SetConfirmationSettingsData, ThrowOnError>): RequestResult<SetConfirmationSettingsResponses, SetConfirmationSettingsErrors, ThrowOnError> => (options.client ?? client).put<SetConfirmationSettingsResponses, SetConfirmationSettingsErrors, ThrowOnError>({
    url: '/api/confirmation-settings',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The main conversation of the owner
 */
export const getMainConversation = <ThrowOnError extends boolean = false>(options?: Options<GetMainConversationData, ThrowOnError>): RequestResult<GetMainConversationResponses, GetMainConversationErrors, ThrowOnError> => (options?.client ?? client).get<GetMainConversationResponses, GetMainConversationErrors, ThrowOnError>({ url: '/api/conversations/main', ...options });

/**
 * When the main conversation starts a new part by itself
 */
export const getConversationPartSettings = <ThrowOnError extends boolean = false>(options?: Options<GetConversationPartSettingsData, ThrowOnError>): RequestResult<GetConversationPartSettingsResponses, GetConversationPartSettingsErrors, ThrowOnError> => (options?.client ?? client).get<GetConversationPartSettingsResponses, GetConversationPartSettingsErrors, ThrowOnError>({ url: '/api/conversations/main/settings', ...options });

/**
 * Change or switch off the silence that starts a new part
 */
export const setConversationPartSettings = <ThrowOnError extends boolean = false>(options: Options<SetConversationPartSettingsData, ThrowOnError>): RequestResult<SetConversationPartSettingsResponses, SetConversationPartSettingsErrors, ThrowOnError> => (options.client ?? client).put<SetConversationPartSettingsResponses, SetConversationPartSettingsErrors, ThrowOnError>({
    url: '/api/conversations/main/settings',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Start a new part of the main conversation: the next answer gets no earlier history
 */
export const startConversationPart = <ThrowOnError extends boolean = false>(options: Options<StartConversationPartData, ThrowOnError>): RequestResult<StartConversationPartResponses, StartConversationPartErrors, ThrowOnError> => (options.client ?? client).post<StartConversationPartResponses, StartConversationPartErrors, ThrowOnError>({ url: '/api/conversations/{id}/parts', ...options });

/**
 * Go on with the part of the main conversation a message belongs to
 */
export const continueConversationPart = <ThrowOnError extends boolean = false>(options: Options<ContinueConversationPartData, ThrowOnError>): RequestResult<ContinueConversationPartResponses, ContinueConversationPartErrors, ThrowOnError> => (options.client ?? client).post<ContinueConversationPartResponses, ContinueConversationPartErrors, ThrowOnError>({
    url: '/api/conversations/{id}/parts/continue',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Join the current part with the one before it
 */
export const rejoinConversationPart = <ThrowOnError extends boolean = false>(options: Options<RejoinConversationPartData, ThrowOnError>): RequestResult<RejoinConversationPartResponses, RejoinConversationPartErrors, ThrowOnError> => (options.client ?? client).post<RejoinConversationPartResponses, RejoinConversationPartErrors, ThrowOnError>({ url: '/api/conversations/{id}/parts/{partId}/rejoin', ...options });

/**
 * The newest messages of a conversation or those around one of them, oldest first
 */
export const listMessages = <ThrowOnError extends boolean = false>(options: Options<ListMessagesData, ThrowOnError>): RequestResult<ListMessagesResponses, ListMessagesErrors, ThrowOnError> => (options.client ?? client).get<ListMessagesResponses, ListMessagesErrors, ThrowOnError>({
    responseTransformer: listMessagesResponseTransformer,
    url: '/api/conversations/{id}/messages',
    ...options
});

/**
 * Send a message; the answer is a run that streams over SSE
 */
export const sendMessage = <ThrowOnError extends boolean = false>(options: Options<SendMessageData, ThrowOnError>): RequestResult<SendMessageResponses, SendMessageErrors, ThrowOnError> => (options.client ?? client).post<SendMessageResponses, SendMessageErrors, ThrowOnError>({
    url: '/api/conversations/{id}/messages',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The owner has seen the conversation: it is no longer unread
 */
export const markConversationRead = <ThrowOnError extends boolean = false>(options: Options<MarkConversationReadData, ThrowOnError>): RequestResult<MarkConversationReadResponses, MarkConversationReadErrors, ThrowOnError> => (options.client ?? client).post<MarkConversationReadResponses, MarkConversationReadErrors, ThrowOnError>({ url: '/api/conversations/{id}/read', ...options });

/**
 * Answer the last message again (the old answer stays as variant 1), or try a failed run once more
 */
export const regenerateAnswer = <ThrowOnError extends boolean = false>(options: Options<RegenerateAnswerData, ThrowOnError>): RequestResult<RegenerateAnswerResponses, RegenerateAnswerErrors, ThrowOnError> => (options.client ?? client).post<RegenerateAnswerResponses, RegenerateAnswerErrors, ThrowOnError>({
    url: '/api/conversations/{id}/regenerate',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * State of a run and its tool calls
 */
export const getRun = <ThrowOnError extends boolean = false>(options: Options<GetRunData, ThrowOnError>): RequestResult<GetRunResponses, GetRunErrors, ThrowOnError> => (options.client ?? client).get<GetRunResponses, GetRunErrors, ThrowOnError>({
    responseTransformer: getRunResponseTransformer,
    url: '/api/runs/{id}',
    ...options
});

/**
 * Stop a run; what already arrived is kept
 */
export const stopRun = <ThrowOnError extends boolean = false>(options: Options<StopRunData, ThrowOnError>): RequestResult<StopRunResponses, StopRunErrors, ThrowOnError> => (options.client ?? client).post<StopRunResponses, StopRunErrors, ThrowOnError>({ url: '/api/runs/{id}/stop', ...options });

/**
 * Confirm or decline a write, approve or decline a plan, or skip a question
 */
export const decideToolCall = <ThrowOnError extends boolean = false>(options: Options<DecideToolCallData, ThrowOnError>): RequestResult<DecideToolCallResponses, DecideToolCallErrors, ThrowOnError> => (options.client ?? client).post<DecideToolCallResponses, DecideToolCallErrors, ThrowOnError>({
    responseTransformer: decideToolCallResponseTransformer,
    url: '/api/tool-calls/{id}/decision',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Answer a question of the agent with one of its options, or free text when it allowed that
 */
export const answerQuestion = <ThrowOnError extends boolean = false>(options: Options<AnswerQuestionData, ThrowOnError>): RequestResult<AnswerQuestionResponses, AnswerQuestionErrors, ThrowOnError> => (options.client ?? client).post<AnswerQuestionResponses, AnswerQuestionErrors, ThrowOnError>({
    responseTransformer: answerQuestionResponseTransformer,
    url: '/api/tool-calls/{id}/answer',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Press a button of the view a call showed, under the write policy of the agent
 *
 * A read and a reversible write run at once, every other write and deletion comes back as a pending card. An action the view does not hold is refused.
 */
export const runViewAction = <ThrowOnError extends boolean = false>(options: Options<RunViewActionData, ThrowOnError>): RequestResult<RunViewActionResponses, RunViewActionErrors, ThrowOnError> => (options.client ?? client).post<RunViewActionResponses, RunViewActionErrors, ThrowOnError>({
    responseTransformer: runViewActionResponseTransformer,
    url: '/api/tool-calls/{id}/view-action',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Undo a reversible write inside its ten-minute window
 */
export const undoToolCall = <ThrowOnError extends boolean = false>(options: Options<UndoToolCallData, ThrowOnError>): RequestResult<UndoToolCallResponses, UndoToolCallErrors, ThrowOnError> => (options.client ?? client).post<UndoToolCallResponses, UndoToolCallErrors, ThrowOnError>({
    responseTransformer: undoToolCallResponseTransformer,
    url: '/api/tool-calls/{id}/undo',
    ...options
});

/**
 * Projects of chats, pinned first
 */
export const listProjects = <ThrowOnError extends boolean = false>(options?: Options<ListProjectsData, ThrowOnError>): RequestResult<ListProjectsResponses, ListProjectsErrors, ThrowOnError> => (options?.client ?? client).get<ListProjectsResponses, ListProjectsErrors, ThrowOnError>({
    responseTransformer: listProjectsResponseTransformer,
    url: '/api/projects',
    ...options
});

/**
 * Start a project
 */
export const createProject = <ThrowOnError extends boolean = false>(options: Options<CreateProjectData, ThrowOnError>): RequestResult<CreateProjectResponses, CreateProjectErrors, ThrowOnError> => (options.client ?? client).post<CreateProjectResponses, CreateProjectErrors, ThrowOnError>({
    responseTransformer: createProjectResponseTransformer,
    url: '/api/projects',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Delete a project; its chats, artifacts and memory file stay
 */
export const deleteProject = <ThrowOnError extends boolean = false>(options: Options<DeleteProjectData, ThrowOnError>): RequestResult<DeleteProjectResponses, DeleteProjectErrors, ThrowOnError> => (options.client ?? client).delete<DeleteProjectResponses, DeleteProjectErrors, ThrowOnError>({ url: '/api/projects/{id}', ...options });

/**
 * A project with its files, chats and memory file
 */
export const getProject = <ThrowOnError extends boolean = false>(options: Options<GetProjectData, ThrowOnError>): RequestResult<GetProjectResponses, GetProjectErrors, ThrowOnError> => (options.client ?? client).get<GetProjectResponses, GetProjectErrors, ThrowOnError>({
    responseTransformer: getProjectResponseTransformer,
    url: '/api/projects/{id}',
    ...options
});

/**
 * Rename or pin a project, change its instruction, tag, mode or model
 */
export const updateProject = <ThrowOnError extends boolean = false>(options: Options<UpdateProjectData, ThrowOnError>): RequestResult<UpdateProjectResponses, UpdateProjectErrors, ThrowOnError> => (options.client ?? client).patch<UpdateProjectResponses, UpdateProjectErrors, ThrowOnError>({
    responseTransformer: updateProjectResponseTransformer,
    url: '/api/projects/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Bring a deleted project back with its chats
 */
export const restoreProject = <ThrowOnError extends boolean = false>(options: Options<RestoreProjectData, ThrowOnError>): RequestResult<RestoreProjectResponses, RestoreProjectErrors, ThrowOnError> => (options.client ?? client).post<RestoreProjectResponses, RestoreProjectErrors, ThrowOnError>({
    responseTransformer: restoreProjectResponseTransformer,
    url: '/api/projects/{id}/restore',
    ...options
});

/**
 * Unlink the Telegram topic from the project; the topic itself stays
 */
export const unlinkProjectTopic = <ThrowOnError extends boolean = false>(options: Options<UnlinkProjectTopicData, ThrowOnError>): RequestResult<UnlinkProjectTopicResponses, UnlinkProjectTopicErrors, ThrowOnError> => (options.client ?? client).delete<UnlinkProjectTopicResponses, UnlinkProjectTopicErrors, ThrowOnError>({ url: '/api/projects/{id}/topic', ...options });

/**
 * Create a topic for the project in the private chat with the Telegram bot
 */
export const openProjectTopic = <ThrowOnError extends boolean = false>(options: Options<OpenProjectTopicData, ThrowOnError>): RequestResult<OpenProjectTopicResponses, OpenProjectTopicErrors, ThrowOnError> => (options.client ?? client).post<OpenProjectTopicResponses, OpenProjectTopicErrors, ThrowOnError>({
    responseTransformer: openProjectTopicResponseTransformer,
    url: '/api/projects/{id}/topic',
    ...options
});

/**
 * Attach artifacts to the knowledge base of a project
 */
export const addProjectFiles = <ThrowOnError extends boolean = false>(options: Options<AddProjectFilesData, ThrowOnError>): RequestResult<AddProjectFilesResponses, AddProjectFilesErrors, ThrowOnError> => (options.client ?? client).post<AddProjectFilesResponses, AddProjectFilesErrors, ThrowOnError>({
    responseTransformer: addProjectFilesResponseTransformer,
    url: '/api/projects/{id}/files',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Detach an artifact from a project; it stays in the library
 */
export const removeProjectFile = <ThrowOnError extends boolean = false>(options: Options<RemoveProjectFileData, ThrowOnError>): RequestResult<RemoveProjectFileResponses, RemoveProjectFileErrors, ThrowOnError> => (options.client ?? client).delete<RemoveProjectFileResponses, RemoveProjectFileErrors, ThrowOnError>({ url: '/api/projects/{id}/files/{artifactId}', ...options });

/**
 * Whether a message would get an answer, and why not
 */
export const getAiStatus = <ThrowOnError extends boolean = false>(options?: Options<GetAiStatusData, ThrowOnError>): RequestResult<GetAiStatusResponses, GetAiStatusErrors, ThrowOnError> => (options?.client ?? client).get<GetAiStatusResponses, GetAiStatusErrors, ThrowOnError>({ url: '/api/ai/status', ...options });

/**
 * The main switch of AI; the hub keeps working without a model
 */
export const setAiEnabled = <ThrowOnError extends boolean = false>(options: Options<SetAiEnabledData, ThrowOnError>): RequestResult<SetAiEnabledResponses, SetAiEnabledErrors, ThrowOnError> => (options.client ?? client).put<SetAiEnabledResponses, SetAiEnabledErrors, ThrowOnError>({
    url: '/api/ai/status',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Disconnect a provider and the roles it served
 */
export const deleteAiProvider = <ThrowOnError extends boolean = false>(options: Options<DeleteAiProviderData, ThrowOnError>): RequestResult<DeleteAiProviderResponses, DeleteAiProviderErrors, ThrowOnError> => (options.client ?? client).delete<DeleteAiProviderResponses, DeleteAiProviderErrors, ThrowOnError>({ url: '/api/ai/providers/{id}', ...options });

/**
 * How much a connection may ask at once
 */
export const setAiProviderLimits = <ThrowOnError extends boolean = false>(options: Options<SetAiProviderLimitsData, ThrowOnError>): RequestResult<SetAiProviderLimitsResponses, SetAiProviderLimitsErrors, ThrowOnError> => (options.client ?? client).patch<SetAiProviderLimitsResponses, SetAiProviderLimitsErrors, ThrowOnError>({
    responseTransformer: setAiProviderLimitsResponseTransformer,
    url: '/api/ai/providers/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Change a connection; a new key or address the provider refuses is not saved
 */
export const updateAiProvider = <ThrowOnError extends boolean = false>(options: Options<UpdateAiProviderData, ThrowOnError>): RequestResult<UpdateAiProviderResponses, UpdateAiProviderErrors, ThrowOnError> => (options.client ?? client).put<UpdateAiProviderResponses, UpdateAiProviderErrors, ThrowOnError>({
    responseTransformer: updateAiProviderResponseTransformer,
    url: '/api/ai/providers/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Provider kinds this hub can connect: the core ones and those modules add
 */
export const listAiProviderKinds = <ThrowOnError extends boolean = false>(options?: Options<ListAiProviderKindsData, ThrowOnError>): RequestResult<ListAiProviderKindsResponses, ListAiProviderKindsErrors, ThrowOnError> => (options?.client ?? client).get<ListAiProviderKindsResponses, ListAiProviderKindsErrors, ThrowOnError>({ url: '/api/ai/provider-kinds', ...options });

/**
 * What is left at the providers that report a balance
 */
export const listAiBalances = <ThrowOnError extends boolean = false>(options?: Options<ListAiBalancesData, ThrowOnError>): RequestResult<ListAiBalancesResponses, ListAiBalancesErrors, ThrowOnError> => (options?.client ?? client).get<ListAiBalancesResponses, ListAiBalancesErrors, ThrowOnError>({ url: '/api/ai/balances', ...options });

/**
 * Connected AI providers; keys never leave the server
 */
export const listAiProviders = <ThrowOnError extends boolean = false>(options?: Options<ListAiProvidersData, ThrowOnError>): RequestResult<ListAiProvidersResponses, ListAiProvidersErrors, ThrowOnError> => (options?.client ?? client).get<ListAiProvidersResponses, ListAiProvidersErrors, ThrowOnError>({
    responseTransformer: listAiProvidersResponseTransformer,
    url: '/api/ai/providers',
    ...options
});

/**
 * Connect an AI provider
 */
export const createAiProvider = <ThrowOnError extends boolean = false>(options: Options<CreateAiProviderData, ThrowOnError>): RequestResult<CreateAiProviderResponses, CreateAiProviderErrors, ThrowOnError> => (options.client ?? client).post<CreateAiProviderResponses, CreateAiProviderErrors, ThrowOnError>({
    responseTransformer: createAiProviderResponseTransformer,
    url: '/api/ai/providers',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Models of a provider with the capabilities it reports
 */
export const listAiModels = <ThrowOnError extends boolean = false>(options: Options<ListAiModelsData, ThrowOnError>): RequestResult<ListAiModelsResponses, ListAiModelsErrors, ThrowOnError> => (options.client ?? client).get<ListAiModelsResponses, ListAiModelsErrors, ThrowOnError>({
    responseTransformer: listAiModelsResponseTransformer,
    url: '/api/ai/providers/{id}/models',
    ...options
});

/**
 * Ask the provider for its models again; a failure keeps the stored list
 */
export const refreshAiModels = <ThrowOnError extends boolean = false>(options: Options<RefreshAiModelsData, ThrowOnError>): RequestResult<RefreshAiModelsResponses, RefreshAiModelsErrors, ThrowOnError> => (options.client ?? client).post<RefreshAiModelsResponses, RefreshAiModelsErrors, ThrowOnError>({
    responseTransformer: refreshAiModelsResponseTransformer,
    url: '/api/ai/providers/{id}/models/refresh',
    ...options
});

/**
 * The models of the administrator offered to this account, its monthly cap and spending
 */
export const getAiShared = <ThrowOnError extends boolean = false>(options?: Options<GetAiSharedData, ThrowOnError>): RequestResult<GetAiSharedResponses, GetAiSharedErrors, ThrowOnError> => (options?.client ?? client).get<GetAiSharedResponses, GetAiSharedErrors, ThrowOnError>({ url: '/api/ai/shared', ...options });

/**
 * Which model answers for each role
 */
export const listAiRoles = <ThrowOnError extends boolean = false>(options?: Options<ListAiRolesData, ThrowOnError>): RequestResult<ListAiRolesResponses, ListAiRolesErrors, ThrowOnError> => (options?.client ?? client).get<ListAiRolesResponses, ListAiRolesErrors, ThrowOnError>({ url: '/api/ai/roles', ...options });

/**
 * Choose the model of a role; capability switches by hand win over detection
 */
export const setAiRole = <ThrowOnError extends boolean = false>(options: Options<SetAiRoleData, ThrowOnError>): RequestResult<SetAiRoleResponses, SetAiRoleErrors, ThrowOnError> => (options.client ?? client).put<SetAiRoleResponses, SetAiRoleErrors, ThrowOnError>({
    url: '/api/ai/roles/{role}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * When the bot answers aloud, in which voice and how fast
 */
export const getVoiceReplies = <ThrowOnError extends boolean = false>(options?: Options<GetVoiceRepliesData, ThrowOnError>): RequestResult<GetVoiceRepliesResponses, GetVoiceRepliesErrors, ThrowOnError> => (options?.client ?? client).get<GetVoiceRepliesResponses, GetVoiceRepliesErrors, ThrowOnError>({ url: '/api/voice/replies', ...options });

/**
 * Change the voice answers; they need a model on the `tts` role
 */
export const setVoiceReplies = <ThrowOnError extends boolean = false>(options: Options<SetVoiceRepliesData, ThrowOnError>): RequestResult<SetVoiceRepliesResponses, SetVoiceRepliesErrors, ThrowOnError> => (options.client ?? client).put<SetVoiceRepliesResponses, SetVoiceRepliesErrors, ThrowOnError>({
    url: '/api/voice/replies',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Upload a file for a message; send its id with the message
 */
export const uploadAttachment = <ThrowOnError extends boolean = false>(options: Options<UploadAttachmentData, ThrowOnError>): RequestResult<UploadAttachmentResponses, UploadAttachmentErrors, ThrowOnError> => (options.client ?? client).post<UploadAttachmentResponses, UploadAttachmentErrors, ThrowOnError>({
    url: '/api/attachments',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Turn a recording into text; the recording is not kept
 */
export const transcribeVoice = <ThrowOnError extends boolean = false>(options: Options<TranscribeVoiceData, ThrowOnError>): RequestResult<TranscribeVoiceResponses, TranscribeVoiceErrors, ThrowOnError> => (options.client ?? client).post<TranscribeVoiceResponses, TranscribeVoiceErrors, ThrowOnError>({
    url: '/api/voice/transcribe',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The built-in sources of web search and the owner's own feeds
 */
export const listWebSources = <ThrowOnError extends boolean = false>(options?: Options<ListWebSourcesData, ThrowOnError>): RequestResult<ListWebSourcesResponses, ListWebSourcesErrors, ThrowOnError> => (options?.client ?? client).get<ListWebSourcesResponses, ListWebSourcesErrors, ThrowOnError>({
    responseTransformer: listWebSourcesResponseTransformer,
    url: '/api/web/sources',
    ...options
});

/**
 * Add an RSS or Atom feed the agent can read by name
 */
export const createWebSource = <ThrowOnError extends boolean = false>(options: Options<CreateWebSourceData, ThrowOnError>): RequestResult<CreateWebSourceResponses, CreateWebSourceErrors, ThrowOnError> => (options.client ?? client).post<CreateWebSourceResponses, CreateWebSourceErrors, ThrowOnError>({
    responseTransformer: createWebSourceResponseTransformer,
    url: '/api/web/sources',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Remove an own feed
 */
export const deleteWebSource = <ThrowOnError extends boolean = false>(options: Options<DeleteWebSourceData, ThrowOnError>): RequestResult<DeleteWebSourceResponses, DeleteWebSourceErrors, ThrowOnError> => (options.client ?? client).delete<DeleteWebSourceResponses, DeleteWebSourceErrors, ThrowOnError>({ url: '/api/web/sources/{id}', ...options });

/**
 * Rename, re-address, switch off or on an own feed
 */
export const updateWebSource = <ThrowOnError extends boolean = false>(options: Options<UpdateWebSourceData, ThrowOnError>): RequestResult<UpdateWebSourceResponses, UpdateWebSourceErrors, ThrowOnError> => (options.client ?? client).patch<UpdateWebSourceResponses, UpdateWebSourceErrors, ThrowOnError>({
    responseTransformer: updateWebSourceResponseTransformer,
    url: '/api/web/sources/{id}',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The version of the hub, the published ones and whether one of them is newer
 */
export const getAbout = <ThrowOnError extends boolean = false>(options?: Options<GetAboutData, ThrowOnError>): RequestResult<GetAboutResponses, GetAboutErrors, ThrowOnError> => (options?.client ?? client).get<GetAboutResponses, GetAboutErrors, ThrowOnError>({
    responseTransformer: getAboutResponseTransformer,
    url: '/api/about',
    ...options
});

/**
 * Ask for a newer version of the hub now
 */
export const checkHubUpdate = <ThrowOnError extends boolean = false>(options?: Options<CheckHubUpdateData, ThrowOnError>): RequestResult<CheckHubUpdateResponses, CheckHubUpdateErrors, ThrowOnError> => (options?.client ?? client).post<CheckHubUpdateResponses, CheckHubUpdateErrors, ThrowOnError>({
    responseTransformer: checkHubUpdateResponseTransformer,
    url: '/api/about/check',
    ...options
});

/**
 * Packages of the catalog against what is installed; read again when older than six hours
 */
export const getModuleCatalog = <ThrowOnError extends boolean = false>(options?: Options<GetModuleCatalogData, ThrowOnError>): RequestResult<GetModuleCatalogResponses, GetModuleCatalogErrors, ThrowOnError> => (options?.client ?? client).get<GetModuleCatalogResponses, GetModuleCatalogErrors, ThrowOnError>({ url: '/api/modules/catalog', ...options });

/**
 * Read the catalog again now
 */
export const checkModuleCatalog = <ThrowOnError extends boolean = false>(options?: Options<CheckModuleCatalogData, ThrowOnError>): RequestResult<CheckModuleCatalogResponses, CheckModuleCatalogErrors, ThrowOnError> => (options?.client ?? client).post<CheckModuleCatalogResponses, CheckModuleCatalogErrors, ThrowOnError>({ url: '/api/modules/catalog/check', ...options });

/**
 * The package file of a module of the catalog, checked against its sum in the index
 */
export const downloadCatalogPackage = <ThrowOnError extends boolean = false>(options: Options<DownloadCatalogPackageData, ThrowOnError>): RequestResult<DownloadCatalogPackageResponses, DownloadCatalogPackageErrors, ThrowOnError> => (options.client ?? client).get<DownloadCatalogPackageResponses, DownloadCatalogPackageErrors, ThrowOnError>({ url: '/api/modules/catalog/{slug}/package', ...options });

/**
 * Whether the hub or its packages have newer versions
 */
export const getUpdates = <ThrowOnError extends boolean = false>(options?: Options<GetUpdatesData, ThrowOnError>): RequestResult<GetUpdatesResponses, GetUpdatesErrors, ThrowOnError> => (options?.client ?? client).get<GetUpdatesResponses, GetUpdatesErrors, ThrowOnError>({ url: '/api/updates', ...options });

/**
 * Whether a question to the search would be answered, and why not
 */
export const getSearchAskStatus = <ThrowOnError extends boolean = false>(options?: Options<GetSearchAskStatusData, ThrowOnError>): RequestResult<GetSearchAskStatusResponses, GetSearchAskStatusErrors, ThrowOnError> => (options?.client ?? client).get<GetSearchAskStatusResponses, GetSearchAskStatusErrors, ThrowOnError>({ url: '/api/search/ask', ...options });

/**
 * Ask the search a question; a model that can only read answers it in the worker
 */
export const askSearch = <ThrowOnError extends boolean = false>(options: Options<AskSearchData, ThrowOnError>): RequestResult<AskSearchResponses, AskSearchErrors, ThrowOnError> => (options.client ?? client).post<AskSearchResponses, AskSearchErrors, ThrowOnError>({
    url: '/api/search/ask',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Take back a question that is not answered yet
 */
export const cancelSearchQuestion = <ThrowOnError extends boolean = false>(options: Options<CancelSearchQuestionData, ThrowOnError>): RequestResult<CancelSearchQuestionResponses, CancelSearchQuestionErrors, ThrowOnError> => (options.client ?? client).delete<CancelSearchQuestionResponses, CancelSearchQuestionErrors, ThrowOnError>({ url: '/api/search/ask/{id}', ...options });

/**
 * The answer to a question, kept for a quarter of an hour
 */
export const getSearchAnswer = <ThrowOnError extends boolean = false>(options: Options<GetSearchAnswerData, ThrowOnError>): RequestResult<GetSearchAnswerResponses, GetSearchAnswerErrors, ThrowOnError> => (options.client ?? client).get<GetSearchAnswerResponses, GetSearchAnswerErrors, ThrowOnError>({ url: '/api/search/ask/{id}', ...options });

/**
 * The sections a question looks through and which are kept from the model
 */
export const listSearchSections = <ThrowOnError extends boolean = false>(options?: Options<ListSearchSectionsData, ThrowOnError>): RequestResult<ListSearchSectionsResponses, ListSearchSectionsErrors, ThrowOnError> => (options?.client ?? client).get<ListSearchSectionsResponses, ListSearchSectionsErrors, ThrowOnError>({ url: '/api/search/sections', ...options });

/**
 * Keep sections of the hub from the model of a question
 */
export const setSearchSections = <ThrowOnError extends boolean = false>(options: Options<SetSearchSectionsData, ThrowOnError>): RequestResult<SetSearchSectionsResponses, SetSearchSectionsErrors, ThrowOnError> => (options.client ?? client).put<SetSearchSectionsResponses, SetSearchSectionsErrors, ThrowOnError>({
    url: '/api/search/sections',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The questions of the agent that still wait for the owner
 */
export const listAsks = <ThrowOnError extends boolean = false>(options?: Options<ListAsksData, ThrowOnError>): RequestResult<ListAsksResponses, ListAsksErrors, ThrowOnError> => (options?.client ?? client).get<ListAsksResponses, ListAsksErrors, ThrowOnError>({
    responseTransformer: listAsksResponseTransformer,
    url: '/api/asks',
    ...options
});

/**
 * What the agent may ask by itself and how often
 */
export const getAskSettings = <ThrowOnError extends boolean = false>(options?: Options<GetAskSettingsData, ThrowOnError>): RequestResult<GetAskSettingsResponses, GetAskSettingsErrors, ThrowOnError> => (options?.client ?? client).get<GetAskSettingsResponses, GetAskSettingsErrors, ThrowOnError>({ url: '/api/asks/settings', ...options });

/**
 * Change the switches, the daily cap and the evening talk
 */
export const setAskSettings = <ThrowOnError extends boolean = false>(options: Options<SetAskSettingsData, ThrowOnError>): RequestResult<SetAskSettingsResponses, SetAskSettingsErrors, ThrowOnError> => (options.client ?? client).put<SetAskSettingsResponses, SetAskSettingsErrors, ThrowOnError>({
    url: '/api/asks/settings',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * One question, such as while its answer is being sorted
 */
export const getAsk = <ThrowOnError extends boolean = false>(options: Options<GetAskData, ThrowOnError>): RequestResult<GetAskResponses, GetAskErrors, ThrowOnError> => (options.client ?? client).get<GetAskResponses, GetAskErrors, ThrowOnError>({
    responseTransformer: getAskResponseTransformer,
    url: '/api/asks/{id}',
    ...options
});

/**
 * Yes, no or never offer this again
 */
export const decideAsk = <ThrowOnError extends boolean = false>(options: Options<DecideAskData, ThrowOnError>): RequestResult<DecideAskResponses, DecideAskErrors, ThrowOnError> => (options.client ?? client).post<DecideAskResponses, DecideAskErrors, ThrowOnError>({
    responseTransformer: decideAskResponseTransformer,
    url: '/api/asks/{id}/decision',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Answer a question about a missing field; the record gets it
 */
export const answerAskValue = <ThrowOnError extends boolean = false>(options: Options<AnswerAskValueData, ThrowOnError>): RequestResult<AnswerAskValueResponses, AnswerAskValueErrors, ThrowOnError> => (options.client ?? client).post<AnswerAskValueResponses, AnswerAskValueErrors, ThrowOnError>({
    responseTransformer: answerAskValueResponseTransformer,
    url: '/api/asks/{id}/value',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Record what a form of the question holds; no model is involved
 */
export const recordAskForm = <ThrowOnError extends boolean = false>(options: Options<RecordAskFormData, ThrowOnError>): RequestResult<RecordAskFormResponses, RecordAskFormErrors, ThrowOnError> => (options.client ?? client).post<RecordAskFormResponses, RecordAskFormErrors, ThrowOnError>({
    responseTransformer: recordAskFormResponseTransformer,
    url: '/api/asks/{id}/record',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Answer in words; a model sorts the answer into a card in the background
 */
export const answerAsk = <ThrowOnError extends boolean = false>(options: Options<AnswerAskData, ThrowOnError>): RequestResult<AnswerAskResponses, AnswerAskErrors, ThrowOnError> => (options.client ?? client).post<AnswerAskResponses, AnswerAskErrors, ThrowOnError>({
    responseTransformer: answerAskResponseTransformer,
    url: '/api/asks/{id}/answer',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Write the items of the card as edited; the ones left out are dropped
 */
export const confirmAskCard = <ThrowOnError extends boolean = false>(options: Options<ConfirmAskCardData, ThrowOnError>): RequestResult<ConfirmAskCardResponses, ConfirmAskCardErrors, ThrowOnError> => (options.client ?? client).post<ConfirmAskCardResponses, ConfirmAskCardErrors, ThrowOnError>({
    responseTransformer: confirmAskCardResponseTransformer,
    url: '/api/asks/{id}/confirm',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * The key to subscribe with and the browsers that did
 */
export const getPushState = <ThrowOnError extends boolean = false>(options?: Options<GetPushStateData, ThrowOnError>): RequestResult<GetPushStateResponses, GetPushStateErrors, ThrowOnError> => (options?.client ?? client).get<GetPushStateResponses, GetPushStateErrors, ThrowOnError>({
    responseTransformer: getPushStateResponseTransformer,
    url: '/api/push',
    ...options
});

/**
 * Send critical notifications to this browser
 */
export const subscribePush = <ThrowOnError extends boolean = false>(options: Options<SubscribePushData, ThrowOnError>): RequestResult<SubscribePushResponses, SubscribePushErrors, ThrowOnError> => (options.client ?? client).post<SubscribePushResponses, SubscribePushErrors, ThrowOnError>({
    url: '/api/push/subscriptions',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Stop sending to a browser
 */
export const removePushSubscription = <ThrowOnError extends boolean = false>(options: Options<RemovePushSubscriptionData, ThrowOnError>): RequestResult<RemovePushSubscriptionResponses, RemovePushSubscriptionErrors, ThrowOnError> => (options.client ?? client).delete<RemovePushSubscriptionResponses, RemovePushSubscriptionErrors, ThrowOnError>({ url: '/api/push/subscriptions/{id}', ...options });

/**
 * How the bot and the Mini App are set up; never the token
 */
export const getTelegramConnection = <ThrowOnError extends boolean = false>(options?: Options<GetTelegramConnectionData, ThrowOnError>): RequestResult<GetTelegramConnectionResponses, GetTelegramConnectionErrors, ThrowOnError> => (options?.client ?? client).get<GetTelegramConnectionResponses, GetTelegramConnectionErrors, ThrowOnError>({
    responseTransformer: getTelegramConnectionResponseTransformer,
    url: '/api/telegram/connection',
    ...options
});

/**
 * Whether the owner has the bot blocked
 */
export const getTelegramReach = <ThrowOnError extends boolean = false>(options?: Options<GetTelegramReachData, ThrowOnError>): RequestResult<GetTelegramReachResponses, GetTelegramReachErrors, ThrowOnError> => (options?.client ?? client).get<GetTelegramReachResponses, GetTelegramReachErrors, ThrowOnError>({
    responseTransformer: getTelegramReachResponseTransformer,
    url: '/api/telegram/reach',
    ...options
});

/**
 * The name and the picture of the bot, asked from Telegram
 */
export const getTelegramProfile = <ThrowOnError extends boolean = false>(options?: Options<GetTelegramProfileData, ThrowOnError>): RequestResult<GetTelegramProfileResponses, GetTelegramProfileErrors, ThrowOnError> => (options?.client ?? client).get<GetTelegramProfileResponses, GetTelegramProfileErrors, ThrowOnError>({ url: '/api/telegram/profile', ...options });

/**
 * Ask Telegram whether the bot and its webhook work
 */
export const checkTelegram = <ThrowOnError extends boolean = false>(options?: Options<CheckTelegramData, ThrowOnError>): RequestResult<CheckTelegramResponses, CheckTelegramErrors, ThrowOnError> => (options?.client ?? client).post<CheckTelegramResponses, CheckTelegramErrors, ThrowOnError>({
    responseTransformer: checkTelegramResponseTransformer,
    url: '/api/telegram/check',
    ...options
});

/**
 * Forget the stored token and fall back to the environment
 */
export const dropTelegramToken = <ThrowOnError extends boolean = false>(options?: Options<DropTelegramTokenData, ThrowOnError>): RequestResult<DropTelegramTokenResponses, DropTelegramTokenErrors, ThrowOnError> => (options?.client ?? client).delete<DropTelegramTokenResponses, DropTelegramTokenErrors, ThrowOnError>({
    responseTransformer: dropTelegramTokenResponseTransformer,
    url: '/api/telegram/token',
    ...options
});

/**
 * Replace the bot token; it is checked with Telegram, sealed and applied without a restart
 */
export const setTelegramToken = <ThrowOnError extends boolean = false>(options: Options<SetTelegramTokenData, ThrowOnError>): RequestResult<SetTelegramTokenResponses, SetTelegramTokenErrors, ThrowOnError> => (options.client ?? client).put<SetTelegramTokenResponses, SetTelegramTokenErrors, ThrowOnError>({
    responseTransformer: setTelegramTokenResponseTransformer,
    url: '/api/telegram/token',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Webhook, polling or off
 */
export const setTelegramMode = <ThrowOnError extends boolean = false>(options: Options<SetTelegramModeData, ThrowOnError>): RequestResult<SetTelegramModeResponses, SetTelegramModeErrors, ThrowOnError> => (options.client ?? client).put<SetTelegramModeResponses, SetTelegramModeErrors, ThrowOnError>({
    responseTransformer: setTelegramModeResponseTransformer,
    url: '/api/telegram/mode',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Start the bot again with the stored settings
 */
export const reconnectTelegram = <ThrowOnError extends boolean = false>(options?: Options<ReconnectTelegramData, ThrowOnError>): RequestResult<ReconnectTelegramResponses, ReconnectTelegramErrors, ThrowOnError> => (options?.client ?? client).post<ReconnectTelegramResponses, ReconnectTelegramErrors, ThrowOnError>({
    responseTransformer: reconnectTelegramResponseTransformer,
    url: '/api/telegram/reconnect',
    ...options
});

/**
 * Switch the Mini App and its menu button; switching off ends the sessions it opened
 */
export const setTelegramMiniApp = <ThrowOnError extends boolean = false>(options: Options<SetTelegramMiniAppData, ThrowOnError>): RequestResult<SetTelegramMiniAppResponses, SetTelegramMiniAppErrors, ThrowOnError> => (options.client ?? client).put<SetTelegramMiniAppResponses, SetTelegramMiniAppErrors, ThrowOnError>({
    responseTransformer: setTelegramMiniAppResponseTransformer,
    url: '/api/telegram/mini-app',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Change the address the Mini App opens; it is a place the owner signs in from
 */
export const setTelegramMiniAppUrl = <ThrowOnError extends boolean = false>(options: Options<SetTelegramMiniAppUrlData, ThrowOnError>): RequestResult<SetTelegramMiniAppUrlResponses, SetTelegramMiniAppUrlErrors, ThrowOnError> => (options.client ?? client).put<SetTelegramMiniAppUrlResponses, SetTelegramMiniAppUrlErrors, ThrowOnError>({
    responseTransformer: setTelegramMiniAppUrlResponseTransformer,
    url: '/api/telegram/mini-app/url',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Whether the address of the Mini App answers
 */
export const checkTelegramMiniApp = <ThrowOnError extends boolean = false>(options?: Options<CheckTelegramMiniAppData, ThrowOnError>): RequestResult<CheckTelegramMiniAppResponses, CheckTelegramMiniAppErrors, ThrowOnError> => (options?.client ?? client).post<CheckTelegramMiniAppResponses, CheckTelegramMiniAppErrors, ThrowOnError>({ url: '/api/telegram/mini-app/check', ...options });

/**
 * Forget the list of strangers
 */
export const clearTelegramStrangers = <ThrowOnError extends boolean = false>(options?: Options<ClearTelegramStrangersData, ThrowOnError>): RequestResult<ClearTelegramStrangersResponses, ClearTelegramStrangersErrors, ThrowOnError> => (options?.client ?? client).delete<ClearTelegramStrangersResponses, ClearTelegramStrangersErrors, ThrowOnError>({
    responseTransformer: clearTelegramStrangersResponseTransformer,
    url: '/api/telegram/strangers',
    ...options
});

/**
 * People other than the owner who wrote to the bot; never what they wrote
 */
export const listTelegramStrangers = <ThrowOnError extends boolean = false>(options?: Options<ListTelegramStrangersData, ThrowOnError>): RequestResult<ListTelegramStrangersResponses, ListTelegramStrangersErrors, ThrowOnError> => (options?.client ?? client).get<ListTelegramStrangersResponses, ListTelegramStrangersErrors, ThrowOnError>({
    responseTransformer: listTelegramStrangersResponseTransformer,
    url: '/api/telegram/strangers',
    ...options
});

/**
 * What can be saved without a model
 */
export const getCaptureOptions = <ThrowOnError extends boolean = false>(options?: Options<GetCaptureOptionsData, ThrowOnError>): RequestResult<GetCaptureOptionsResponses, GetCaptureOptionsErrors, ThrowOnError> => (options?.client ?? client).get<GetCaptureOptionsResponses, GetCaptureOptionsErrors, ThrowOnError>({ url: '/api/capture', ...options });

/**
 * Save a text as a note, a task or a reminder; a reminder without a date asks for one
 */
export const saveCapture = <ThrowOnError extends boolean = false>(options: Options<SaveCaptureData, ThrowOnError>): RequestResult<SaveCaptureResponses, SaveCaptureErrors, ThrowOnError> => (options.client ?? client).post<SaveCaptureResponses, SaveCaptureErrors, ThrowOnError>({
    url: '/api/capture',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Whether the invitation the Mini App was opened with still works
 */
export const checkInvitation = <ThrowOnError extends boolean = false>(options: Options<CheckInvitationData, ThrowOnError>): RequestResult<CheckInvitationResponses, CheckInvitationErrors, ThrowOnError> => (options.client ?? client).post<CheckInvitationResponses, CheckInvitationErrors, ThrowOnError>({
    url: '/api/auth/invitation',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});

/**
 * Make an account with the invitation and sign in
 */
export const acceptInvitation = <ThrowOnError extends boolean = false>(options: Options<AcceptInvitationData, ThrowOnError>): RequestResult<AcceptInvitationResponses, AcceptInvitationErrors, ThrowOnError> => (options.client ?? client).post<AcceptInvitationResponses, AcceptInvitationErrors, ThrowOnError>({
    url: '/api/auth/invitation/accept',
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...options.headers
    }
});
