// @ts-nocheck

import { type InfiniteData, infiniteQueryOptions, queryOptions, type UseMutationOptions } from '@tanstack/react-query';

import { client } from '../client.gen';
import { acceptInvitation, acceptShare, activateTheme, addArtifactVersion, addJobFeedback, addMcpServer, addOwnMcpServer, addProjectFiles, allowHomePage, answerAsk, answerAskValue, answerQuestion, approveModuleInstallRequest, askSearch, authorizeMcpServer, authorizeOwnMcpServer, blockAccount, bulkArtifacts, cancelSearchQuestion, changeCalendarLayerItem, changeMcpServer, changeOwnMcpServer, changeSkill, checkHubUpdate, checkInvitation, checkMcpServer, checkModuleCatalog, checkOwnMcpServer, checkTelegram, checkTelegramMiniApp, clearPageStorage, clearTelegramStrangers, completeCalendarLayerItem, completeMcpAuthorization, completeOnboarding, completeOwnMcpAuthorization, completeWelcome, confirmAskCard, continueConversationPart, createAiProvider, createApiToken, createArtifact, createBackgroundTask, createCalendar, createCalendarEvent, createConversation, createInvite, createJob, createLoginChallenge, createModuleDraft, createProject, createRecordLink, createRightsProfile, createSharedCalendarEvent, createTheme, createWebSource, decideAsk, decideModuleDraft, decideToolCall, declineModuleInstallRequest, declineShare, deleteAccount, deleteAiProvider, deleteCalendar, deleteCalendarEvent, deleteData, deleteJob, deleteMemoryFile, deleteOwnAccount, deleteProject, deleteRecordLink, deleteRightsProfile, deleteSharedCalendarEvent, deleteTheme, deleteWebSource, disableModulePackage, disableTotp, discardModuleSource, dismissConversationPlan, downloadArtifact, downloadArtifactArchive, downloadCatalogPackage, downloadDataExport, dropTelegramToken, emptyArtifactTrash, enableModulePackage, enableTotp, endOtherSessions, endSession, exportArtifact, exportAudit, exportConversation, exportSettingsArchive, findLinkCandidates, finishTour, getAbout, getAccount, getAccountProfile, getActiveThemeStyle, getAiShared, getAiStatus, getArtifact, getArtifactUsage, getAsk, getAskSettings, getAuditEntry, getAuditStorage, getAvatar, getBackgroundTask, getBudget, getCalendarEvent, getCalendarSettings, getCaptureOptions, getChatText, getConfirmationSettings, getConversationContext, getConversationPartSettings, getConversationPlan, getCurrentSession, getFontFile, getHomeLayout, getHomePage, getJob, getJobRun, getMainConversation, getMemoryChange, getMemoryFile, getMobileNavigation, getModuleCalls, getModuleCatalog, getModuleMessages, getModuleSettings, getModuleSourceFiles, getMyRights, getNotificationSettings, getOnboarding, getPrivacy, getProfile, getProject, getPushState, getRegistration, getRun, getSearchAnswer, getSearchAskStatus, getSecurityStatus, getSharedCalendarEvent, getSystemInfo, getTelegramConnection, getTelegramProfile, getTelegramReach, getTelegramSettings, getTour, getUpdates, getUsageBreakdown, getUsageSummary, getUsageTargets, getUsageTop, getVoiceReplies, getWelcome, grantModulePermission, importSettingsArchive, installModulePackage, installModuleSource, installSkill, leaveShare, listAccounts, listAdminAudit, listAiBalances, listAiModels, listAiProviderKinds, listAiProviders, listAiRoles, listApiTokens, listApiTokenSections, listArtifactOrigins, listArtifacts, listArtifactVersions, listAsks, listAudit, listAutomationRuns, listAutomations, listBackgroundTasks, listCalendarEvents, listCalendarLayerItems, listCalendarLayers, listCalendars, listConversations, listDataExports, listExtensionCalls, listExtensions, listHomeDrafts, listInvites, listJobRuns, listJobs, listJobTemplates, listLogs, listMemoryFiles, listMessages, listModuleCommands, listModuleCounters, listModuleDrafts, listModuleInstallRequests, listModulePackages, listModuleRegistry, listModuleSources, listMutedShareSenders, listMyModules, listNotifications, listOwnMcpServers, listPendingToolCalls, listProjects, listQueues, listRecordLinks, listRightsProfiles, listRuns, listSearchSections, listSessions, listSharedCalendarEvents, listSharedCalendars, listSharePeople, listSharesGiven, listSharesReceived, listTelegramStrangers, listThemes, listWebSources, logout, markAllNotificationsRead, markConversationRead, markNotificationRead, muteShareSender, offerShare, openProjectTopic, type Options, passTourStep, pauseBackgroundTask, pinHomePage, pinHomeWidget, pollLoginChallenge, previewReport, readHomePageData, readHomeWidget, readPageStorage, reconnectTelegram, recordAskForm, refreshAiModels, regenerateAnswer, regenerateRecoveryCodes, rejoinConversationPart, removeMcpServer, removeModulePackage, removeModulePackageWithData, removeNotification, removeOwnMcpServer, removePageStorage, removeProjectFile, removePushSubscription, removeSkill, renderHomeWidget, renderModuleView, requestDataExport, restartOnboarding, restartTour, restoreArtifactVersion, restoreMemoryVersion, restoreProject, resumeBackgroundTask, revealEncryptionKey, reviewModulePackage, revokeApiToken, revokeHomePage, revokeInvite, revokeModulePermission, revokeShare, runJobNow, runModuleAction, runModuleAutomation, runModuleCommand, runNotificationAction, runViewAction, saveCapture, saveModuleSettings, search, searchConversations, searchFonts, searchMcpRegistry, searchOwnMcpRegistry, searchSkillCatalog, sendMessage, setAccountProfile, setAccountRights, setAiEnabled, setAiProviderLimits, setAiRole, setAskSettings, setBackgroundTaskLevel, setBudget, setChatText, setConfirmationSettings, setConversationConfirmation, setConversationPartSettings, setMobileNavigation, setNotificationFocus, setNotificationSettings, setOnboardingStep, setPrivacy, setPrivacyTheme, setProfile, setRegistration, setSearchSections, setShareAssistant, setShareInBrief, setShareLevel, setShareNotifyOwner, setSpendingLimit, setTelegramMiniApp, setTelegramMiniAppUrl, setTelegramMode, setTelegramSettings, setTelegramToken, setVoiceReplies, setWelcomeStep, signInFromMiniApp, startConversationPart, startTotpSetup, stepUp, stopBackgroundTask, stopRun, subscribePush, switchMyModule, transcribeVoice, trustModulePackage, unblockAccount, undoModuleDraft, undoToolCall, unlinkProjectTopic, unmuteShareSender, updateAiProvider, updateArtifact, updateAuditStorage, updateAutomation, updateCalendar, updateCalendarEvent, updateCalendarSettings, updateConversation, updateHomeLayout, updateHomeWidget, updateJob, updateMcpServer, updateModuleDraft, updateOwnMcpServer, updateProject, updateRightsProfile, updateSharedCalendarEvent, updateSkill, updateTheme, updateWebSource, uploadAttachment, writeMemoryFile, writePageStorage } from '../sdk.gen';
import type { AcceptInvitationData, AcceptInvitationError, AcceptInvitationResponse, AcceptShareData, AcceptShareError, AcceptShareResponse, ActivateThemeData, ActivateThemeError, ActivateThemeResponse, AddArtifactVersionData, AddArtifactVersionError, AddArtifactVersionResponse, AddJobFeedbackData, AddJobFeedbackError, AddJobFeedbackResponse, AddMcpServerData, AddMcpServerError, AddMcpServerResponse, AddOwnMcpServerData, AddOwnMcpServerError, AddOwnMcpServerResponse, AddProjectFilesData, AddProjectFilesError, AddProjectFilesResponse, AllowHomePageData, AllowHomePageError, AllowHomePageResponse, AnswerAskData, AnswerAskError, AnswerAskResponse, AnswerAskValueData, AnswerAskValueError, AnswerAskValueResponse, AnswerQuestionData, AnswerQuestionError, AnswerQuestionResponse, ApproveModuleInstallRequestData, ApproveModuleInstallRequestError, ApproveModuleInstallRequestResponse, AskSearchData, AskSearchError, AskSearchResponse, AuthorizeMcpServerData, AuthorizeMcpServerError, AuthorizeMcpServerResponse, AuthorizeOwnMcpServerData, AuthorizeOwnMcpServerError, AuthorizeOwnMcpServerResponse, BlockAccountData, BlockAccountError, BlockAccountResponse, BulkArtifactsData, BulkArtifactsError, BulkArtifactsResponse, CancelSearchQuestionData, CancelSearchQuestionError, CancelSearchQuestionResponse, ChangeCalendarLayerItemData, ChangeCalendarLayerItemError, ChangeCalendarLayerItemResponse, ChangeMcpServerData, ChangeMcpServerError, ChangeMcpServerResponse, ChangeOwnMcpServerData, ChangeOwnMcpServerError, ChangeOwnMcpServerResponse, ChangeSkillData, ChangeSkillError, ChangeSkillResponse, CheckHubUpdateData, CheckHubUpdateError, CheckHubUpdateResponse, CheckInvitationData, CheckInvitationError, CheckInvitationResponse, CheckMcpServerData, CheckMcpServerError, CheckMcpServerResponse, CheckModuleCatalogData, CheckModuleCatalogError, CheckModuleCatalogResponse, CheckOwnMcpServerData, CheckOwnMcpServerError, CheckOwnMcpServerResponse, CheckTelegramData, CheckTelegramError, CheckTelegramMiniAppData, CheckTelegramMiniAppError, CheckTelegramMiniAppResponse, CheckTelegramResponse, ClearPageStorageData, ClearPageStorageError, ClearPageStorageResponse, ClearTelegramStrangersData, ClearTelegramStrangersError, ClearTelegramStrangersResponse, CompleteCalendarLayerItemData, CompleteCalendarLayerItemError, CompleteCalendarLayerItemResponse, CompleteMcpAuthorizationData, CompleteMcpAuthorizationError, CompleteOnboardingData, CompleteOnboardingError, CompleteOnboardingResponse, CompleteOwnMcpAuthorizationData, CompleteOwnMcpAuthorizationError, CompleteWelcomeData, CompleteWelcomeError, CompleteWelcomeResponse, ConfirmAskCardData, ConfirmAskCardError, ConfirmAskCardResponse, ContinueConversationPartData, ContinueConversationPartError, ContinueConversationPartResponse, CreateAiProviderData, CreateAiProviderError, CreateAiProviderResponse, CreateApiTokenData, CreateApiTokenError, CreateApiTokenResponse, CreateArtifactData, CreateArtifactError, CreateArtifactResponse, CreateBackgroundTaskData, CreateBackgroundTaskError, CreateBackgroundTaskResponse, CreateCalendarData, CreateCalendarError, CreateCalendarEventData, CreateCalendarEventError, CreateCalendarEventResponse, CreateCalendarResponse, CreateConversationData, CreateConversationError, CreateConversationResponse, CreateInviteData, CreateInviteError, CreateInviteResponse, CreateJobData, CreateJobError, CreateJobResponse, CreateLoginChallengeData, CreateLoginChallengeError, CreateLoginChallengeResponse, CreateModuleDraftData, CreateModuleDraftError, CreateModuleDraftResponse, CreateProjectData, CreateProjectError, CreateProjectResponse, CreateRecordLinkData, CreateRecordLinkError, CreateRecordLinkResponse, CreateRightsProfileData, CreateRightsProfileError, CreateRightsProfileResponse, CreateSharedCalendarEventData, CreateSharedCalendarEventError, CreateSharedCalendarEventResponse, CreateThemeData, CreateThemeError, CreateThemeResponse, CreateWebSourceData, CreateWebSourceError, CreateWebSourceResponse, DecideAskData, DecideAskError, DecideAskResponse, DecideModuleDraftData, DecideModuleDraftError, DecideModuleDraftResponse, DecideToolCallData, DecideToolCallError, DecideToolCallResponse, DeclineModuleInstallRequestData, DeclineModuleInstallRequestError, DeclineModuleInstallRequestResponse, DeclineShareData, DeclineShareError, DeclineShareResponse, DeleteAccountData, DeleteAccountError, DeleteAccountResponse, DeleteAiProviderData, DeleteAiProviderError, DeleteAiProviderResponse, DeleteCalendarData, DeleteCalendarError, DeleteCalendarEventData, DeleteCalendarEventError, DeleteCalendarEventResponse, DeleteCalendarResponse, DeleteDataData, DeleteDataError, DeleteDataResponse, DeleteJobData, DeleteJobError, DeleteJobResponse, DeleteMemoryFileData, DeleteMemoryFileError, DeleteMemoryFileResponse, DeleteOwnAccountData, DeleteOwnAccountError, DeleteOwnAccountResponse, DeleteProjectData, DeleteProjectError, DeleteProjectResponse, DeleteRecordLinkData, DeleteRecordLinkError, DeleteRecordLinkResponse, DeleteRightsProfileData, DeleteRightsProfileError, DeleteRightsProfileResponse, DeleteSharedCalendarEventData, DeleteSharedCalendarEventError, DeleteSharedCalendarEventResponse, DeleteThemeData, DeleteThemeError, DeleteThemeResponse, DeleteWebSourceData, DeleteWebSourceError, DeleteWebSourceResponse, DisableModulePackageData, DisableModulePackageError, DisableModulePackageResponse, DisableTotpData, DisableTotpError, DisableTotpResponse, DiscardModuleSourceData, DiscardModuleSourceError, DiscardModuleSourceResponse, DismissConversationPlanData, DismissConversationPlanError, DismissConversationPlanResponse, DownloadArtifactArchiveData, DownloadArtifactArchiveError, DownloadArtifactArchiveResponse, DownloadArtifactData, DownloadArtifactError, DownloadArtifactResponse, DownloadCatalogPackageData, DownloadCatalogPackageError, DownloadCatalogPackageResponse, DownloadDataExportData, DownloadDataExportError, DownloadDataExportResponse, DropTelegramTokenData, DropTelegramTokenError, DropTelegramTokenResponse, EmptyArtifactTrashData, EmptyArtifactTrashError, EmptyArtifactTrashResponse, EnableModulePackageData, EnableModulePackageError, EnableModulePackageResponse, EnableTotpData, EnableTotpError, EnableTotpResponse, EndOtherSessionsData, EndOtherSessionsError, EndOtherSessionsResponse, EndSessionData, EndSessionError, EndSessionResponse, ExportArtifactData, ExportArtifactError, ExportArtifactResponse, ExportAuditData, ExportAuditError, ExportAuditResponse, ExportConversationData, ExportConversationError, ExportConversationResponse, ExportSettingsArchiveData, ExportSettingsArchiveError, ExportSettingsArchiveResponse, FindLinkCandidatesData, FindLinkCandidatesError, FindLinkCandidatesResponse, FinishTourData, FinishTourError, FinishTourResponse, GetAboutData, GetAboutError, GetAboutResponse, GetAccountData, GetAccountError, GetAccountProfileData, GetAccountProfileError, GetAccountProfileResponse, GetAccountResponse, GetActiveThemeStyleData, GetActiveThemeStyleError, GetActiveThemeStyleResponse, GetAiSharedData, GetAiSharedError, GetAiSharedResponse, GetAiStatusData, GetAiStatusError, GetAiStatusResponse, GetArtifactData, GetArtifactError, GetArtifactResponse, GetArtifactUsageData, GetArtifactUsageError, GetArtifactUsageResponse, GetAskData, GetAskError, GetAskResponse, GetAskSettingsData, GetAskSettingsError, GetAskSettingsResponse, GetAuditEntryData, GetAuditEntryError, GetAuditEntryResponse, GetAuditStorageData, GetAuditStorageError, GetAuditStorageResponse, GetAvatarData, GetAvatarError, GetAvatarResponse, GetBackgroundTaskData, GetBackgroundTaskError, GetBackgroundTaskResponse, GetBudgetData, GetBudgetError, GetBudgetResponse, GetCalendarEventData, GetCalendarEventError, GetCalendarEventResponse, GetCalendarSettingsData, GetCalendarSettingsError, GetCalendarSettingsResponse, GetCaptureOptionsData, GetCaptureOptionsError, GetCaptureOptionsResponse, GetChatTextData, GetChatTextError, GetChatTextResponse, GetConfirmationSettingsData, GetConfirmationSettingsError, GetConfirmationSettingsResponse, GetConversationContextData, GetConversationContextError, GetConversationContextResponse, GetConversationPartSettingsData, GetConversationPartSettingsError, GetConversationPartSettingsResponse, GetConversationPlanData, GetConversationPlanError, GetConversationPlanResponse, GetCurrentSessionData, GetCurrentSessionError, GetCurrentSessionResponse, GetFontFileData, GetFontFileError, GetFontFileResponse, GetHomeLayoutData, GetHomeLayoutError, GetHomeLayoutResponse, GetHomePageData, GetHomePageError, GetHomePageResponse, GetJobData, GetJobError, GetJobResponse, GetJobRunData, GetJobRunError, GetJobRunResponse, GetMainConversationData, GetMainConversationError, GetMainConversationResponse, GetMemoryChangeData, GetMemoryChangeError, GetMemoryChangeResponse, GetMemoryFileData, GetMemoryFileError, GetMemoryFileResponse, GetMobileNavigationData, GetMobileNavigationError, GetMobileNavigationResponse, GetModuleCallsData, GetModuleCallsError, GetModuleCallsResponse, GetModuleCatalogData, GetModuleCatalogError, GetModuleCatalogResponse, GetModuleMessagesData, GetModuleMessagesError, GetModuleMessagesResponse, GetModuleSettingsData, GetModuleSettingsError, GetModuleSettingsResponse, GetModuleSourceFilesData, GetModuleSourceFilesError, GetModuleSourceFilesResponse, GetMyRightsData, GetMyRightsError, GetMyRightsResponse, GetNotificationSettingsData, GetNotificationSettingsError, GetNotificationSettingsResponse, GetOnboardingData, GetOnboardingError, GetOnboardingResponse, GetPrivacyData, GetPrivacyError, GetPrivacyResponse, GetProfileData, GetProfileError, GetProfileResponse, GetProjectData, GetProjectError, GetProjectResponse, GetPushStateData, GetPushStateError, GetPushStateResponse, GetRegistrationData, GetRegistrationError, GetRegistrationResponse, GetRunData, GetRunError, GetRunResponse, GetSearchAnswerData, GetSearchAnswerError, GetSearchAnswerResponse, GetSearchAskStatusData, GetSearchAskStatusError, GetSearchAskStatusResponse, GetSecurityStatusData, GetSecurityStatusError, GetSecurityStatusResponse, GetSharedCalendarEventData, GetSharedCalendarEventError, GetSharedCalendarEventResponse, GetSystemInfoData, GetSystemInfoError, GetSystemInfoResponse, GetTelegramConnectionData, GetTelegramConnectionError, GetTelegramConnectionResponse, GetTelegramProfileData, GetTelegramProfileError, GetTelegramProfileResponse, GetTelegramReachData, GetTelegramReachError, GetTelegramReachResponse, GetTelegramSettingsData, GetTelegramSettingsError, GetTelegramSettingsResponse, GetTourData, GetTourError, GetTourResponse, GetUpdatesData, GetUpdatesError, GetUpdatesResponse, GetUsageBreakdownData, GetUsageBreakdownError, GetUsageBreakdownResponse, GetUsageSummaryData, GetUsageSummaryError, GetUsageSummaryResponse, GetUsageTargetsData, GetUsageTargetsError, GetUsageTargetsResponse, GetUsageTopData, GetUsageTopError, GetUsageTopResponse, GetVoiceRepliesData, GetVoiceRepliesError, GetVoiceRepliesResponse, GetWelcomeData, GetWelcomeError, GetWelcomeResponse, GrantModulePermissionData, GrantModulePermissionError, GrantModulePermissionResponse, ImportSettingsArchiveData, ImportSettingsArchiveError, ImportSettingsArchiveResponse, InstallModulePackageData, InstallModulePackageError, InstallModulePackageResponse, InstallModuleSourceData, InstallModuleSourceError, InstallModuleSourceResponse, InstallSkillData, InstallSkillError, InstallSkillResponse, LeaveShareData, LeaveShareError, LeaveShareResponse, ListAccountsData, ListAccountsError, ListAccountsResponse, ListAdminAuditData, ListAdminAuditError, ListAdminAuditResponse, ListAiBalancesData, ListAiBalancesError, ListAiBalancesResponse, ListAiModelsData, ListAiModelsError, ListAiModelsResponse, ListAiProviderKindsData, ListAiProviderKindsError, ListAiProviderKindsResponse, ListAiProvidersData, ListAiProvidersError, ListAiProvidersResponse, ListAiRolesData, ListAiRolesError, ListAiRolesResponse, ListApiTokensData, ListApiTokenSectionsData, ListApiTokenSectionsError, ListApiTokenSectionsResponse, ListApiTokensError, ListApiTokensResponse, ListArtifactOriginsData, ListArtifactOriginsError, ListArtifactOriginsResponse, ListArtifactsData, ListArtifactsError, ListArtifactsResponse, ListArtifactVersionsData, ListArtifactVersionsError, ListArtifactVersionsResponse, ListAsksData, ListAsksError, ListAsksResponse, ListAuditData, ListAuditError, ListAuditResponse, ListAutomationRunsData, ListAutomationRunsError, ListAutomationRunsResponse, ListAutomationsData, ListAutomationsError, ListAutomationsResponse, ListBackgroundTasksData, ListBackgroundTasksError, ListBackgroundTasksResponse, ListCalendarEventsData, ListCalendarEventsError, ListCalendarEventsResponse, ListCalendarLayerItemsData, ListCalendarLayerItemsError, ListCalendarLayerItemsResponse, ListCalendarLayersData, ListCalendarLayersError, ListCalendarLayersResponse, ListCalendarsData, ListCalendarsError, ListCalendarsResponse, ListConversationsData, ListConversationsError, ListConversationsResponse, ListDataExportsData, ListDataExportsError, ListDataExportsResponse, ListExtensionCallsData, ListExtensionCallsError, ListExtensionCallsResponse, ListExtensionsData, ListExtensionsError, ListExtensionsResponse, ListHomeDraftsData, ListHomeDraftsError, ListHomeDraftsResponse, ListInvitesData, ListInvitesError, ListInvitesResponse, ListJobRunsData, ListJobRunsError, ListJobRunsResponse, ListJobsData, ListJobsError, ListJobsResponse, ListJobTemplatesData, ListJobTemplatesError, ListJobTemplatesResponse, ListLogsData, ListLogsError, ListLogsResponse, ListMemoryFilesData, ListMemoryFilesError, ListMemoryFilesResponse, ListMessagesData, ListMessagesError, ListMessagesResponse, ListModuleCommandsData, ListModuleCommandsError, ListModuleCommandsResponse, ListModuleCountersData, ListModuleCountersError, ListModuleCountersResponse, ListModuleDraftsData, ListModuleDraftsError, ListModuleDraftsResponse, ListModuleInstallRequestsData, ListModuleInstallRequestsError, ListModuleInstallRequestsResponse, ListModulePackagesData, ListModulePackagesError, ListModulePackagesResponse, ListModuleRegistryData, ListModuleRegistryError, ListModuleRegistryResponse, ListModuleSourcesData, ListModuleSourcesError, ListModuleSourcesResponse, ListMutedShareSendersData, ListMutedShareSendersError, ListMutedShareSendersResponse, ListMyModulesData, ListMyModulesError, ListMyModulesResponse, ListNotificationsData, ListNotificationsError, ListNotificationsResponse, ListOwnMcpServersData, ListOwnMcpServersError, ListOwnMcpServersResponse, ListPendingToolCallsData, ListPendingToolCallsError, ListPendingToolCallsResponse, ListProjectsData, ListProjectsError, ListProjectsResponse, ListQueuesData, ListQueuesError, ListQueuesResponse, ListRecordLinksData, ListRecordLinksError, ListRecordLinksResponse, ListRightsProfilesData, ListRightsProfilesError, ListRightsProfilesResponse, ListRunsData, ListRunsError, ListRunsResponse, ListSearchSectionsData, ListSearchSectionsError, ListSearchSectionsResponse, ListSessionsData, ListSessionsError, ListSessionsResponse, ListSharedCalendarEventsData, ListSharedCalendarEventsError, ListSharedCalendarEventsResponse, ListSharedCalendarsData, ListSharedCalendarsError, ListSharedCalendarsResponse, ListSharePeopleData, ListSharePeopleError, ListSharePeopleResponse, ListSharesGivenData, ListSharesGivenError, ListSharesGivenResponse, ListSharesReceivedData, ListSharesReceivedError, ListSharesReceivedResponse, ListTelegramStrangersData, ListTelegramStrangersError, ListTelegramStrangersResponse, ListThemesData, ListThemesError, ListThemesResponse, ListWebSourcesData, ListWebSourcesError, ListWebSourcesResponse, LogoutData, LogoutError, LogoutResponse, MarkAllNotificationsReadData, MarkAllNotificationsReadError, MarkAllNotificationsReadResponse, MarkConversationReadData, MarkConversationReadError, MarkConversationReadResponse, MarkNotificationReadData, MarkNotificationReadError, MarkNotificationReadResponse, MuteShareSenderData, MuteShareSenderError, MuteShareSenderResponse, OfferShareData, OfferShareError, OfferShareResponse, OpenProjectTopicData, OpenProjectTopicError, OpenProjectTopicResponse, PassTourStepData, PassTourStepError, PassTourStepResponse, PauseBackgroundTaskData, PauseBackgroundTaskError, PauseBackgroundTaskResponse, PinHomePageData, PinHomePageError, PinHomePageResponse, PinHomeWidgetData, PinHomeWidgetError, PinHomeWidgetResponse, PollLoginChallengeData, PollLoginChallengeError, PollLoginChallengeResponse, PreviewReportData, PreviewReportError, PreviewReportResponse, ReadHomePageDataData, ReadHomePageDataError, ReadHomePageDataResponse, ReadHomeWidgetData, ReadHomeWidgetError, ReadHomeWidgetResponse, ReadPageStorageData, ReadPageStorageError, ReadPageStorageResponse, ReconnectTelegramData, ReconnectTelegramError, ReconnectTelegramResponse, RecordAskFormData, RecordAskFormError, RecordAskFormResponse, RefreshAiModelsData, RefreshAiModelsError, RefreshAiModelsResponse, RegenerateAnswerData, RegenerateAnswerError, RegenerateAnswerResponse, RegenerateRecoveryCodesData, RegenerateRecoveryCodesError, RegenerateRecoveryCodesResponse, RejoinConversationPartData, RejoinConversationPartError, RejoinConversationPartResponse, RemoveMcpServerData, RemoveMcpServerError, RemoveMcpServerResponse, RemoveModulePackageData, RemoveModulePackageError, RemoveModulePackageResponse, RemoveModulePackageWithDataData, RemoveModulePackageWithDataError, RemoveModulePackageWithDataResponse, RemoveNotificationData, RemoveNotificationError, RemoveNotificationResponse, RemoveOwnMcpServerData, RemoveOwnMcpServerError, RemoveOwnMcpServerResponse, RemovePageStorageData, RemovePageStorageError, RemovePageStorageResponse, RemoveProjectFileData, RemoveProjectFileError, RemoveProjectFileResponse, RemovePushSubscriptionData, RemovePushSubscriptionError, RemovePushSubscriptionResponse, RemoveSkillData, RemoveSkillError, RemoveSkillResponse, RenderHomeWidgetData, RenderHomeWidgetError, RenderHomeWidgetResponse, RenderModuleViewData, RenderModuleViewError, RenderModuleViewResponse, RequestDataExportData, RequestDataExportError, RequestDataExportResponse, RestartOnboardingData, RestartOnboardingError, RestartOnboardingResponse, RestartTourData, RestartTourError, RestartTourResponse, RestoreArtifactVersionData, RestoreArtifactVersionError, RestoreArtifactVersionResponse, RestoreMemoryVersionData, RestoreMemoryVersionError, RestoreMemoryVersionResponse, RestoreProjectData, RestoreProjectError, RestoreProjectResponse, ResumeBackgroundTaskData, ResumeBackgroundTaskError, ResumeBackgroundTaskResponse, RevealEncryptionKeyData, RevealEncryptionKeyError, RevealEncryptionKeyResponse, ReviewModulePackageData, ReviewModulePackageError, ReviewModulePackageResponse, RevokeApiTokenData, RevokeApiTokenError, RevokeApiTokenResponse, RevokeHomePageData, RevokeHomePageError, RevokeHomePageResponse, RevokeInviteData, RevokeInviteError, RevokeInviteResponse, RevokeModulePermissionData, RevokeModulePermissionError, RevokeModulePermissionResponse, RevokeShareData, RevokeShareError, RevokeShareResponse, RunJobNowData, RunJobNowError, RunJobNowResponse, RunModuleActionData, RunModuleActionError, RunModuleActionResponse, RunModuleAutomationData, RunModuleAutomationError, RunModuleAutomationResponse, RunModuleCommandData, RunModuleCommandError, RunModuleCommandResponse, RunNotificationActionData, RunNotificationActionError, RunNotificationActionResponse, RunViewActionData, RunViewActionError, RunViewActionResponse, SaveCaptureData, SaveCaptureError, SaveCaptureResponse, SaveModuleSettingsData, SaveModuleSettingsError, SaveModuleSettingsResponse, SearchConversationsData, SearchConversationsError, SearchConversationsResponse, SearchData, SearchError, SearchFontsData, SearchFontsError, SearchFontsResponse, SearchMcpRegistryData, SearchMcpRegistryError, SearchMcpRegistryResponse, SearchOwnMcpRegistryData, SearchOwnMcpRegistryError, SearchOwnMcpRegistryResponse, SearchResponse, SearchSkillCatalogData, SearchSkillCatalogError, SearchSkillCatalogResponse, SendMessageData, SendMessageError, SendMessageResponse, SetAccountProfileData, SetAccountProfileError, SetAccountProfileResponse, SetAccountRightsData, SetAccountRightsError, SetAccountRightsResponse, SetAiEnabledData, SetAiEnabledError, SetAiEnabledResponse, SetAiProviderLimitsData, SetAiProviderLimitsError, SetAiProviderLimitsResponse, SetAiRoleData, SetAiRoleError, SetAiRoleResponse, SetAskSettingsData, SetAskSettingsError, SetAskSettingsResponse, SetBackgroundTaskLevelData, SetBackgroundTaskLevelError, SetBackgroundTaskLevelResponse, SetBudgetData, SetBudgetError, SetBudgetResponse, SetChatTextData, SetChatTextError, SetChatTextResponse, SetConfirmationSettingsData, SetConfirmationSettingsError, SetConfirmationSettingsResponse, SetConversationConfirmationData, SetConversationConfirmationError, SetConversationConfirmationResponse, SetConversationPartSettingsData, SetConversationPartSettingsError, SetConversationPartSettingsResponse, SetMobileNavigationData, SetMobileNavigationError, SetMobileNavigationResponse, SetNotificationFocusData, SetNotificationFocusError, SetNotificationFocusResponse, SetNotificationSettingsData, SetNotificationSettingsError, SetNotificationSettingsResponse, SetOnboardingStepData, SetOnboardingStepError, SetOnboardingStepResponse, SetPrivacyData, SetPrivacyError, SetPrivacyResponse, SetPrivacyThemeData, SetPrivacyThemeError, SetPrivacyThemeResponse, SetProfileData, SetProfileError, SetProfileResponse, SetRegistrationData, SetRegistrationError, SetRegistrationResponse, SetSearchSectionsData, SetSearchSectionsError, SetSearchSectionsResponse, SetShareAssistantData, SetShareAssistantError, SetShareAssistantResponse, SetShareInBriefData, SetShareInBriefError, SetShareInBriefResponse, SetShareLevelData, SetShareLevelError, SetShareLevelResponse, SetShareNotifyOwnerData, SetShareNotifyOwnerError, SetShareNotifyOwnerResponse, SetSpendingLimitData, SetSpendingLimitError, SetSpendingLimitResponse, SetTelegramMiniAppData, SetTelegramMiniAppError, SetTelegramMiniAppResponse, SetTelegramMiniAppUrlData, SetTelegramMiniAppUrlError, SetTelegramMiniAppUrlResponse, SetTelegramModeData, SetTelegramModeError, SetTelegramModeResponse, SetTelegramSettingsData, SetTelegramSettingsError, SetTelegramSettingsResponse, SetTelegramTokenData, SetTelegramTokenError, SetTelegramTokenResponse, SetVoiceRepliesData, SetVoiceRepliesError, SetVoiceRepliesResponse, SetWelcomeStepData, SetWelcomeStepError, SetWelcomeStepResponse, SignInFromMiniAppData, SignInFromMiniAppError, SignInFromMiniAppResponse, StartConversationPartData, StartConversationPartError, StartConversationPartResponse, StartTotpSetupData, StartTotpSetupError, StartTotpSetupResponse, StepUpData, StepUpError, StepUpResponse, StopBackgroundTaskData, StopBackgroundTaskError, StopBackgroundTaskResponse, StopRunData, StopRunError, StopRunResponse, SubscribePushData, SubscribePushError, SubscribePushResponse, SwitchMyModuleData, SwitchMyModuleError, SwitchMyModuleResponse, TranscribeVoiceData, TranscribeVoiceError, TranscribeVoiceResponse, TrustModulePackageData, TrustModulePackageError, TrustModulePackageResponse, UnblockAccountData, UnblockAccountError, UnblockAccountResponse, UndoModuleDraftData, UndoModuleDraftError, UndoModuleDraftResponse, UndoToolCallData, UndoToolCallError, UndoToolCallResponse, UnlinkProjectTopicData, UnlinkProjectTopicError, UnlinkProjectTopicResponse, UnmuteShareSenderData, UnmuteShareSenderError, UnmuteShareSenderResponse, UpdateAiProviderData, UpdateAiProviderError, UpdateAiProviderResponse, UpdateArtifactData, UpdateArtifactError, UpdateArtifactResponse, UpdateAuditStorageData, UpdateAuditStorageError, UpdateAuditStorageResponse, UpdateAutomationData, UpdateAutomationError, UpdateAutomationResponse, UpdateCalendarData, UpdateCalendarError, UpdateCalendarEventData, UpdateCalendarEventError, UpdateCalendarEventResponse, UpdateCalendarResponse, UpdateCalendarSettingsData, UpdateCalendarSettingsError, UpdateCalendarSettingsResponse, UpdateConversationData, UpdateConversationError, UpdateConversationResponse, UpdateHomeLayoutData, UpdateHomeLayoutError, UpdateHomeLayoutResponse, UpdateHomeWidgetData, UpdateHomeWidgetError, UpdateHomeWidgetResponse, UpdateJobData, UpdateJobError, UpdateJobResponse, UpdateMcpServerData, UpdateMcpServerError, UpdateMcpServerResponse, UpdateModuleDraftData, UpdateModuleDraftError, UpdateModuleDraftResponse, UpdateOwnMcpServerData, UpdateOwnMcpServerError, UpdateOwnMcpServerResponse, UpdateProjectData, UpdateProjectError, UpdateProjectResponse, UpdateRightsProfileData, UpdateRightsProfileError, UpdateRightsProfileResponse, UpdateSharedCalendarEventData, UpdateSharedCalendarEventError, UpdateSharedCalendarEventResponse, UpdateSkillData, UpdateSkillError, UpdateSkillResponse, UpdateThemeData, UpdateThemeError, UpdateThemeResponse, UpdateWebSourceData, UpdateWebSourceError, UpdateWebSourceResponse, UploadAttachmentData, UploadAttachmentError, UploadAttachmentResponse, WriteMemoryFileData, WriteMemoryFileError, WriteMemoryFileResponse, WritePageStorageData, WritePageStorageError, WritePageStorageResponse } from '../types.gen';

export type QueryKey<TOptions extends Options> = [
    Pick<TOptions, 'baseUrl' | 'body' | 'headers' | 'path' | 'query'> & {
        _id: string;
        _infinite?: boolean;
        tags?: ReadonlyArray<string>;
    }
];

const createQueryKey = <TOptions extends Options>(id: string, options?: TOptions, infinite?: boolean, tags?: ReadonlyArray<string>): [
    QueryKey<TOptions>[0]
] => {
    const params: QueryKey<TOptions>[0] = { _id: id, baseUrl: options?.baseUrl || (options?.client ?? client).getConfig().baseUrl } as QueryKey<TOptions>[0];
    if (infinite) {
        params._infinite = infinite;
    }
    if (tags) {
        params.tags = tags;
    }
    if (options?.body) {
        params.body = options.body;
    }
    if (options?.headers) {
        params.headers = options.headers;
    }
    if (options?.path) {
        params.path = options.path;
    }
    if (options?.query) {
        params.query = options.query;
    }
    return [params];
};

export const getSystemInfoQueryKey = (options?: Options<GetSystemInfoData>) => createQueryKey('getSystemInfo', options);

/**
 * Name and version of this instance
 */
export const getSystemInfoOptions = (options?: Options<GetSystemInfoData>) => queryOptions<GetSystemInfoResponse, GetSystemInfoError, GetSystemInfoResponse, ReturnType<typeof getSystemInfoQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getSystemInfo({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getSystemInfoQueryKey(options)
});

export const listMyModulesQueryKey = (options?: Options<ListMyModulesData>) => createQueryKey('listMyModules', options);

/**
 * Installed modules and what each is to this account
 */
export const listMyModulesOptions = (options?: Options<ListMyModulesData>) => queryOptions<ListMyModulesResponse, ListMyModulesError, ListMyModulesResponse, ReturnType<typeof listMyModulesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listMyModules({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listMyModulesQueryKey(options)
});

/**
 * Switch a module on or off for this account alone
 */
export const switchMyModuleMutation = (options?: Partial<Options<SwitchMyModuleData>>): UseMutationOptions<SwitchMyModuleResponse, SwitchMyModuleError, Options<SwitchMyModuleData>> => {
    const mutationOptions: UseMutationOptions<SwitchMyModuleResponse, SwitchMyModuleError, Options<SwitchMyModuleData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await switchMyModule({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listModuleRegistryQueryKey = (options?: Options<ListModuleRegistryData>) => createQueryKey('listModuleRegistry', options);

/**
 * Active modules with their frontend entry points
 */
export const listModuleRegistryOptions = (options?: Options<ListModuleRegistryData>) => queryOptions<ListModuleRegistryResponse, ListModuleRegistryError, ListModuleRegistryResponse, ReturnType<typeof listModuleRegistryQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listModuleRegistry({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listModuleRegistryQueryKey(options)
});

export const listModuleCountersQueryKey = (options?: Options<ListModuleCountersData>) => createQueryKey('listModuleCounters', options);

/**
 * What waits for the owner in each module (overdue, unanswered), for the menu
 */
export const listModuleCountersOptions = (options?: Options<ListModuleCountersData>) => queryOptions<ListModuleCountersResponse, ListModuleCountersError, ListModuleCountersResponse, ReturnType<typeof listModuleCountersQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listModuleCounters({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listModuleCountersQueryKey(options)
});

export const listModulePackagesQueryKey = (options?: Options<ListModulePackagesData>) => createQueryKey('listModulePackages', options);

/**
 * Installed packages with trust level, signature, permissions, status and last error
 */
export const listModulePackagesOptions = (options?: Options<ListModulePackagesData>) => queryOptions<ListModulePackagesResponse, ListModulePackagesError, ListModulePackagesResponse, ReturnType<typeof listModulePackagesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listModulePackages({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listModulePackagesQueryKey(options)
});

/**
 * Install a package from a .mosaicmod file, or update an installed one
 *
 * A new package runs isolated; an update keeps the current trust level. A package without a valid signature is refused until `confirmUnsigned` is true, an update that asks for new rights until `confirmPermissions` is true.
 */
export const installModulePackageMutation = (options?: Partial<Options<InstallModulePackageData>>): UseMutationOptions<InstallModulePackageResponse, InstallModulePackageError, Options<InstallModulePackageData>> => {
    const mutationOptions: UseMutationOptions<InstallModulePackageResponse, InstallModulePackageError, Options<InstallModulePackageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await installModulePackage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * What installing a package file would ask of the owner: rights against the installed version, signature and needed modules; nothing is installed
 */
export const reviewModulePackageMutation = (options?: Partial<Options<ReviewModulePackageData>>): UseMutationOptions<ReviewModulePackageResponse, ReviewModulePackageError, Options<ReviewModulePackageData>> => {
    const mutationOptions: UseMutationOptions<ReviewModulePackageResponse, ReviewModulePackageError, Options<ReviewModulePackageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await reviewModulePackage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Switch a package on
 */
export const enableModulePackageMutation = (options?: Partial<Options<EnableModulePackageData>>): UseMutationOptions<EnableModulePackageResponse, EnableModulePackageError, Options<EnableModulePackageData>> => {
    const mutationOptions: UseMutationOptions<EnableModulePackageResponse, EnableModulePackageError, Options<EnableModulePackageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await enableModulePackage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Switch a package off; its data stays
 */
export const disableModulePackageMutation = (options?: Partial<Options<DisableModulePackageData>>): UseMutationOptions<DisableModulePackageResponse, DisableModulePackageError, Options<DisableModulePackageData>> => {
    const mutationOptions: UseMutationOptions<DisableModulePackageResponse, DisableModulePackageError, Options<DisableModulePackageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await disableModulePackage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Promote an isolated package to trusted: its backend then runs inside the hub
 *
 * A package without a valid signature is refused until `confirmUnsigned` is true. With a bot the answer says `confirmation: telegram` and the package changes once the owner confirms there (10 minutes).
 */
export const trustModulePackageMutation = (options?: Partial<Options<TrustModulePackageData>>): UseMutationOptions<TrustModulePackageResponse, TrustModulePackageError, Options<TrustModulePackageData>> => {
    const mutationOptions: UseMutationOptions<TrustModulePackageResponse, TrustModulePackageError, Options<TrustModulePackageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await trustModulePackage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Take a right back from an isolated package; its very next call is refused
 */
export const revokeModulePermissionMutation = (options?: Partial<Options<RevokeModulePermissionData>>): UseMutationOptions<RevokeModulePermissionResponse, RevokeModulePermissionError, Options<RevokeModulePermissionData>> => {
    const mutationOptions: UseMutationOptions<RevokeModulePermissionResponse, RevokeModulePermissionError, Options<RevokeModulePermissionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await revokeModulePermission({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Allow an isolated package a right it declares: the artifact library or an AI provider
 *
 * Takes effect on the next call, without a reinstall. For `aiProvider` the key of every connection of the module's provider is then sent to the hosts the package lists.
 */
export const grantModulePermissionMutation = (options?: Partial<Options<GrantModulePermissionData>>): UseMutationOptions<GrantModulePermissionResponse, GrantModulePermissionError, Options<GrantModulePermissionData>> => {
    const mutationOptions: UseMutationOptions<GrantModulePermissionResponse, GrantModulePermissionError, Options<GrantModulePermissionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await grantModulePermission({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Remove a package and its files; its data in schema mod_<slug> stays
 */
export const removeModulePackageMutation = (options?: Partial<Options<RemoveModulePackageData>>): UseMutationOptions<RemoveModulePackageResponse, RemoveModulePackageError, Options<RemoveModulePackageData>> => {
    const mutationOptions: UseMutationOptions<RemoveModulePackageResponse, RemoveModulePackageError, Options<RemoveModulePackageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removeModulePackage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Remove a package, its files and its data: the schema mod_<slug> is dropped
 */
export const removeModulePackageWithDataMutation = (options?: Partial<Options<RemoveModulePackageWithDataData>>): UseMutationOptions<RemoveModulePackageWithDataResponse, RemoveModulePackageWithDataError, Options<RemoveModulePackageWithDataData>> => {
    const mutationOptions: UseMutationOptions<RemoveModulePackageWithDataResponse, RemoveModulePackageWithDataError, Options<RemoveModulePackageWithDataData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removeModulePackageWithData({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listModuleSourcesQueryKey = (options?: Options<ListModuleSourcesData>) => createQueryKey('listModuleSources', options);

/**
 * Modules the agent wrote and built, with the rights each build asks for
 */
export const listModuleSourcesOptions = (options?: Options<ListModuleSourcesData>) => queryOptions<ListModuleSourcesResponse, ListModuleSourcesError, ListModuleSourcesResponse, ReturnType<typeof listModuleSourcesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listModuleSources({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listModuleSourcesQueryKey(options)
});

export const getModuleSourceFilesQueryKey = (options: Options<GetModuleSourceFilesData>) => createQueryKey('getModuleSourceFiles', options);

/**
 * The sources of a module the agent wrote, to be read before installing
 */
export const getModuleSourceFilesOptions = (options: Options<GetModuleSourceFilesData>) => queryOptions<GetModuleSourceFilesResponse, GetModuleSourceFilesError, GetModuleSourceFilesResponse, ReturnType<typeof getModuleSourceFilesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getModuleSourceFiles({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getModuleSourceFilesQueryKey(options)
});

/**
 * Install the build of a module the agent wrote; it always runs isolated
 *
 * `sha256` is the build the owner reviewed: when the draft was built again since, the answer is a conflict.
 */
export const installModuleSourceMutation = (options?: Partial<Options<InstallModuleSourceData>>): UseMutationOptions<InstallModuleSourceResponse, InstallModuleSourceError, Options<InstallModuleSourceData>> => {
    const mutationOptions: UseMutationOptions<InstallModuleSourceResponse, InstallModuleSourceError, Options<InstallModuleSourceData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await installModuleSource({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete the sources and builds of a module the agent wrote; an installed one stays
 */
export const discardModuleSourceMutation = (options?: Partial<Options<DiscardModuleSourceData>>): UseMutationOptions<DiscardModuleSourceResponse, DiscardModuleSourceError, Options<DiscardModuleSourceData>> => {
    const mutationOptions: UseMutationOptions<DiscardModuleSourceResponse, DiscardModuleSourceError, Options<DiscardModuleSourceData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await discardModuleSource({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getModuleSettingsQueryKey = (options: Options<GetModuleSettingsData>) => createQueryKey('getModuleSettings', options);

/**
 * The settings form of a module; secrets only say whether they are set
 */
export const getModuleSettingsOptions = (options: Options<GetModuleSettingsData>) => queryOptions<GetModuleSettingsResponse, GetModuleSettingsError, GetModuleSettingsResponse, ReturnType<typeof getModuleSettingsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getModuleSettings({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getModuleSettingsQueryKey(options)
});

/**
 * Save settings and secrets of a module; nothing is written unless every value fits
 */
export const saveModuleSettingsMutation = (options?: Partial<Options<SaveModuleSettingsData>>): UseMutationOptions<SaveModuleSettingsResponse, SaveModuleSettingsError, Options<SaveModuleSettingsData>> => {
    const mutationOptions: UseMutationOptions<SaveModuleSettingsResponse, SaveModuleSettingsError, Options<SaveModuleSettingsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await saveModuleSettings({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listNotificationsQueryKey = (options?: Options<ListNotificationsData>) => createQueryKey('listNotifications', options);

/**
 * The newest notifications and how many are unread
 */
export const listNotificationsOptions = (options?: Options<ListNotificationsData>) => queryOptions<ListNotificationsResponse, ListNotificationsError, ListNotificationsResponse, ReturnType<typeof listNotificationsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listNotifications({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listNotificationsQueryKey(options)
});

export const getNotificationSettingsQueryKey = (options?: Options<GetNotificationSettingsData>) => createQueryKey('getNotificationSettings', options);

/**
 * Quiet hours and focus mode for Telegram messages
 */
export const getNotificationSettingsOptions = (options?: Options<GetNotificationSettingsData>) => queryOptions<GetNotificationSettingsResponse, GetNotificationSettingsError, GetNotificationSettingsResponse, ReturnType<typeof getNotificationSettingsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getNotificationSettings({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getNotificationSettingsQueryKey(options)
});

/**
 * Set the daily quiet window; critical messages still go through
 */
export const setNotificationSettingsMutation = (options?: Partial<Options<SetNotificationSettingsData>>): UseMutationOptions<SetNotificationSettingsResponse, SetNotificationSettingsError, Options<SetNotificationSettingsData>> => {
    const mutationOptions: UseMutationOptions<SetNotificationSettingsResponse, SetNotificationSettingsError, Options<SetNotificationSettingsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setNotificationSettings({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Hold Telegram messages back for a while, or end that early
 */
export const setNotificationFocusMutation = (options?: Partial<Options<SetNotificationFocusData>>): UseMutationOptions<SetNotificationFocusResponse, SetNotificationFocusError, Options<SetNotificationFocusData>> => {
    const mutationOptions: UseMutationOptions<SetNotificationFocusResponse, SetNotificationFocusError, Options<SetNotificationFocusData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setNotificationFocus({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Mark every notification read
 */
export const markAllNotificationsReadMutation = (options?: Partial<Options<MarkAllNotificationsReadData>>): UseMutationOptions<MarkAllNotificationsReadResponse, MarkAllNotificationsReadError, Options<MarkAllNotificationsReadData>> => {
    const mutationOptions: UseMutationOptions<MarkAllNotificationsReadResponse, MarkAllNotificationsReadError, Options<MarkAllNotificationsReadData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await markAllNotificationsRead({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Mark one notification read
 */
export const markNotificationReadMutation = (options?: Partial<Options<MarkNotificationReadData>>): UseMutationOptions<MarkNotificationReadResponse, MarkNotificationReadError, Options<MarkNotificationReadData>> => {
    const mutationOptions: UseMutationOptions<MarkNotificationReadResponse, MarkNotificationReadError, Options<MarkNotificationReadData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await markNotificationRead({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Take a notification out of the list; one not yet sent to Telegram is not sent
 */
export const removeNotificationMutation = (options?: Partial<Options<RemoveNotificationData>>): UseMutationOptions<RemoveNotificationResponse, RemoveNotificationError, Options<RemoveNotificationData>> => {
    const mutationOptions: UseMutationOptions<RemoveNotificationResponse, RemoveNotificationError, Options<RemoveNotificationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removeNotification({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Press a button of a notification that runs a tool, under the write policy of the agent
 */
export const runNotificationActionMutation = (options?: Partial<Options<RunNotificationActionData>>): UseMutationOptions<RunNotificationActionResponse, RunNotificationActionError, Options<RunNotificationActionData>> => {
    const mutationOptions: UseMutationOptions<RunNotificationActionResponse, RunNotificationActionError, Options<RunNotificationActionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await runNotificationAction({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listAutomationsQueryKey = (options?: Options<ListAutomationsData>) => createQueryKey('listAutomations', options);

/**
 * Jobs and repeating schedules that run on their own
 */
export const listAutomationsOptions = (options?: Options<ListAutomationsData>) => queryOptions<ListAutomationsResponse, ListAutomationsError, ListAutomationsResponse, ReturnType<typeof listAutomationsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAutomations({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAutomationsQueryKey(options)
});

/**
 * Pause or resume an automation, move the time of a daily job or skip public holidays
 */
export const updateAutomationMutation = (options?: Partial<Options<UpdateAutomationData>>): UseMutationOptions<UpdateAutomationResponse, UpdateAutomationError, Options<UpdateAutomationData>> => {
    const mutationOptions: UseMutationOptions<UpdateAutomationResponse, UpdateAutomationError, Options<UpdateAutomationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateAutomation({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Start an automation of a module now, whatever its schedule says
 */
export const runModuleAutomationMutation = (options?: Partial<Options<RunModuleAutomationData>>): UseMutationOptions<RunModuleAutomationResponse, RunModuleAutomationError, Options<RunModuleAutomationData>> => {
    const mutationOptions: UseMutationOptions<RunModuleAutomationResponse, RunModuleAutomationError, Options<RunModuleAutomationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await runModuleAutomation({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const searchQueryKey = (options: Options<SearchData>) => createQueryKey('search', options);

/**
 * Search the modules, chats, projects, artifacts, the calendar, memory files and jobs
 */
export const searchOptions = (options: Options<SearchData>) => queryOptions<SearchResponse, SearchError, SearchResponse, ReturnType<typeof searchQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await search({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: searchQueryKey(options)
});

export const listAuditQueryKey = (options?: Options<ListAuditData>) => createQueryKey('listAudit', options);

/**
 * Audit entries, newest first, with filters and a cursor
 */
export const listAuditOptions = (options?: Options<ListAuditData>) => queryOptions<ListAuditResponse, ListAuditError, ListAuditResponse, ReturnType<typeof listAuditQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAudit({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAuditQueryKey(options)
});

const createInfiniteParams = <K extends Pick<QueryKey<Options>[0], 'body' | 'headers' | 'path' | 'query'>>(queryKey: QueryKey<Options>, page: K) => {
    const params = { ...queryKey[0] };
    if (page.body) {
        params.body = {
            ...queryKey[0].body as any,
            ...page.body as any
        };
    }
    if (page.headers) {
        params.headers = {
            ...queryKey[0].headers,
            ...page.headers
        };
    }
    if (page.path) {
        params.path = {
            ...queryKey[0].path as any,
            ...page.path as any
        };
    }
    if (page.query) {
        params.query = {
            ...queryKey[0].query as any,
            ...page.query as any
        };
    }
    return params as unknown as typeof page;
};

export const listAuditInfiniteQueryKey = (options?: Options<ListAuditData>): QueryKey<Options<ListAuditData>> => createQueryKey('listAudit', options, true);

/**
 * Audit entries, newest first, with filters and a cursor
 */
export const listAuditInfiniteOptions = (options?: Options<ListAuditData>) => {
    const opts = infiniteQueryOptions<ListAuditResponse, ListAuditError, InfiniteData<ListAuditResponse>, QueryKey<Options<ListAuditData>>, string | Pick<QueryKey<Options<ListAuditData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<ListAuditData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    cursor: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await listAudit({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: listAuditInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

/**
 * The entries that match the filters as a CSV or JSON file
 */
export const exportAuditMutation = (options?: Partial<Options<ExportAuditData>>): UseMutationOptions<ExportAuditResponse, ExportAuditError, Options<ExportAuditData>> => {
    const mutationOptions: UseMutationOptions<ExportAuditResponse, ExportAuditError, Options<ExportAuditData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await exportAudit({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listAdminAuditQueryKey = (options?: Options<ListAdminAuditData>) => createQueryKey('listAdminAudit', options);

/**
 * What administrators did to accounts and to the hub: who, what, when and to whom, never content
 */
export const listAdminAuditOptions = (options?: Options<ListAdminAuditData>) => queryOptions<ListAdminAuditResponse, ListAdminAuditError, ListAdminAuditResponse, ReturnType<typeof listAdminAuditQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAdminAudit({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAdminAuditQueryKey(options)
});

export const listAdminAuditInfiniteQueryKey = (options?: Options<ListAdminAuditData>): QueryKey<Options<ListAdminAuditData>> => createQueryKey('listAdminAudit', options, true);

/**
 * What administrators did to accounts and to the hub: who, what, when and to whom, never content
 */
export const listAdminAuditInfiniteOptions = (options?: Options<ListAdminAuditData>) => {
    const opts = infiniteQueryOptions<ListAdminAuditResponse, ListAdminAuditError, InfiniteData<ListAdminAuditResponse>, QueryKey<Options<ListAdminAuditData>>, string | Pick<QueryKey<Options<ListAdminAuditData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<ListAdminAuditData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    cursor: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await listAdminAudit({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: listAdminAuditInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

export const getAuditStorageQueryKey = (options?: Options<GetAuditStorageData>) => createQueryKey('getAuditStorage', options);

/**
 * How long the audit log is kept and how much it holds
 */
export const getAuditStorageOptions = (options?: Options<GetAuditStorageData>) => queryOptions<GetAuditStorageResponse, GetAuditStorageError, GetAuditStorageResponse, ReturnType<typeof getAuditStorageQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAuditStorage({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAuditStorageQueryKey(options)
});

/**
 * Choose how long the audit log is kept; null goes back to the default of the server. Shortening it needs a fresh code while the second factor is on
 */
export const updateAuditStorageMutation = (options?: Partial<Options<UpdateAuditStorageData>>): UseMutationOptions<UpdateAuditStorageResponse, UpdateAuditStorageError, Options<UpdateAuditStorageData>> => {
    const mutationOptions: UseMutationOptions<UpdateAuditStorageResponse, UpdateAuditStorageError, Options<UpdateAuditStorageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateAuditStorage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getAuditEntryQueryKey = (options: Options<GetAuditEntryData>) => createQueryKey('getAuditEntry', options);

/**
 * One audit entry
 */
export const getAuditEntryOptions = (options: Options<GetAuditEntryData>) => queryOptions<GetAuditEntryResponse, GetAuditEntryError, GetAuditEntryResponse, ReturnType<typeof getAuditEntryQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAuditEntry({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAuditEntryQueryKey(options)
});

export const getUsageSummaryQueryKey = (options?: Options<GetUsageSummaryData>) => createQueryKey('getUsageSummary', options);

/**
 * Spending today and in the budget period, a forecast and a daily series
 */
export const getUsageSummaryOptions = (options?: Options<GetUsageSummaryData>) => queryOptions<GetUsageSummaryResponse, GetUsageSummaryError, GetUsageSummaryResponse, ReturnType<typeof getUsageSummaryQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getUsageSummary({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getUsageSummaryQueryKey(options)
});

export const getUsageTopQueryKey = (options?: Options<GetUsageTopData>) => createQueryKey('getUsageTop', options);

/**
 * The dearest chats and jobs of the last days
 */
export const getUsageTopOptions = (options?: Options<GetUsageTopData>) => queryOptions<GetUsageTopResponse, GetUsageTopError, GetUsageTopResponse, ReturnType<typeof getUsageTopQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getUsageTop({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getUsageTopQueryKey(options)
});

export const getUsageBreakdownQueryKey = (options?: Options<GetUsageBreakdownData>) => createQueryKey('getUsageBreakdown', options);

/**
 * The spending of the last days cut by role, model, provider or source
 */
export const getUsageBreakdownOptions = (options?: Options<GetUsageBreakdownData>) => queryOptions<GetUsageBreakdownResponse, GetUsageBreakdownError, GetUsageBreakdownResponse, ReturnType<typeof getUsageBreakdownQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getUsageBreakdown({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getUsageBreakdownQueryKey(options)
});

export const getUsageTargetsQueryKey = (options?: Options<GetUsageTargetsData>) => createQueryKey('getUsageTargets', options);

/**
 * What modules and automations spent in the last days and the limits of their own
 */
export const getUsageTargetsOptions = (options?: Options<GetUsageTargetsData>) => queryOptions<GetUsageTargetsResponse, GetUsageTargetsError, GetUsageTargetsResponse, ReturnType<typeof getUsageTargetsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getUsageTargets({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getUsageTargetsQueryKey(options)
});

export const getModuleCallsQueryKey = (options: Options<GetModuleCallsData>) => createQueryKey('getModuleCalls', options);

/**
 * The latest model calls of one module
 */
export const getModuleCallsOptions = (options: Options<GetModuleCallsData>) => queryOptions<GetModuleCallsResponse, GetModuleCallsError, GetModuleCallsResponse, ReturnType<typeof getModuleCallsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getModuleCalls({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getModuleCallsQueryKey(options)
});

/**
 * Set the limits of one module or automation in roubles; both empty removes them
 */
export const setSpendingLimitMutation = (options?: Partial<Options<SetSpendingLimitData>>): UseMutationOptions<SetSpendingLimitResponse, SetSpendingLimitError, Options<SetSpendingLimitData>> => {
    const mutationOptions: UseMutationOptions<SetSpendingLimitResponse, SetSpendingLimitError, Options<SetSpendingLimitData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setSpendingLimit({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getBudgetQueryKey = (options?: Options<GetBudgetData>) => createQueryKey('getBudget', options);

/**
 * The spending limits
 */
export const getBudgetOptions = (options?: Options<GetBudgetData>) => queryOptions<GetBudgetResponse, GetBudgetError, GetBudgetResponse, ReturnType<typeof getBudgetQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getBudget({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getBudgetQueryKey(options)
});

/**
 * Set the daily, period and per answer limits in roubles; null removes a limit
 */
export const setBudgetMutation = (options?: Partial<Options<SetBudgetData>>): UseMutationOptions<SetBudgetResponse, SetBudgetError, Options<SetBudgetData>> => {
    const mutationOptions: UseMutationOptions<SetBudgetResponse, SetBudgetError, Options<SetBudgetData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setBudget({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listAutomationRunsQueryKey = (options?: Options<ListAutomationRunsData>) => createQueryKey('listAutomationRuns', options);

/**
 * The journal of automations, the skipped runs with their reason, newest first
 */
export const listAutomationRunsOptions = (options?: Options<ListAutomationRunsData>) => queryOptions<ListAutomationRunsResponse, ListAutomationRunsError, ListAutomationRunsResponse, ReturnType<typeof listAutomationRunsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAutomationRuns({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAutomationRunsQueryKey(options)
});

export const listAutomationRunsInfiniteQueryKey = (options?: Options<ListAutomationRunsData>): QueryKey<Options<ListAutomationRunsData>> => createQueryKey('listAutomationRuns', options, true);

/**
 * The journal of automations, the skipped runs with their reason, newest first
 */
export const listAutomationRunsInfiniteOptions = (options?: Options<ListAutomationRunsData>) => {
    const opts = infiniteQueryOptions<ListAutomationRunsResponse, ListAutomationRunsError, InfiniteData<ListAutomationRunsResponse>, QueryKey<Options<ListAutomationRunsData>>, string | Pick<QueryKey<Options<ListAutomationRunsData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<ListAutomationRunsData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    cursor: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await listAutomationRuns({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: listAutomationRunsInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

export const listQueuesQueryKey = (options?: Options<ListQueuesData>) => createQueryKey('listQueues', options);

/**
 * Background queues with their counts and latest failures
 */
export const listQueuesOptions = (options?: Options<ListQueuesData>) => queryOptions<ListQueuesResponse, ListQueuesError, ListQueuesResponse, ReturnType<typeof listQueuesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listQueues({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listQueuesQueryKey(options)
});

export const listLogsQueryKey = (options?: Options<ListLogsData>) => createQueryKey('listLogs', options);

/**
 * Warnings and errors of the api, the worker and modules, newest first
 */
export const listLogsOptions = (options?: Options<ListLogsData>) => queryOptions<ListLogsResponse, ListLogsError, ListLogsResponse, ReturnType<typeof listLogsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listLogs({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listLogsQueryKey(options)
});

export const listLogsInfiniteQueryKey = (options?: Options<ListLogsData>): QueryKey<Options<ListLogsData>> => createQueryKey('listLogs', options, true);

/**
 * Warnings and errors of the api, the worker and modules, newest first
 */
export const listLogsInfiniteOptions = (options?: Options<ListLogsData>) => {
    const opts = infiniteQueryOptions<ListLogsResponse, ListLogsError, InfiniteData<ListLogsResponse>, QueryKey<Options<ListLogsData>>, string | Pick<QueryKey<Options<ListLogsData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<ListLogsData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    cursor: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await listLogs({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: listLogsInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

export const listRunsQueryKey = (options?: Options<ListRunsData>) => createQueryKey('listRuns', options);

/**
 * Runs of the agent with their steps, tools, status and error
 */
export const listRunsOptions = (options?: Options<ListRunsData>) => queryOptions<ListRunsResponse, ListRunsError, ListRunsResponse, ReturnType<typeof listRunsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listRuns({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listRunsQueryKey(options)
});

export const listRunsInfiniteQueryKey = (options?: Options<ListRunsData>): QueryKey<Options<ListRunsData>> => createQueryKey('listRuns', options, true);

/**
 * Runs of the agent with their steps, tools, status and error
 */
export const listRunsInfiniteOptions = (options?: Options<ListRunsData>) => {
    const opts = infiniteQueryOptions<ListRunsResponse, ListRunsError, InfiniteData<ListRunsResponse>, QueryKey<Options<ListRunsData>>, string | Pick<QueryKey<Options<ListRunsData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<ListRunsData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    cursor: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await listRuns({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: listRunsInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

export const listApiTokenSectionsQueryKey = (options?: Options<ListApiTokenSectionsData>) => createQueryKey('listApiTokenSections', options);

/**
 * The sections a token can be granted, their levels and what each needs
 */
export const listApiTokenSectionsOptions = (options?: Options<ListApiTokenSectionsData>) => queryOptions<ListApiTokenSectionsResponse, ListApiTokenSectionsError, ListApiTokenSectionsResponse, ReturnType<typeof listApiTokenSectionsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listApiTokenSections({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listApiTokenSectionsQueryKey(options)
});

export const listApiTokensQueryKey = (options?: Options<ListApiTokensData>) => createQueryKey('listApiTokens', options);

/**
 * Active API tokens
 */
export const listApiTokensOptions = (options?: Options<ListApiTokensData>) => queryOptions<ListApiTokensResponse, ListApiTokensError, ListApiTokensResponse, ReturnType<typeof listApiTokensQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listApiTokens({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listApiTokensQueryKey(options)
});

/**
 * Create a token; the secret is in this answer only
 */
export const createApiTokenMutation = (options?: Partial<Options<CreateApiTokenData>>): UseMutationOptions<CreateApiTokenResponse, CreateApiTokenError, Options<CreateApiTokenData>> => {
    const mutationOptions: UseMutationOptions<CreateApiTokenResponse, CreateApiTokenError, Options<CreateApiTokenData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createApiToken({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Revoke a token; it stops working at once
 */
export const revokeApiTokenMutation = (options?: Partial<Options<RevokeApiTokenData>>): UseMutationOptions<RevokeApiTokenResponse, RevokeApiTokenError, Options<RevokeApiTokenData>> => {
    const mutationOptions: UseMutationOptions<RevokeApiTokenResponse, RevokeApiTokenError, Options<RevokeApiTokenData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await revokeApiToken({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listArtifactsQueryKey = (options?: Options<ListArtifactsData>) => createQueryKey('listArtifacts', options);

/**
 * The library, or the trash, with filters and search
 */
export const listArtifactsOptions = (options?: Options<ListArtifactsData>) => queryOptions<ListArtifactsResponse, ListArtifactsError, ListArtifactsResponse, ReturnType<typeof listArtifactsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listArtifacts({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listArtifactsQueryKey(options)
});

export const listArtifactsInfiniteQueryKey = (options?: Options<ListArtifactsData>): QueryKey<Options<ListArtifactsData>> => createQueryKey('listArtifacts', options, true);

/**
 * The library, or the trash, with filters and search
 */
export const listArtifactsInfiniteOptions = (options?: Options<ListArtifactsData>) => {
    const opts = infiniteQueryOptions<ListArtifactsResponse, ListArtifactsError, InfiniteData<ListArtifactsResponse>, QueryKey<Options<ListArtifactsData>>, number | Pick<QueryKey<Options<ListArtifactsData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<ListArtifactsData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    offset: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await listArtifacts({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: listArtifactsInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

/**
 * Add a document or a file to the library
 */
export const createArtifactMutation = (options?: Partial<Options<CreateArtifactData>>): UseMutationOptions<CreateArtifactResponse, CreateArtifactError, Options<CreateArtifactData>> => {
    const mutationOptions: UseMutationOptions<CreateArtifactResponse, CreateArtifactError, Options<CreateArtifactData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createArtifact({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getArtifactUsageQueryKey = (options?: Options<GetArtifactUsageData>) => createQueryKey('getArtifactUsage', options);

/**
 * How much of the storage quota the artifacts use
 */
export const getArtifactUsageOptions = (options?: Options<GetArtifactUsageData>) => queryOptions<GetArtifactUsageResponse, GetArtifactUsageError, GetArtifactUsageResponse, ReturnType<typeof getArtifactUsageQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getArtifactUsage({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getArtifactUsageQueryKey(options)
});

export const listArtifactOriginsQueryKey = (options?: Options<ListArtifactOriginsData>) => createQueryKey('listArtifactOrigins', options);

/**
 * The modules and chats the artifacts come from, for the filters
 */
export const listArtifactOriginsOptions = (options?: Options<ListArtifactOriginsData>) => queryOptions<ListArtifactOriginsResponse, ListArtifactOriginsError, ListArtifactOriginsResponse, ReturnType<typeof listArtifactOriginsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listArtifactOrigins({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listArtifactOriginsQueryKey(options)
});

export const downloadArtifactArchiveQueryKey = (options: Options<DownloadArtifactArchiveData>) => createQueryKey('downloadArtifactArchive', options);

/**
 * The latest versions of several artifacts as one zip
 */
export const downloadArtifactArchiveOptions = (options: Options<DownloadArtifactArchiveData>) => queryOptions<DownloadArtifactArchiveResponse, DownloadArtifactArchiveError, DownloadArtifactArchiveResponse, ReturnType<typeof downloadArtifactArchiveQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await downloadArtifactArchive({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: downloadArtifactArchiveQueryKey(options)
});

/**
 * Trash, restore, delete for good, pin or tag many artifacts
 */
export const bulkArtifactsMutation = (options?: Partial<Options<BulkArtifactsData>>): UseMutationOptions<BulkArtifactsResponse, BulkArtifactsError, Options<BulkArtifactsData>> => {
    const mutationOptions: UseMutationOptions<BulkArtifactsResponse, BulkArtifactsError, Options<BulkArtifactsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await bulkArtifacts({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete everything in the trash for good
 */
export const emptyArtifactTrashMutation = (options?: Partial<Options<EmptyArtifactTrashData>>): UseMutationOptions<EmptyArtifactTrashResponse, EmptyArtifactTrashError, Options<EmptyArtifactTrashData>> => {
    const mutationOptions: UseMutationOptions<EmptyArtifactTrashResponse, EmptyArtifactTrashError, Options<EmptyArtifactTrashData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await emptyArtifactTrash({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getArtifactQueryKey = (options: Options<GetArtifactData>) => createQueryKey('getArtifact', options);

/**
 * One artifact with the text of a version (the latest by default)
 */
export const getArtifactOptions = (options: Options<GetArtifactData>) => queryOptions<GetArtifactResponse, GetArtifactError, GetArtifactResponse, ReturnType<typeof getArtifactQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getArtifact({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getArtifactQueryKey(options)
});

/**
 * Rename, tag, pin or unpin an artifact
 */
export const updateArtifactMutation = (options?: Partial<Options<UpdateArtifactData>>): UseMutationOptions<UpdateArtifactResponse, UpdateArtifactError, Options<UpdateArtifactData>> => {
    const mutationOptions: UseMutationOptions<UpdateArtifactResponse, UpdateArtifactError, Options<UpdateArtifactData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateArtifact({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listArtifactVersionsQueryKey = (options: Options<ListArtifactVersionsData>) => createQueryKey('listArtifactVersions', options);

/**
 * The history of an artifact, newest first
 */
export const listArtifactVersionsOptions = (options: Options<ListArtifactVersionsData>) => queryOptions<ListArtifactVersionsResponse, ListArtifactVersionsError, ListArtifactVersionsResponse, ReturnType<typeof listArtifactVersionsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listArtifactVersions({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listArtifactVersionsQueryKey(options)
});

/**
 * Save a new version of an artifact
 */
export const addArtifactVersionMutation = (options?: Partial<Options<AddArtifactVersionData>>): UseMutationOptions<AddArtifactVersionResponse, AddArtifactVersionError, Options<AddArtifactVersionData>> => {
    const mutationOptions: UseMutationOptions<AddArtifactVersionResponse, AddArtifactVersionError, Options<AddArtifactVersionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await addArtifactVersion({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Go back to an earlier version; it becomes the newest one
 */
export const restoreArtifactVersionMutation = (options?: Partial<Options<RestoreArtifactVersionData>>): UseMutationOptions<RestoreArtifactVersionResponse, RestoreArtifactVersionError, Options<RestoreArtifactVersionData>> => {
    const mutationOptions: UseMutationOptions<RestoreArtifactVersionResponse, RestoreArtifactVersionError, Options<RestoreArtifactVersionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await restoreArtifactVersion({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const downloadArtifactQueryKey = (options: Options<DownloadArtifactData>) => createQueryKey('downloadArtifact', options);

/**
 * The file of a version in its original format
 */
export const downloadArtifactOptions = (options: Options<DownloadArtifactData>) => queryOptions<DownloadArtifactResponse, DownloadArtifactError, DownloadArtifactResponse, ReturnType<typeof downloadArtifactQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await downloadArtifact({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: downloadArtifactQueryKey(options)
});

export const exportArtifactQueryKey = (options: Options<ExportArtifactData>) => createQueryKey('exportArtifact', options);

/**
 * A Markdown document as a Word or PDF file
 */
export const exportArtifactOptions = (options: Options<ExportArtifactData>) => queryOptions<ExportArtifactResponse, ExportArtifactError, ExportArtifactResponse, ReturnType<typeof exportArtifactQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await exportArtifact({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: exportArtifactQueryKey(options)
});

/**
 * Queue an export of everything of the owner: chats and memory in Markdown, artifacts, module data in JSON
 */
export const requestDataExportMutation = (options?: Partial<Options<RequestDataExportData>>): UseMutationOptions<RequestDataExportResponse, RequestDataExportError, Options<RequestDataExportData>> => {
    const mutationOptions: UseMutationOptions<RequestDataExportResponse, RequestDataExportError, Options<RequestDataExportData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await requestDataExport({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listDataExportsQueryKey = (options?: Options<ListDataExportsData>) => createQueryKey('listDataExports', options);

/**
 * The latest exports and whether each can still be downloaded
 */
export const listDataExportsOptions = (options?: Options<ListDataExportsData>) => queryOptions<ListDataExportsResponse, ListDataExportsError, ListDataExportsResponse, ReturnType<typeof listDataExportsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listDataExports({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listDataExportsQueryKey(options)
});

/**
 * The zip of a ready export, for 24 hours after it was built (needs a fresh code)
 */
export const downloadDataExportMutation = (options?: Partial<Options<DownloadDataExportData>>): UseMutationOptions<DownloadDataExportResponse, DownloadDataExportError, Options<DownloadDataExportData>> => {
    const mutationOptions: UseMutationOptions<DownloadDataExportResponse, DownloadDataExportError, Options<DownloadDataExportData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await downloadDataExport({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete all data (module secrets included), one module's data or everything before a date; the account and provider settings stay
 */
export const deleteDataMutation = (options?: Partial<Options<DeleteDataData>>): UseMutationOptions<DeleteDataResponse, DeleteDataError, Options<DeleteDataData>> => {
    const mutationOptions: UseMutationOptions<DeleteDataResponse, DeleteDataError, Options<DeleteDataData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteData({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Download instance and account settings encrypted with the instance key
 */
export const exportSettingsArchiveMutation = (options?: Partial<Options<ExportSettingsArchiveData>>): UseMutationOptions<ExportSettingsArchiveResponse, ExportSettingsArchiveError, Options<ExportSettingsArchiveData>> => {
    const mutationOptions: UseMutationOptions<ExportSettingsArchiveResponse, ExportSettingsArchiveError, Options<ExportSettingsArchiveData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await exportSettingsArchive({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Merge an encrypted settings archive and reseal its secrets under this instance key
 */
export const importSettingsArchiveMutation = (options?: Partial<Options<ImportSettingsArchiveData>>): UseMutationOptions<ImportSettingsArchiveResponse, ImportSettingsArchiveError, Options<ImportSettingsArchiveData>> => {
    const mutationOptions: UseMutationOptions<ImportSettingsArchiveResponse, ImportSettingsArchiveError, Options<ImportSettingsArchiveData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await importSettingsArchive({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listMemoryFilesQueryKey = (options?: Options<ListMemoryFilesData>) => createQueryKey('listMemoryFiles', options);

/**
 * The memory files with their first line
 */
export const listMemoryFilesOptions = (options?: Options<ListMemoryFilesData>) => queryOptions<ListMemoryFilesResponse, ListMemoryFilesError, ListMemoryFilesResponse, ReturnType<typeof listMemoryFilesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listMemoryFiles({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listMemoryFilesQueryKey(options)
});

/**
 * Remove a file; its versions are kept
 */
export const deleteMemoryFileMutation = (options?: Partial<Options<DeleteMemoryFileData>>): UseMutationOptions<DeleteMemoryFileResponse, DeleteMemoryFileError, Options<DeleteMemoryFileData>> => {
    const mutationOptions: UseMutationOptions<DeleteMemoryFileResponse, DeleteMemoryFileError, Options<DeleteMemoryFileData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteMemoryFile({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getMemoryFileQueryKey = (options: Options<GetMemoryFileData>) => createQueryKey('getMemoryFile', options);

/**
 * One memory file with its versions
 */
export const getMemoryFileOptions = (options: Options<GetMemoryFileData>) => queryOptions<GetMemoryFileResponse, GetMemoryFileError, GetMemoryFileResponse, ReturnType<typeof getMemoryFileQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getMemoryFile({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getMemoryFileQueryKey(options)
});

/**
 * Create a file or replace its text; the old text stays as a version
 */
export const writeMemoryFileMutation = (options?: Partial<Options<WriteMemoryFileData>>): UseMutationOptions<WriteMemoryFileResponse, WriteMemoryFileError, Options<WriteMemoryFileData>> => {
    const mutationOptions: UseMutationOptions<WriteMemoryFileResponse, WriteMemoryFileError, Options<WriteMemoryFileData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await writeMemoryFile({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getMemoryChangeQueryKey = (options: Options<GetMemoryChangeData>) => createQueryKey('getMemoryChange', options);

/**
 * What one call of a memory tool changed or proposes, as two texts to compare
 */
export const getMemoryChangeOptions = (options: Options<GetMemoryChangeData>) => queryOptions<GetMemoryChangeResponse, GetMemoryChangeError, GetMemoryChangeResponse, ReturnType<typeof getMemoryChangeQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getMemoryChange({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getMemoryChangeQueryKey(options)
});

/**
 * Put an earlier text of a file back, as a new version
 */
export const restoreMemoryVersionMutation = (options?: Partial<Options<RestoreMemoryVersionData>>): UseMutationOptions<RestoreMemoryVersionResponse, RestoreMemoryVersionError, Options<RestoreMemoryVersionData>> => {
    const mutationOptions: UseMutationOptions<RestoreMemoryVersionResponse, RestoreMemoryVersionError, Options<RestoreMemoryVersionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await restoreMemoryVersion({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getOnboardingQueryKey = (options?: Options<GetOnboardingData>) => createQueryKey('getOnboarding', options);

/**
 * Where the first-run wizard stands
 */
export const getOnboardingOptions = (options?: Options<GetOnboardingData>) => queryOptions<GetOnboardingResponse, GetOnboardingError, GetOnboardingResponse, ReturnType<typeof getOnboardingQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getOnboarding({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getOnboardingQueryKey(options)
});

/**
 * Remember the step the wizard is on
 */
export const setOnboardingStepMutation = (options?: Partial<Options<SetOnboardingStepData>>): UseMutationOptions<SetOnboardingStepResponse, SetOnboardingStepError, Options<SetOnboardingStepData>> => {
    const mutationOptions: UseMutationOptions<SetOnboardingStepResponse, SetOnboardingStepError, Options<SetOnboardingStepData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setOnboardingStep({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Finish the wizard
 */
export const completeOnboardingMutation = (options?: Partial<Options<CompleteOnboardingData>>): UseMutationOptions<CompleteOnboardingResponse, CompleteOnboardingError, Options<CompleteOnboardingData>> => {
    const mutationOptions: UseMutationOptions<CompleteOnboardingResponse, CompleteOnboardingError, Options<CompleteOnboardingData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await completeOnboarding({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Run the wizard again
 */
export const restartOnboardingMutation = (options?: Partial<Options<RestartOnboardingData>>): UseMutationOptions<RestartOnboardingResponse, RestartOnboardingError, Options<RestartOnboardingData>> => {
    const mutationOptions: UseMutationOptions<RestartOnboardingResponse, RestartOnboardingError, Options<RestartOnboardingData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await restartOnboarding({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getProfileQueryKey = (options?: Options<GetProfileData>) => createQueryKey('getProfile', options);

/**
 * Language and time zone of the owner
 */
export const getProfileOptions = (options?: Options<GetProfileData>) => queryOptions<GetProfileResponse, GetProfileError, GetProfileResponse, ReturnType<typeof getProfileQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getProfile({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getProfileQueryKey(options)
});

/**
 * Change the language and the time zone
 */
export const setProfileMutation = (options?: Partial<Options<SetProfileData>>): UseMutationOptions<SetProfileResponse, SetProfileError, Options<SetProfileData>> => {
    const mutationOptions: UseMutationOptions<SetProfileResponse, SetProfileError, Options<SetProfileData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setProfile({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getPrivacyQueryKey = (options?: Options<GetPrivacyData>) => createQueryKey('getPrivacy', options);

/**
 * The statistics choice and when a report last went out
 */
export const getPrivacyOptions = (options?: Options<GetPrivacyData>) => queryOptions<GetPrivacyResponse, GetPrivacyError, GetPrivacyResponse, ReturnType<typeof getPrivacyQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getPrivacy({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getPrivacyQueryKey(options)
});

/**
 * Send anonymous statistics or send nothing
 */
export const setPrivacyMutation = (options?: Partial<Options<SetPrivacyData>>): UseMutationOptions<SetPrivacyResponse, SetPrivacyError, Options<SetPrivacyData>> => {
    const mutationOptions: UseMutationOptions<SetPrivacyResponse, SetPrivacyError, Options<SetPrivacyData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setPrivacy({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Tell which theme the browser shows; ignored unless statistics are on
 */
export const setPrivacyThemeMutation = (options?: Partial<Options<SetPrivacyThemeData>>): UseMutationOptions<SetPrivacyThemeResponse, SetPrivacyThemeError, Options<SetPrivacyThemeData>> => {
    const mutationOptions: UseMutationOptions<SetPrivacyThemeResponse, SetPrivacyThemeError, Options<SetPrivacyThemeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setPrivacyTheme({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getTelegramSettingsQueryKey = (options?: Options<GetTelegramSettingsData>) => createQueryKey('getTelegramSettings', options);

/**
 * How the bot answers this person: HTML widgets and the usage line
 */
export const getTelegramSettingsOptions = (options?: Options<GetTelegramSettingsData>) => queryOptions<GetTelegramSettingsResponse, GetTelegramSettingsError, GetTelegramSettingsResponse, ReturnType<typeof getTelegramSettingsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getTelegramSettings({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getTelegramSettingsQueryKey(options)
});

/**
 * Change how the bot answers; what is not named stays as it is
 */
export const setTelegramSettingsMutation = (options?: Partial<Options<SetTelegramSettingsData>>): UseMutationOptions<SetTelegramSettingsResponse, SetTelegramSettingsError, Options<SetTelegramSettingsData>> => {
    const mutationOptions: UseMutationOptions<SetTelegramSettingsResponse, SetTelegramSettingsError, Options<SetTelegramSettingsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setTelegramSettings({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const previewReportQueryKey = (options?: Options<PreviewReportData>) => createQueryKey('previewReport', options);

/**
 * The exact report the next send would carry
 */
export const previewReportOptions = (options?: Options<PreviewReportData>) => queryOptions<PreviewReportResponse, PreviewReportError, PreviewReportResponse, ReturnType<typeof previewReportQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await previewReport({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: previewReportQueryKey(options)
});

export const getWelcomeQueryKey = (options?: Options<GetWelcomeData>) => createQueryKey('getWelcome', options);

/**
 * Where the personal first run stands
 */
export const getWelcomeOptions = (options?: Options<GetWelcomeData>) => queryOptions<GetWelcomeResponse, GetWelcomeError, GetWelcomeResponse, ReturnType<typeof getWelcomeQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getWelcome({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getWelcomeQueryKey(options)
});

/**
 * Remember the step the first run is on
 */
export const setWelcomeStepMutation = (options?: Partial<Options<SetWelcomeStepData>>): UseMutationOptions<SetWelcomeStepResponse, SetWelcomeStepError, Options<SetWelcomeStepData>> => {
    const mutationOptions: UseMutationOptions<SetWelcomeStepResponse, SetWelcomeStepError, Options<SetWelcomeStepData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setWelcomeStep({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Finish the personal first run
 */
export const completeWelcomeMutation = (options?: Partial<Options<CompleteWelcomeData>>): UseMutationOptions<CompleteWelcomeResponse, CompleteWelcomeError, Options<CompleteWelcomeData>> => {
    const mutationOptions: UseMutationOptions<CompleteWelcomeResponse, CompleteWelcomeError, Options<CompleteWelcomeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await completeWelcome({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getTourQueryKey = (options?: Options<GetTourData>) => createQueryKey('getTour', options);

/**
 * Which steps of the tour the owner has passed
 */
export const getTourOptions = (options?: Options<GetTourData>) => queryOptions<GetTourResponse, GetTourError, GetTourResponse, ReturnType<typeof getTourQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getTour({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getTourQueryKey(options)
});

/**
 * Remember that a step was shown or skipped
 */
export const passTourStepMutation = (options?: Partial<Options<PassTourStepData>>): UseMutationOptions<PassTourStepResponse, PassTourStepError, Options<PassTourStepData>> => {
    const mutationOptions: UseMutationOptions<PassTourStepResponse, PassTourStepError, Options<PassTourStepData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await passTourStep({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Close the tour for good, at its end or by skipping it
 */
export const finishTourMutation = (options?: Partial<Options<FinishTourData>>): UseMutationOptions<FinishTourResponse, FinishTourError, Options<FinishTourData>> => {
    const mutationOptions: UseMutationOptions<FinishTourResponse, FinishTourError, Options<FinishTourData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await finishTour({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Take the tour again from the start
 */
export const restartTourMutation = (options?: Partial<Options<RestartTourData>>): UseMutationOptions<RestartTourResponse, RestartTourError, Options<RestartTourData>> => {
    const mutationOptions: UseMutationOptions<RestartTourResponse, RestartTourError, Options<RestartTourData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await restartTour({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listJobsQueryKey = (options?: Options<ListJobsData>) => createQueryKey('listJobs', options);

/**
 * Scheduled agent jobs with their next run and last result
 */
export const listJobsOptions = (options?: Options<ListJobsData>) => queryOptions<ListJobsResponse, ListJobsError, ListJobsResponse, ReturnType<typeof listJobsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listJobs({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listJobsQueryKey(options)
});

/**
 * Create a scheduled agent job
 */
export const createJobMutation = (options?: Partial<Options<CreateJobData>>): UseMutationOptions<CreateJobResponse, CreateJobError, Options<CreateJobData>> => {
    const mutationOptions: UseMutationOptions<CreateJobResponse, CreateJobError, Options<CreateJobData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createJob({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete a job with its journal; what it delivered stays in the chat
 */
export const deleteJobMutation = (options?: Partial<Options<DeleteJobData>>): UseMutationOptions<DeleteJobResponse, DeleteJobError, Options<DeleteJobData>> => {
    const mutationOptions: UseMutationOptions<DeleteJobResponse, DeleteJobError, Options<DeleteJobData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteJob({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getJobQueryKey = (options: Options<GetJobData>) => createQueryKey('getJob', options);

/**
 * One scheduled agent job
 */
export const getJobOptions = (options: Options<GetJobData>) => queryOptions<GetJobResponse, GetJobError, GetJobResponse, ReturnType<typeof getJobQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getJob({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getJobQueryKey(options)
});

/**
 * Change a job, pause it or switch it on again
 */
export const updateJobMutation = (options?: Partial<Options<UpdateJobData>>): UseMutationOptions<UpdateJobResponse, UpdateJobError, Options<UpdateJobData>> => {
    const mutationOptions: UseMutationOptions<UpdateJobResponse, UpdateJobError, Options<UpdateJobData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateJob({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Queue a run now; the result arrives as a notification and a chat message
 */
export const runJobNowMutation = (options?: Partial<Options<RunJobNowData>>): UseMutationOptions<RunJobNowResponse, RunJobNowError, Options<RunJobNowData>> => {
    const mutationOptions: UseMutationOptions<RunJobNowResponse, RunJobNowError, Options<RunJobNowData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await runJobNow({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listJobRunsQueryKey = (options: Options<ListJobRunsData>) => createQueryKey('listJobRuns', options);

/**
 * The journal of a job: runs with status, cost and result, newest first
 */
export const listJobRunsOptions = (options: Options<ListJobRunsData>) => queryOptions<ListJobRunsResponse, ListJobRunsError, ListJobRunsResponse, ReturnType<typeof listJobRunsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listJobRuns({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listJobRunsQueryKey(options)
});

export const getJobRunQueryKey = (options: Options<GetJobRunData>) => createQueryKey('getJobRun', options);

/**
 * One run with the tools the agent called
 */
export const getJobRunOptions = (options: Options<GetJobRunData>) => queryOptions<GetJobRunResponse, GetJobRunError, GetJobRunResponse, ReturnType<typeof getJobRunQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getJobRun({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getJobRunQueryKey(options)
});

/**
 * "Not this" or "more like this": added to what the next run is told
 */
export const addJobFeedbackMutation = (options?: Partial<Options<AddJobFeedbackData>>): UseMutationOptions<AddJobFeedbackResponse, AddJobFeedbackError, Options<AddJobFeedbackData>> => {
    const mutationOptions: UseMutationOptions<AddJobFeedbackResponse, AddJobFeedbackError, Options<AddJobFeedbackData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await addJobFeedback({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listBackgroundTasksQueryKey = (options?: Options<ListBackgroundTasksData>) => createQueryKey('listBackgroundTasks', options);

/**
 * Background tasks that are going on or ended in the last day, or the ended ones alone
 */
export const listBackgroundTasksOptions = (options?: Options<ListBackgroundTasksData>) => queryOptions<ListBackgroundTasksResponse, ListBackgroundTasksError, ListBackgroundTasksResponse, ReturnType<typeof listBackgroundTasksQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listBackgroundTasks({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listBackgroundTasksQueryKey(options)
});

/**
 * Start a background task reporting into a conversation; the worker runs it
 */
export const createBackgroundTaskMutation = (options?: Partial<Options<CreateBackgroundTaskData>>): UseMutationOptions<CreateBackgroundTaskResponse, CreateBackgroundTaskError, Options<CreateBackgroundTaskData>> => {
    const mutationOptions: UseMutationOptions<CreateBackgroundTaskResponse, CreateBackgroundTaskError, Options<CreateBackgroundTaskData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createBackgroundTask({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getBackgroundTaskQueryKey = (options: Options<GetBackgroundTaskData>) => createQueryKey('getBackgroundTask', options);

/**
 * One background task with its plan, notes and writes
 */
export const getBackgroundTaskOptions = (options: Options<GetBackgroundTaskData>) => queryOptions<GetBackgroundTaskResponse, GetBackgroundTaskError, GetBackgroundTaskResponse, ReturnType<typeof getBackgroundTaskQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getBackgroundTask({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getBackgroundTaskQueryKey(options)
});

/**
 * Pause a task; a run that is going is cut short
 */
export const pauseBackgroundTaskMutation = (options?: Partial<Options<PauseBackgroundTaskData>>): UseMutationOptions<PauseBackgroundTaskResponse, PauseBackgroundTaskError, Options<PauseBackgroundTaskData>> => {
    const mutationOptions: UseMutationOptions<PauseBackgroundTaskResponse, PauseBackgroundTaskError, Options<PauseBackgroundTaskData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await pauseBackgroundTask({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Let a paused task go on; the time spent on pause is given back
 */
export const resumeBackgroundTaskMutation = (options?: Partial<Options<ResumeBackgroundTaskData>>): UseMutationOptions<ResumeBackgroundTaskResponse, ResumeBackgroundTaskError, Options<ResumeBackgroundTaskData>> => {
    const mutationOptions: UseMutationOptions<ResumeBackgroundTaskResponse, ResumeBackgroundTaskError, Options<ResumeBackgroundTaskData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await resumeBackgroundTask({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * End a task for good; cards of writes it proposed stay for the owner
 */
export const stopBackgroundTaskMutation = (options?: Partial<Options<StopBackgroundTaskData>>): UseMutationOptions<StopBackgroundTaskResponse, StopBackgroundTaskError, Options<StopBackgroundTaskData>> => {
    const mutationOptions: UseMutationOptions<StopBackgroundTaskResponse, StopBackgroundTaskError, Options<StopBackgroundTaskData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await stopBackgroundTask({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Set how much the task writes without a card
 */
export const setBackgroundTaskLevelMutation = (options?: Partial<Options<SetBackgroundTaskLevelData>>): UseMutationOptions<SetBackgroundTaskLevelResponse, SetBackgroundTaskLevelError, Options<SetBackgroundTaskLevelData>> => {
    const mutationOptions: UseMutationOptions<SetBackgroundTaskLevelResponse, SetBackgroundTaskLevelError, Options<SetBackgroundTaskLevelData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setBackgroundTaskLevel({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listJobTemplatesQueryKey = (options?: Options<ListJobTemplatesData>) => createQueryKey('listJobTemplates', options);

/**
 * The ready jobs the hub offers, in the owner's language
 */
export const listJobTemplatesOptions = (options?: Options<ListJobTemplatesData>) => queryOptions<ListJobTemplatesResponse, ListJobTemplatesError, ListJobTemplatesResponse, ReturnType<typeof listJobTemplatesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listJobTemplates({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listJobTemplatesQueryKey(options)
});

export const listCalendarsQueryKey = (options?: Options<ListCalendarsData>) => createQueryKey('listCalendars', options);

/**
 * The owner's calendars; the first call creates the default one
 */
export const listCalendarsOptions = (options?: Options<ListCalendarsData>) => queryOptions<ListCalendarsResponse, ListCalendarsError, ListCalendarsResponse, ReturnType<typeof listCalendarsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listCalendars({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listCalendarsQueryKey(options)
});

/**
 * Create a calendar
 */
export const createCalendarMutation = (options?: Partial<Options<CreateCalendarData>>): UseMutationOptions<CreateCalendarResponse, CreateCalendarError, Options<CreateCalendarData>> => {
    const mutationOptions: UseMutationOptions<CreateCalendarResponse, CreateCalendarError, Options<CreateCalendarData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createCalendar({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete a calendar with its events; the last calendar stays
 */
export const deleteCalendarMutation = (options?: Partial<Options<DeleteCalendarData>>): UseMutationOptions<DeleteCalendarResponse, DeleteCalendarError, Options<DeleteCalendarData>> => {
    const mutationOptions: UseMutationOptions<DeleteCalendarResponse, DeleteCalendarError, Options<DeleteCalendarData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteCalendar({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Rename a calendar, change its colour or make it the default
 */
export const updateCalendarMutation = (options?: Partial<Options<UpdateCalendarData>>): UseMutationOptions<UpdateCalendarResponse, UpdateCalendarError, Options<UpdateCalendarData>> => {
    const mutationOptions: UseMutationOptions<UpdateCalendarResponse, UpdateCalendarError, Options<UpdateCalendarData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateCalendar({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listCalendarEventsQueryKey = (options: Options<ListCalendarEventsData>) => createQueryKey('listCalendarEvents', options);

/**
 * What is on the calendar in a period, repeats unrolled into occurrences
 */
export const listCalendarEventsOptions = (options: Options<ListCalendarEventsData>) => queryOptions<ListCalendarEventsResponse, ListCalendarEventsError, ListCalendarEventsResponse, ReturnType<typeof listCalendarEventsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listCalendarEvents({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listCalendarEventsQueryKey(options)
});

/**
 * Create an event, single or repeating, with reminders
 */
export const createCalendarEventMutation = (options?: Partial<Options<CreateCalendarEventData>>): UseMutationOptions<CreateCalendarEventResponse, CreateCalendarEventError, Options<CreateCalendarEventData>> => {
    const mutationOptions: UseMutationOptions<CreateCalendarEventResponse, CreateCalendarEventError, Options<CreateCalendarEventData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createCalendarEvent({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete an event, or with scope `this` one occurrence of a repeating event
 */
export const deleteCalendarEventMutation = (options?: Partial<Options<DeleteCalendarEventData>>): UseMutationOptions<DeleteCalendarEventResponse, DeleteCalendarEventError, Options<DeleteCalendarEventData>> => {
    const mutationOptions: UseMutationOptions<DeleteCalendarEventResponse, DeleteCalendarEventError, Options<DeleteCalendarEventData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteCalendarEvent({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getCalendarEventQueryKey = (options: Options<GetCalendarEventData>) => createQueryKey('getCalendarEvent', options);

/**
 * One event as stored, with the occurrences of its series that were changed
 */
export const getCalendarEventOptions = (options: Options<GetCalendarEventData>) => queryOptions<GetCalendarEventResponse, GetCalendarEventError, GetCalendarEventResponse, ReturnType<typeof getCalendarEventQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getCalendarEvent({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getCalendarEventQueryKey(options)
});

/**
 * Change an event, or with scope `this` one occurrence of a repeating event
 */
export const updateCalendarEventMutation = (options?: Partial<Options<UpdateCalendarEventData>>): UseMutationOptions<UpdateCalendarEventResponse, UpdateCalendarEventError, Options<UpdateCalendarEventData>> => {
    const mutationOptions: UseMutationOptions<UpdateCalendarEventResponse, UpdateCalendarEventError, Options<UpdateCalendarEventData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateCalendarEvent({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getCalendarSettingsQueryKey = (options?: Options<GetCalendarSettingsData>) => createQueryKey('getCalendarSettings', options);

/**
 * How the owner wants the calendar to look; defaults until they change something
 */
export const getCalendarSettingsOptions = (options?: Options<GetCalendarSettingsData>) => queryOptions<GetCalendarSettingsResponse, GetCalendarSettingsError, GetCalendarSettingsResponse, ReturnType<typeof getCalendarSettingsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getCalendarSettings({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getCalendarSettingsQueryKey(options)
});

/**
 * Save the view settings of the calendar
 */
export const updateCalendarSettingsMutation = (options?: Partial<Options<UpdateCalendarSettingsData>>): UseMutationOptions<UpdateCalendarSettingsResponse, UpdateCalendarSettingsError, Options<UpdateCalendarSettingsData>> => {
    const mutationOptions: UseMutationOptions<UpdateCalendarSettingsResponse, UpdateCalendarSettingsError, Options<UpdateCalendarSettingsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateCalendarSettings({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listCalendarLayersQueryKey = (options?: Options<ListCalendarLayersData>) => createQueryKey('listCalendarLayers', options);

/**
 * The layers of the active modules
 */
export const listCalendarLayersOptions = (options?: Options<ListCalendarLayersData>) => queryOptions<ListCalendarLayersResponse, ListCalendarLayersError, ListCalendarLayersResponse, ReturnType<typeof listCalendarLayersQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listCalendarLayers({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listCalendarLayersQueryKey(options)
});

export const listCalendarLayerItemsQueryKey = (options: Options<ListCalendarLayerItemsData>) => createQueryKey('listCalendarLayerItems', options);

/**
 * What the layers put on the calendar in a period
 */
export const listCalendarLayerItemsOptions = (options: Options<ListCalendarLayerItemsData>) => queryOptions<ListCalendarLayerItemsResponse, ListCalendarLayerItemsError, ListCalendarLayerItemsResponse, ReturnType<typeof listCalendarLayerItemsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listCalendarLayerItems({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listCalendarLayerItemsQueryKey(options)
});

/**
 * Move or stretch an item of a layer; the module that owns it applies the change
 */
export const changeCalendarLayerItemMutation = (options?: Partial<Options<ChangeCalendarLayerItemData>>): UseMutationOptions<ChangeCalendarLayerItemResponse, ChangeCalendarLayerItemError, Options<ChangeCalendarLayerItemData>> => {
    const mutationOptions: UseMutationOptions<ChangeCalendarLayerItemResponse, ChangeCalendarLayerItemError, Options<ChangeCalendarLayerItemData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await changeCalendarLayerItem({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Tick an item of a layer off, or take the tick back
 */
export const completeCalendarLayerItemMutation = (options?: Partial<Options<CompleteCalendarLayerItemData>>): UseMutationOptions<CompleteCalendarLayerItemResponse, CompleteCalendarLayerItemError, Options<CompleteCalendarLayerItemData>> => {
    const mutationOptions: UseMutationOptions<CompleteCalendarLayerItemResponse, CompleteCalendarLayerItemError, Options<CompleteCalendarLayerItemData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await completeCalendarLayerItem({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listSharedCalendarsQueryKey = (options?: Options<ListSharedCalendarsData>) => createQueryKey('listSharedCalendars', options);

/**
 * The calendars other people shared with the account, each with its owner
 */
export const listSharedCalendarsOptions = (options?: Options<ListSharedCalendarsData>) => queryOptions<ListSharedCalendarsResponse, ListSharedCalendarsError, ListSharedCalendarsResponse, ReturnType<typeof listSharedCalendarsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listSharedCalendars({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listSharedCalendarsQueryKey(options)
});

export const listSharedCalendarEventsQueryKey = (options: Options<ListSharedCalendarEventsData>) => createQueryKey('listSharedCalendarEvents', options);

/**
 * What is on the shared calendars in a period, repeats unrolled into occurrences
 */
export const listSharedCalendarEventsOptions = (options: Options<ListSharedCalendarEventsData>) => queryOptions<ListSharedCalendarEventsResponse, ListSharedCalendarEventsError, ListSharedCalendarEventsResponse, ReturnType<typeof listSharedCalendarEventsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listSharedCalendarEvents({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listSharedCalendarEventsQueryKey(options)
});

/**
 * Delete an event of a shared calendar that may be edited, or with scope `this` one occurrence
 */
export const deleteSharedCalendarEventMutation = (options?: Partial<Options<DeleteSharedCalendarEventData>>): UseMutationOptions<DeleteSharedCalendarEventResponse, DeleteSharedCalendarEventError, Options<DeleteSharedCalendarEventData>> => {
    const mutationOptions: UseMutationOptions<DeleteSharedCalendarEventResponse, DeleteSharedCalendarEventError, Options<DeleteSharedCalendarEventData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteSharedCalendarEvent({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getSharedCalendarEventQueryKey = (options: Options<GetSharedCalendarEventData>) => createQueryKey('getSharedCalendarEvent', options);

/**
 * One event of a shared calendar as stored
 */
export const getSharedCalendarEventOptions = (options: Options<GetSharedCalendarEventData>) => queryOptions<GetSharedCalendarEventResponse, GetSharedCalendarEventError, GetSharedCalendarEventResponse, ReturnType<typeof getSharedCalendarEventQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getSharedCalendarEvent({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getSharedCalendarEventQueryKey(options)
});

/**
 * Change an event of a shared calendar that may be edited, or with scope `this` one occurrence
 */
export const updateSharedCalendarEventMutation = (options?: Partial<Options<UpdateSharedCalendarEventData>>): UseMutationOptions<UpdateSharedCalendarEventResponse, UpdateSharedCalendarEventError, Options<UpdateSharedCalendarEventData>> => {
    const mutationOptions: UseMutationOptions<UpdateSharedCalendarEventResponse, UpdateSharedCalendarEventError, Options<UpdateSharedCalendarEventData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateSharedCalendarEvent({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Create an event in a shared calendar that may be edited; it lands in the calendar of its owner
 */
export const createSharedCalendarEventMutation = (options?: Partial<Options<CreateSharedCalendarEventData>>): UseMutationOptions<CreateSharedCalendarEventResponse, CreateSharedCalendarEventError, Options<CreateSharedCalendarEventData>> => {
    const mutationOptions: UseMutationOptions<CreateSharedCalendarEventResponse, CreateSharedCalendarEventError, Options<CreateSharedCalendarEventData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createSharedCalendarEvent({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listHomeDraftsQueryKey = (options?: Options<ListHomeDraftsData>) => createQueryKey('listHomeDrafts', options);

/**
 * Drafts, plans and questions of the agent that wait for the owner, newest first
 */
export const listHomeDraftsOptions = (options?: Options<ListHomeDraftsData>) => queryOptions<ListHomeDraftsResponse, ListHomeDraftsError, ListHomeDraftsResponse, ReturnType<typeof listHomeDraftsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listHomeDrafts({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listHomeDraftsQueryKey(options)
});

export const getHomeLayoutQueryKey = (options?: Options<GetHomeLayoutData>) => createQueryKey('getHomeLayout', options);

/**
 * The widgets of the main screen on a wide screen and on a phone
 */
export const getHomeLayoutOptions = (options?: Options<GetHomeLayoutData>) => queryOptions<GetHomeLayoutResponse, GetHomeLayoutError, GetHomeLayoutResponse, ReturnType<typeof getHomeLayoutQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getHomeLayout({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getHomeLayoutQueryKey(options)
});

/**
 * Change the main screen: a layout, its reset to the default, or the owner's own widgets
 *
 * A part left out stays as it is, a layout set to null goes back to the default one.
 */
export const updateHomeLayoutMutation = (options?: Partial<Options<UpdateHomeLayoutData>>): UseMutationOptions<UpdateHomeLayoutResponse, UpdateHomeLayoutError, Options<UpdateHomeLayoutData>> => {
    const mutationOptions: UseMutationOptions<UpdateHomeLayoutResponse, UpdateHomeLayoutError, Options<UpdateHomeLayoutData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateHomeLayout({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Keep a view a chat showed on the main screen as the owner's own widget
 */
export const pinHomeWidgetMutation = (options?: Partial<Options<PinHomeWidgetData>>): UseMutationOptions<PinHomeWidgetResponse, PinHomeWidgetError, Options<PinHomeWidgetData>> => {
    const mutationOptions: UseMutationOptions<PinHomeWidgetResponse, PinHomeWidgetError, Options<PinHomeWidgetData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await pinHomeWidget({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Rename a widget of the owner's own, set the parameters of a view or the refresh
 *
 * New parameters of a pinned view are saved only if the view can be drawn with them, without a model.
 */
export const updateHomeWidgetMutation = (options?: Partial<Options<UpdateHomeWidgetData>>): UseMutationOptions<UpdateHomeWidgetResponse, UpdateHomeWidgetError, Options<UpdateHomeWidgetData>> => {
    const mutationOptions: UseMutationOptions<UpdateHomeWidgetResponse, UpdateHomeWidgetError, Options<UpdateHomeWidgetData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateHomeWidget({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const readHomeWidgetQueryKey = (options: Options<ReadHomeWidgetData>) => createQueryKey('readHomeWidget', options);

/**
 * The data of an assembled widget, computed from its read tools, no model takes part
 *
 * A failure of the data is not a failure of the request: it comes as `problem` beside the last drawing that worked.
 */
export const readHomeWidgetOptions = (options: Options<ReadHomeWidgetData>) => queryOptions<ReadHomeWidgetResponse, ReadHomeWidgetError, ReadHomeWidgetResponse, ReturnType<typeof readHomeWidgetQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await readHomeWidget({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: readHomeWidgetQueryKey(options)
});

export const renderHomeWidgetQueryKey = (options: Options<RenderHomeWidgetData>) => createQueryKey('renderHomeWidget', options);

/**
 * Draw one of the owner's own widgets with fresh data, no model takes part
 */
export const renderHomeWidgetOptions = (options: Options<RenderHomeWidgetData>) => queryOptions<RenderHomeWidgetResponse, RenderHomeWidgetError, RenderHomeWidgetResponse, ReturnType<typeof renderHomeWidgetQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await renderHomeWidget({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: renderHomeWidgetQueryKey(options)
});

/**
 * Keep an HTML artifact on the main screen as a widget, without any access to data
 */
export const pinHomePageMutation = (options?: Partial<Options<PinHomePageData>>): UseMutationOptions<PinHomePageResponse, PinHomePageError, Options<PinHomePageData>> => {
    const mutationOptions: UseMutationOptions<PinHomePageResponse, PinHomePageError, Options<PinHomePageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await pinHomePage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getHomePageQueryKey = (options: Options<GetHomePageData>) => createQueryKey('getHomePage', options);

/**
 * An HTML widget: the latest page, the data it asks for and whether it is allowed
 */
export const getHomePageOptions = (options: Options<GetHomePageData>) => queryOptions<GetHomePageResponse, GetHomePageError, GetHomePageResponse, ReturnType<typeof getHomePageQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getHomePage({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getHomePageQueryKey(options)
});

/**
 * Take the access to data away from an HTML widget
 */
export const revokeHomePageMutation = (options?: Partial<Options<RevokeHomePageData>>): UseMutationOptions<RevokeHomePageResponse, RevokeHomePageError, Options<RevokeHomePageData>> => {
    const mutationOptions: UseMutationOptions<RevokeHomePageResponse, RevokeHomePageError, Options<RevokeHomePageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await revokeHomePage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * The owner lets the shown version of a page read the listed data
 */
export const allowHomePageMutation = (options?: Partial<Options<AllowHomePageData>>): UseMutationOptions<AllowHomePageResponse, AllowHomePageError, Options<AllowHomePageData>> => {
    const mutationOptions: UseMutationOptions<AllowHomePageResponse, AllowHomePageError, Options<AllowHomePageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await allowHomePage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const readHomePageDataQueryKey = (options: Options<ReadHomePageDataData>) => createQueryKey('readHomePageData', options);

/**
 * The answers of the declared read tools, for the allowed version of a page only
 *
 * A failure of a tool is not a failure of the request: it comes as `problem` beside the last answers that worked.
 */
export const readHomePageDataOptions = (options: Options<ReadHomePageDataData>) => queryOptions<ReadHomePageDataResponse, ReadHomePageDataError, ReadHomePageDataResponse, ReturnType<typeof readHomePageDataQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await readHomePageData({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: readHomePageDataQueryKey(options)
});

/**
 * Forget everything an HTML page keeps, in the trash or not
 */
export const clearPageStorageMutation = (options?: Partial<Options<ClearPageStorageData>>): UseMutationOptions<ClearPageStorageResponse, ClearPageStorageError, Options<ClearPageStorageData>> => {
    const mutationOptions: UseMutationOptions<ClearPageStorageResponse, ClearPageStorageError, Options<ClearPageStorageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await clearPageStorage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const readPageStorageQueryKey = (options: Options<ReadPageStorageData>) => createQueryKey('readPageStorage', options);

/**
 * Everything an HTML page keeps
 */
export const readPageStorageOptions = (options: Options<ReadPageStorageData>) => queryOptions<ReadPageStorageResponse, ReadPageStorageError, ReadPageStorageResponse, ReturnType<typeof readPageStorageQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await readPageStorage({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: readPageStorageQueryKey(options)
});

/**
 * Forget one value of an HTML page
 */
export const removePageStorageMutation = (options?: Partial<Options<RemovePageStorageData>>): UseMutationOptions<RemovePageStorageResponse, RemovePageStorageError, Options<RemovePageStorageData>> => {
    const mutationOptions: UseMutationOptions<RemovePageStorageResponse, RemovePageStorageError, Options<RemovePageStorageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removePageStorage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Save one value of an HTML page
 */
export const writePageStorageMutation = (options?: Partial<Options<WritePageStorageData>>): UseMutationOptions<WritePageStorageResponse, WritePageStorageError, Options<WritePageStorageData>> => {
    const mutationOptions: UseMutationOptions<WritePageStorageResponse, WritePageStorageError, Options<WritePageStorageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await writePageStorage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listThemesQueryKey = (options?: Options<ListThemesData>) => createQueryKey('listThemes', options);

/**
 * The owner's themes, the built-in one and which of them is on
 */
export const listThemesOptions = (options?: Options<ListThemesData>) => queryOptions<ListThemesResponse, ListThemesError, ListThemesResponse, ReturnType<typeof listThemesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listThemes({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listThemesQueryKey(options)
});

/**
 * Add a theme: a copy of another one or an imported file
 */
export const createThemeMutation = (options?: Partial<Options<CreateThemeData>>): UseMutationOptions<CreateThemeResponse, CreateThemeError, Options<CreateThemeData>> => {
    const mutationOptions: UseMutationOptions<CreateThemeResponse, CreateThemeError, Options<CreateThemeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createTheme({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getActiveThemeStyleQueryKey = (options?: Options<GetActiveThemeStyleData>) => createQueryKey('getActiveThemeStyle', options);

/**
 * The stylesheet of the theme that is on, empty for the built-in one
 */
export const getActiveThemeStyleOptions = (options?: Options<GetActiveThemeStyleData>) => queryOptions<GetActiveThemeStyleResponse, GetActiveThemeStyleError, GetActiveThemeStyleResponse, ReturnType<typeof getActiveThemeStyleQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getActiveThemeStyle({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getActiveThemeStyleQueryKey(options)
});

/**
 * Put a theme on, or go back to the built-in one with null
 */
export const activateThemeMutation = (options?: Partial<Options<ActivateThemeData>>): UseMutationOptions<ActivateThemeResponse, ActivateThemeError, Options<ActivateThemeData>> => {
    const mutationOptions: UseMutationOptions<ActivateThemeResponse, ActivateThemeError, Options<ActivateThemeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await activateTheme({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Remove a theme; if it was on, the built-in one comes back
 */
export const deleteThemeMutation = (options?: Partial<Options<DeleteThemeData>>): UseMutationOptions<DeleteThemeResponse, DeleteThemeError, Options<DeleteThemeData>> => {
    const mutationOptions: UseMutationOptions<DeleteThemeResponse, DeleteThemeError, Options<DeleteThemeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteTheme({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Change the name or the tokens of a theme
 */
export const updateThemeMutation = (options?: Partial<Options<UpdateThemeData>>): UseMutationOptions<UpdateThemeResponse, UpdateThemeError, Options<UpdateThemeData>> => {
    const mutationOptions: UseMutationOptions<UpdateThemeResponse, UpdateThemeError, Options<UpdateThemeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateTheme({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const searchFontsQueryKey = (options?: Options<SearchFontsData>) => createQueryKey('searchFonts', options);

/**
 * Families of Google Fonts that have Cyrillic, by a part of the name
 */
export const searchFontsOptions = (options?: Options<SearchFontsData>) => queryOptions<SearchFontsResponse, SearchFontsError, SearchFontsResponse, ReturnType<typeof searchFontsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await searchFonts({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: searchFontsQueryKey(options)
});

export const getFontFileQueryKey = (options: Options<GetFontFileData>) => createQueryKey('getFontFile', options);

/**
 * One file of a font the hub has downloaded
 */
export const getFontFileOptions = (options: Options<GetFontFileData>) => queryOptions<GetFontFileResponse, GetFontFileError, GetFontFileResponse, ReturnType<typeof getFontFileQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getFontFile({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getFontFileQueryKey(options)
});

export const getChatTextQueryKey = (options?: Options<GetChatTextData>) => createQueryKey('getChatText', options);

/**
 * The size of the text of chats
 */
export const getChatTextOptions = (options?: Options<GetChatTextData>) => queryOptions<GetChatTextResponse, GetChatTextError, GetChatTextResponse, ReturnType<typeof getChatTextQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getChatText({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getChatTextQueryKey(options)
});

/**
 * Change the size of the text of chats
 */
export const setChatTextMutation = (options?: Partial<Options<SetChatTextData>>): UseMutationOptions<SetChatTextResponse, SetChatTextError, Options<SetChatTextData>> => {
    const mutationOptions: UseMutationOptions<SetChatTextResponse, SetChatTextError, Options<SetChatTextData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setChatText({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getMobileNavigationQueryKey = (options?: Options<GetMobileNavigationData>) => createQueryKey('getMobileNavigation', options);

/**
 * The account's ordered tabs for the phone and Mini App, or the defaults
 */
export const getMobileNavigationOptions = (options?: Options<GetMobileNavigationData>) => queryOptions<GetMobileNavigationResponse, GetMobileNavigationError, GetMobileNavigationResponse, ReturnType<typeof getMobileNavigationQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getMobileNavigation({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getMobileNavigationQueryKey(options)
});

/**
 * Set up to five mobile tabs in display order and choose whether to show labels and where the Mini App opens
 */
export const setMobileNavigationMutation = (options?: Partial<Options<SetMobileNavigationData>>): UseMutationOptions<SetMobileNavigationResponse, SetMobileNavigationError, Options<SetMobileNavigationData>> => {
    const mutationOptions: UseMutationOptions<SetMobileNavigationResponse, SetMobileNavigationError, Options<SetMobileNavigationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setMobileNavigation({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listModuleDraftsQueryKey = (options?: Options<ListModuleDraftsData>) => createQueryKey('listModuleDrafts', options);

/**
 * Drafts and confirmations of modules that wait for the owner, newest first
 */
export const listModuleDraftsOptions = (options?: Options<ListModuleDraftsData>) => queryOptions<ListModuleDraftsResponse, ListModuleDraftsError, ListModuleDraftsResponse, ReturnType<typeof listModuleDraftsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listModuleDrafts({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listModuleDraftsQueryKey(options)
});

/**
 * Propose a record of a module's entity; nothing is written until it is saved
 */
export const createModuleDraftMutation = (options?: Partial<Options<CreateModuleDraftData>>): UseMutationOptions<CreateModuleDraftResponse, CreateModuleDraftError, Options<CreateModuleDraftData>> => {
    const mutationOptions: UseMutationOptions<CreateModuleDraftResponse, CreateModuleDraftError, Options<CreateModuleDraftData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createModuleDraft({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Change what a draft holds before it is saved
 */
export const updateModuleDraftMutation = (options?: Partial<Options<UpdateModuleDraftData>>): UseMutationOptions<UpdateModuleDraftResponse, UpdateModuleDraftError, Options<UpdateModuleDraftData>> => {
    const mutationOptions: UseMutationOptions<UpdateModuleDraftResponse, UpdateModuleDraftError, Options<UpdateModuleDraftData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateModuleDraft({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Save a draft or confirm a write, or decline it
 */
export const decideModuleDraftMutation = (options?: Partial<Options<DecideModuleDraftData>>): UseMutationOptions<DecideModuleDraftResponse, DecideModuleDraftError, Options<DecideModuleDraftData>> => {
    const mutationOptions: UseMutationOptions<DecideModuleDraftResponse, DecideModuleDraftError, Options<DecideModuleDraftData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await decideModuleDraft({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Undo a reversible write of a module screen inside its ten-minute window
 */
export const undoModuleDraftMutation = (options?: Partial<Options<UndoModuleDraftData>>): UseMutationOptions<UndoModuleDraftResponse, UndoModuleDraftError, Options<UndoModuleDraftData>> => {
    const mutationOptions: UseMutationOptions<UndoModuleDraftResponse, UndoModuleDraftError, Options<UndoModuleDraftData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await undoModuleDraft({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Press a button of a module's screen, under the write policy of the agent
 *
 * A read and a reversible write run at once, every other write and deletion comes back as a card that waits for a decision.
 */
export const runModuleActionMutation = (options?: Partial<Options<RunModuleActionData>>): UseMutationOptions<RunModuleActionResponse, RunModuleActionError, Options<RunModuleActionData>> => {
    const mutationOptions: UseMutationOptions<RunModuleActionResponse, RunModuleActionError, Options<RunModuleActionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await runModuleAction({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listModuleCommandsQueryKey = (options?: Options<ListModuleCommandsData>) => createQueryKey('listModuleCommands', options);

/**
 * The commands of the modules the account sees
 */
export const listModuleCommandsOptions = (options?: Options<ListModuleCommandsData>) => queryOptions<ListModuleCommandsResponse, ListModuleCommandsError, ListModuleCommandsResponse, ReturnType<typeof listModuleCommandsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listModuleCommands({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listModuleCommandsQueryKey(options)
});

/**
 * Run a command of a module, under the write policy of the agent
 *
 * As in the bot: a read and a reversible write run at once, every other write and deletion comes back as a card that waits for a decision.
 */
export const runModuleCommandMutation = (options?: Partial<Options<RunModuleCommandData>>): UseMutationOptions<RunModuleCommandResponse, RunModuleCommandError, Options<RunModuleCommandData>> => {
    const mutationOptions: UseMutationOptions<RunModuleCommandResponse, RunModuleCommandError, Options<RunModuleCommandData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await runModuleCommand({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getModuleMessagesQueryKey = (options: Options<GetModuleMessagesData>) => createQueryKey('getModuleMessages', options);

/**
 * The strings of a module in the owner's language
 */
export const getModuleMessagesOptions = (options: Options<GetModuleMessagesData>) => queryOptions<GetModuleMessagesResponse, GetModuleMessagesError, GetModuleMessagesResponse, ReturnType<typeof getModuleMessagesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getModuleMessages({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getModuleMessagesQueryKey(options)
});

/**
 * Draw a view of a module as a UI schema
 */
export const renderModuleViewMutation = (options?: Partial<Options<RenderModuleViewData>>): UseMutationOptions<RenderModuleViewResponse, RenderModuleViewError, Options<RenderModuleViewData>> => {
    const mutationOptions: UseMutationOptions<RenderModuleViewResponse, RenderModuleViewError, Options<RenderModuleViewData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await renderModuleView({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listRecordLinksQueryKey = (options: Options<ListRecordLinksData>) => createQueryKey('listRecordLinks', options);

/**
 * What is linked to a record
 */
export const listRecordLinksOptions = (options: Options<ListRecordLinksData>) => queryOptions<ListRecordLinksResponse, ListRecordLinksError, ListRecordLinksResponse, ReturnType<typeof listRecordLinksQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listRecordLinks({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listRecordLinksQueryKey(options)
});

/**
 * Link two records; linking them again returns the same link
 */
export const createRecordLinkMutation = (options?: Partial<Options<CreateRecordLinkData>>): UseMutationOptions<CreateRecordLinkResponse, CreateRecordLinkError, Options<CreateRecordLinkData>> => {
    const mutationOptions: UseMutationOptions<CreateRecordLinkResponse, CreateRecordLinkError, Options<CreateRecordLinkData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createRecordLink({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const findLinkCandidatesQueryKey = (options: Options<FindLinkCandidatesData>) => createQueryKey('findLinkCandidates', options);

/**
 * Records that may still be linked to a record, by words or the newest ones
 */
export const findLinkCandidatesOptions = (options: Options<FindLinkCandidatesData>) => queryOptions<FindLinkCandidatesResponse, FindLinkCandidatesError, FindLinkCandidatesResponse, ReturnType<typeof findLinkCandidatesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await findLinkCandidates({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: findLinkCandidatesQueryKey(options)
});

/**
 * Remove a link; both records stay
 */
export const deleteRecordLinkMutation = (options?: Partial<Options<DeleteRecordLinkData>>): UseMutationOptions<DeleteRecordLinkResponse, DeleteRecordLinkError, Options<DeleteRecordLinkData>> => {
    const mutationOptions: UseMutationOptions<DeleteRecordLinkResponse, DeleteRecordLinkError, Options<DeleteRecordLinkData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteRecordLink({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listExtensionsQueryKey = (options?: Options<ListExtensionsData>) => createQueryKey('listExtensions', options);

/**
 * The installed skills and the connected MCP servers with their tools
 */
export const listExtensionsOptions = (options?: Options<ListExtensionsData>) => queryOptions<ListExtensionsResponse, ListExtensionsError, ListExtensionsResponse, ReturnType<typeof listExtensionsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listExtensions({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listExtensionsQueryKey(options)
});

export const searchSkillCatalogQueryKey = (options?: Options<SearchSkillCatalogData>) => createQueryKey('searchSkillCatalog', options);

/**
 * Skills of the known catalogs that mention the words of the query
 */
export const searchSkillCatalogOptions = (options?: Options<SearchSkillCatalogData>) => queryOptions<SearchSkillCatalogResponse, SearchSkillCatalogError, SearchSkillCatalogResponse, ReturnType<typeof searchSkillCatalogQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await searchSkillCatalog({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: searchSkillCatalogQueryKey(options)
});

export const searchSkillCatalogInfiniteQueryKey = (options?: Options<SearchSkillCatalogData>): QueryKey<Options<SearchSkillCatalogData>> => createQueryKey('searchSkillCatalog', options, true);

/**
 * Skills of the known catalogs that mention the words of the query
 */
export const searchSkillCatalogInfiniteOptions = (options?: Options<SearchSkillCatalogData>) => {
    const opts = infiniteQueryOptions<SearchSkillCatalogResponse, SearchSkillCatalogError, InfiniteData<SearchSkillCatalogResponse>, QueryKey<Options<SearchSkillCatalogData>>, string | Pick<QueryKey<Options<SearchSkillCatalogData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<SearchSkillCatalogData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    cursor: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await searchSkillCatalog({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: searchSkillCatalogInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

export const searchMcpRegistryQueryKey = (options?: Options<SearchMcpRegistryData>) => createQueryKey('searchMcpRegistry', options);

/**
 * Active latest servers of the official MCP Registry whose name matches the query
 */
export const searchMcpRegistryOptions = (options?: Options<SearchMcpRegistryData>) => queryOptions<SearchMcpRegistryResponse, SearchMcpRegistryError, SearchMcpRegistryResponse, ReturnType<typeof searchMcpRegistryQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await searchMcpRegistry({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: searchMcpRegistryQueryKey(options)
});

export const searchMcpRegistryInfiniteQueryKey = (options?: Options<SearchMcpRegistryData>): QueryKey<Options<SearchMcpRegistryData>> => createQueryKey('searchMcpRegistry', options, true);

/**
 * Active latest servers of the official MCP Registry whose name matches the query
 */
export const searchMcpRegistryInfiniteOptions = (options?: Options<SearchMcpRegistryData>) => {
    const opts = infiniteQueryOptions<SearchMcpRegistryResponse, SearchMcpRegistryError, InfiniteData<SearchMcpRegistryResponse>, QueryKey<Options<SearchMcpRegistryData>>, string | Pick<QueryKey<Options<SearchMcpRegistryData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<SearchMcpRegistryData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    cursor: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await searchMcpRegistry({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: searchMcpRegistryInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

export const listExtensionCallsQueryKey = (options?: Options<ListExtensionCallsData>) => createQueryKey('listExtensionCalls', options);

/**
 * The latest calls the agent made to extensions, newest first
 */
export const listExtensionCallsOptions = (options?: Options<ListExtensionCallsData>) => queryOptions<ListExtensionCallsResponse, ListExtensionCallsError, ListExtensionCallsResponse, ReturnType<typeof listExtensionCallsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listExtensionCalls({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listExtensionCallsQueryKey(options)
});

/**
 * Install a skill from the catalog, by address or from a file; the same name is replaced
 */
export const installSkillMutation = (options?: Partial<Options<InstallSkillData>>): UseMutationOptions<InstallSkillResponse, InstallSkillError, Options<InstallSkillData>> => {
    const mutationOptions: UseMutationOptions<InstallSkillResponse, InstallSkillError, Options<InstallSkillData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await installSkill({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete a skill with its files and keys
 */
export const removeSkillMutation = (options?: Partial<Options<RemoveSkillData>>): UseMutationOptions<RemoveSkillResponse, RemoveSkillError, Options<RemoveSkillData>> => {
    const mutationOptions: UseMutationOptions<RemoveSkillResponse, RemoveSkillError, Options<RemoveSkillData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removeSkill({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Switch a skill on or off and fill in its keys
 */
export const changeSkillMutation = (options?: Partial<Options<ChangeSkillData>>): UseMutationOptions<ChangeSkillResponse, ChangeSkillError, Options<ChangeSkillData>> => {
    const mutationOptions: UseMutationOptions<ChangeSkillResponse, ChangeSkillError, Options<ChangeSkillData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await changeSkill({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Download a skill again from where it came from
 */
export const updateSkillMutation = (options?: Partial<Options<UpdateSkillData>>): UseMutationOptions<UpdateSkillResponse, UpdateSkillError, Options<UpdateSkillData>> => {
    const mutationOptions: UseMutationOptions<UpdateSkillResponse, UpdateSkillError, Options<UpdateSkillData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateSkill({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Add an MCP server and queue its first check; answers at once with its id, the outcome appears in the list
 */
export const addMcpServerMutation = (options?: Partial<Options<AddMcpServerData>>): UseMutationOptions<AddMcpServerResponse, AddMcpServerError, Options<AddMcpServerData>> => {
    const mutationOptions: UseMutationOptions<AddMcpServerResponse, AddMcpServerError, Options<AddMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await addMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Disconnect a server and forget its keys
 */
export const removeMcpServerMutation = (options?: Partial<Options<RemoveMcpServerData>>): UseMutationOptions<RemoveMcpServerResponse, RemoveMcpServerError, Options<RemoveMcpServerData>> => {
    const mutationOptions: UseMutationOptions<RemoveMcpServerResponse, RemoveMcpServerError, Options<RemoveMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removeMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Switch a server on or off, choose whether writes ask first, fill in its keys
 */
export const changeMcpServerMutation = (options?: Partial<Options<ChangeMcpServerData>>): UseMutationOptions<ChangeMcpServerResponse, ChangeMcpServerError, Options<ChangeMcpServerData>> => {
    const mutationOptions: UseMutationOptions<ChangeMcpServerResponse, ChangeMcpServerError, Options<ChangeMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await changeMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Queue a new connection to a server; its status and tools change when the check ends
 */
export const checkMcpServerMutation = (options?: Partial<Options<CheckMcpServerData>>): UseMutationOptions<CheckMcpServerResponse, CheckMcpServerError, Options<CheckMcpServerData>> => {
    const mutationOptions: UseMutationOptions<CheckMcpServerResponse, CheckMcpServerError, Options<CheckMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await checkMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Take the latest version of a server from the registry, keeping its keys, and queue its check
 */
export const updateMcpServerMutation = (options?: Partial<Options<UpdateMcpServerData>>): UseMutationOptions<UpdateMcpServerResponse, UpdateMcpServerError, Options<UpdateMcpServerData>> => {
    const mutationOptions: UseMutationOptions<UpdateMcpServerResponse, UpdateMcpServerError, Options<UpdateMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Start the sign-in of a remote server through its OAuth
 */
export const authorizeMcpServerMutation = (options?: Partial<Options<AuthorizeMcpServerData>>): UseMutationOptions<AuthorizeMcpServerResponse, AuthorizeMcpServerError, Options<AuthorizeMcpServerData>> => {
    const mutationOptions: UseMutationOptions<AuthorizeMcpServerResponse, AuthorizeMcpServerError, Options<AuthorizeMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await authorizeMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const completeMcpAuthorizationQueryKey = (options?: Options<CompleteMcpAuthorizationData>) => createQueryKey('completeMcpAuthorization', options);

/**
 * The return from the sign-in of an MCP server; answers with a redirect to the settings
 */
export const completeMcpAuthorizationOptions = (options?: Options<CompleteMcpAuthorizationData>) => queryOptions<unknown, CompleteMcpAuthorizationError, unknown, ReturnType<typeof completeMcpAuthorizationQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await completeMcpAuthorization({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: completeMcpAuthorizationQueryKey(options)
});

export const listOwnMcpServersQueryKey = (options?: Options<ListOwnMcpServersData>) => createQueryKey('listOwnMcpServers', options);

/**
 * The MCP servers of this account, and whether it may connect them
 */
export const listOwnMcpServersOptions = (options?: Options<ListOwnMcpServersData>) => queryOptions<ListOwnMcpServersResponse, ListOwnMcpServersError, ListOwnMcpServersResponse, ReturnType<typeof listOwnMcpServersQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listOwnMcpServers({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listOwnMcpServersQueryKey(options)
});

/**
 * Add a remote MCP server of one's own and queue its first check
 */
export const addOwnMcpServerMutation = (options?: Partial<Options<AddOwnMcpServerData>>): UseMutationOptions<AddOwnMcpServerResponse, AddOwnMcpServerError, Options<AddOwnMcpServerData>> => {
    const mutationOptions: UseMutationOptions<AddOwnMcpServerResponse, AddOwnMcpServerError, Options<AddOwnMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await addOwnMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const searchOwnMcpRegistryQueryKey = (options?: Options<SearchOwnMcpRegistryData>) => createQueryKey('searchOwnMcpRegistry', options);

/**
 * Servers of the official MCP Registry, for an account that may connect them
 */
export const searchOwnMcpRegistryOptions = (options?: Options<SearchOwnMcpRegistryData>) => queryOptions<SearchOwnMcpRegistryResponse, SearchOwnMcpRegistryError, SearchOwnMcpRegistryResponse, ReturnType<typeof searchOwnMcpRegistryQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await searchOwnMcpRegistry({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: searchOwnMcpRegistryQueryKey(options)
});

export const searchOwnMcpRegistryInfiniteQueryKey = (options?: Options<SearchOwnMcpRegistryData>): QueryKey<Options<SearchOwnMcpRegistryData>> => createQueryKey('searchOwnMcpRegistry', options, true);

/**
 * Servers of the official MCP Registry, for an account that may connect them
 */
export const searchOwnMcpRegistryInfiniteOptions = (options?: Options<SearchOwnMcpRegistryData>) => {
    const opts = infiniteQueryOptions<SearchOwnMcpRegistryResponse, SearchOwnMcpRegistryError, InfiniteData<SearchOwnMcpRegistryResponse>, QueryKey<Options<SearchOwnMcpRegistryData>>, string | Pick<QueryKey<Options<SearchOwnMcpRegistryData>>[0], 'body' | 'headers' | 'path' | 'query'>>(
    // @ts-ignore
    {
        queryFn: async ({ pageParam, queryKey, signal }) => {
            // @ts-ignore
            const page: Pick<QueryKey<Options<SearchOwnMcpRegistryData>>[0], 'body' | 'headers' | 'path' | 'query'> = typeof pageParam === 'object' ? pageParam : {
                query: {
                    cursor: pageParam
                }
            };
            const params = createInfiniteParams(queryKey, page);
            const { data } = await searchOwnMcpRegistry({
                ...options,
                ...params,
                signal,
                throwOnError: true
            });
            return data;
        },
        queryKey: searchOwnMcpRegistryInfiniteQueryKey(options)
    });
    return opts as Omit<typeof opts, 'initialData'>;
};

/**
 * Disconnect a server and forget its keys
 */
export const removeOwnMcpServerMutation = (options?: Partial<Options<RemoveOwnMcpServerData>>): UseMutationOptions<RemoveOwnMcpServerResponse, RemoveOwnMcpServerError, Options<RemoveOwnMcpServerData>> => {
    const mutationOptions: UseMutationOptions<RemoveOwnMcpServerResponse, RemoveOwnMcpServerError, Options<RemoveOwnMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removeOwnMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Switch a server on or off, choose whether writes ask first, fill in its keys
 */
export const changeOwnMcpServerMutation = (options?: Partial<Options<ChangeOwnMcpServerData>>): UseMutationOptions<ChangeOwnMcpServerResponse, ChangeOwnMcpServerError, Options<ChangeOwnMcpServerData>> => {
    const mutationOptions: UseMutationOptions<ChangeOwnMcpServerResponse, ChangeOwnMcpServerError, Options<ChangeOwnMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await changeOwnMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Queue a new connection to a server
 */
export const checkOwnMcpServerMutation = (options?: Partial<Options<CheckOwnMcpServerData>>): UseMutationOptions<CheckOwnMcpServerResponse, CheckOwnMcpServerError, Options<CheckOwnMcpServerData>> => {
    const mutationOptions: UseMutationOptions<CheckOwnMcpServerResponse, CheckOwnMcpServerError, Options<CheckOwnMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await checkOwnMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Take the latest version of a server from the registry and queue its check
 */
export const updateOwnMcpServerMutation = (options?: Partial<Options<UpdateOwnMcpServerData>>): UseMutationOptions<UpdateOwnMcpServerResponse, UpdateOwnMcpServerError, Options<UpdateOwnMcpServerData>> => {
    const mutationOptions: UseMutationOptions<UpdateOwnMcpServerResponse, UpdateOwnMcpServerError, Options<UpdateOwnMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateOwnMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Start the sign-in of a remote server through its OAuth
 */
export const authorizeOwnMcpServerMutation = (options?: Partial<Options<AuthorizeOwnMcpServerData>>): UseMutationOptions<AuthorizeOwnMcpServerResponse, AuthorizeOwnMcpServerError, Options<AuthorizeOwnMcpServerData>> => {
    const mutationOptions: UseMutationOptions<AuthorizeOwnMcpServerResponse, AuthorizeOwnMcpServerError, Options<AuthorizeOwnMcpServerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await authorizeOwnMcpServer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const completeOwnMcpAuthorizationQueryKey = (options?: Options<CompleteOwnMcpAuthorizationData>) => createQueryKey('completeOwnMcpAuthorization', options);

/**
 * The return from the sign-in of an own MCP server; redirects to the settings
 */
export const completeOwnMcpAuthorizationOptions = (options?: Options<CompleteOwnMcpAuthorizationData>) => queryOptions<unknown, CompleteOwnMcpAuthorizationError, unknown, ReturnType<typeof completeOwnMcpAuthorizationQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await completeOwnMcpAuthorization({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: completeOwnMcpAuthorizationQueryKey(options)
});

export const listAccountsQueryKey = (options?: Options<ListAccountsData>) => createQueryKey('listAccounts', options);

/**
 * Every account with its spending, amounts and error codes, never its content
 */
export const listAccountsOptions = (options?: Options<ListAccountsData>) => queryOptions<ListAccountsResponse, ListAccountsError, ListAccountsResponse, ReturnType<typeof listAccountsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAccounts({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAccountsQueryKey(options)
});

export const getRegistrationQueryKey = (options?: Options<GetRegistrationData>) => createQueryKey('getRegistration', options);

/**
 * Who may make an account
 */
export const getRegistrationOptions = (options?: Options<GetRegistrationData>) => queryOptions<GetRegistrationResponse, GetRegistrationError, GetRegistrationResponse, ReturnType<typeof getRegistrationQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getRegistration({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getRegistrationQueryKey(options)
});

/**
 * Close registration or open it to invitations
 */
export const setRegistrationMutation = (options?: Partial<Options<SetRegistrationData>>): UseMutationOptions<SetRegistrationResponse, SetRegistrationError, Options<SetRegistrationData>> => {
    const mutationOptions: UseMutationOptions<SetRegistrationResponse, SetRegistrationError, Options<SetRegistrationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setRegistration({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listInvitesQueryKey = (options?: Options<ListInvitesData>) => createQueryKey('listInvites', options);

/**
 * The latest invitations
 */
export const listInvitesOptions = (options?: Options<ListInvitesData>) => queryOptions<ListInvitesResponse, ListInvitesError, ListInvitesResponse, ReturnType<typeof listInvitesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listInvites({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listInvitesQueryKey(options)
});

/**
 * Make an invitation; its links are in this answer only
 */
export const createInviteMutation = (options?: Partial<Options<CreateInviteData>>): UseMutationOptions<CreateInviteResponse, CreateInviteError, Options<CreateInviteData>> => {
    const mutationOptions: UseMutationOptions<CreateInviteResponse, CreateInviteError, Options<CreateInviteData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createInvite({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Stop an invitation from bringing anybody else
 */
export const revokeInviteMutation = (options?: Partial<Options<RevokeInviteData>>): UseMutationOptions<RevokeInviteResponse, RevokeInviteError, Options<RevokeInviteData>> => {
    const mutationOptions: UseMutationOptions<RevokeInviteResponse, RevokeInviteError, Options<RevokeInviteData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await revokeInvite({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Take away every way in and stop what runs; the data stays
 */
export const blockAccountMutation = (options?: Partial<Options<BlockAccountData>>): UseMutationOptions<BlockAccountResponse, BlockAccountError, Options<BlockAccountData>> => {
    const mutationOptions: UseMutationOptions<BlockAccountResponse, BlockAccountError, Options<BlockAccountData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await blockAccount({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Let a blocked account sign in again
 */
export const unblockAccountMutation = (options?: Partial<Options<UnblockAccountData>>): UseMutationOptions<UnblockAccountResponse, UnblockAccountError, Options<UnblockAccountData>> => {
    const mutationOptions: UseMutationOptions<UnblockAccountResponse, UnblockAccountError, Options<UnblockAccountData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await unblockAccount({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getAccountProfileQueryKey = (options?: Options<GetAccountProfileData>) => createQueryKey('getAccountProfile', options);

/**
 * The name, handle and picture of the account and whether Telegram supplies them
 */
export const getAccountProfileOptions = (options?: Options<GetAccountProfileData>) => queryOptions<GetAccountProfileResponse, GetAccountProfileError, GetAccountProfileResponse, ReturnType<typeof getAccountProfileQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAccountProfile({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAccountProfileQueryKey(options)
});

/**
 * Choose the name and whether Telegram supplies the profile
 */
export const setAccountProfileMutation = (options?: Partial<Options<SetAccountProfileData>>): UseMutationOptions<SetAccountProfileResponse, SetAccountProfileError, Options<SetAccountProfileData>> => {
    const mutationOptions: UseMutationOptions<SetAccountProfileResponse, SetAccountProfileError, Options<SetAccountProfileData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setAccountProfile({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getAvatarQueryKey = (options: Options<GetAvatarData>) => createQueryKey('getAvatar', options);

/**
 * The small picture of an account, for its owner, an administrator and people who share with it
 */
export const getAvatarOptions = (options: Options<GetAvatarData>) => queryOptions<GetAvatarResponse, GetAvatarError, GetAvatarResponse, ReturnType<typeof getAvatarQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAvatar({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAvatarQueryKey(options)
});

/**
 * Delete this account with its data, files, schedules, grants and sign-ins at once; nothing of it is left but a line without content
 */
export const deleteOwnAccountMutation = (options?: Partial<Options<DeleteOwnAccountData>>): UseMutationOptions<DeleteOwnAccountResponse, DeleteOwnAccountError, Options<DeleteOwnAccountData>> => {
    const mutationOptions: UseMutationOptions<DeleteOwnAccountResponse, DeleteOwnAccountError, Options<DeleteOwnAccountData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteOwnAccount({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete another account with its data, files, schedules, grants and sign-ins; nothing of it is left but a line without content
 */
export const deleteAccountMutation = (options?: Partial<Options<DeleteAccountData>>): UseMutationOptions<DeleteAccountResponse, DeleteAccountError, Options<DeleteAccountData>> => {
    const mutationOptions: UseMutationOptions<DeleteAccountResponse, DeleteAccountError, Options<DeleteAccountData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteAccount({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listRightsProfilesQueryKey = (options?: Options<ListRightsProfilesData>) => createQueryKey('listRightsProfiles', options);

/**
 * The named sets of rights an invitation can be made with
 */
export const listRightsProfilesOptions = (options?: Options<ListRightsProfilesData>) => queryOptions<ListRightsProfilesResponse, ListRightsProfilesError, ListRightsProfilesResponse, ReturnType<typeof listRightsProfilesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listRightsProfiles({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listRightsProfilesQueryKey(options)
});

/**
 * Keep a set of rights under a name
 */
export const createRightsProfileMutation = (options?: Partial<Options<CreateRightsProfileData>>): UseMutationOptions<CreateRightsProfileResponse, CreateRightsProfileError, Options<CreateRightsProfileData>> => {
    const mutationOptions: UseMutationOptions<CreateRightsProfileResponse, CreateRightsProfileError, Options<CreateRightsProfileData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createRightsProfile({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Forget a profile
 */
export const deleteRightsProfileMutation = (options?: Partial<Options<DeleteRightsProfileData>>): UseMutationOptions<DeleteRightsProfileResponse, DeleteRightsProfileError, Options<DeleteRightsProfileData>> => {
    const mutationOptions: UseMutationOptions<DeleteRightsProfileResponse, DeleteRightsProfileError, Options<DeleteRightsProfileData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteRightsProfile({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Change a profile; accounts and invitations made with it keep what they have
 */
export const updateRightsProfileMutation = (options?: Partial<Options<UpdateRightsProfileData>>): UseMutationOptions<UpdateRightsProfileResponse, UpdateRightsProfileError, Options<UpdateRightsProfileData>> => {
    const mutationOptions: UseMutationOptions<UpdateRightsProfileResponse, UpdateRightsProfileError, Options<UpdateRightsProfileData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateRightsProfile({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Say what an account may do; it holds from its next request on
 */
export const setAccountRightsMutation = (options?: Partial<Options<SetAccountRightsData>>): UseMutationOptions<SetAccountRightsResponse, SetAccountRightsError, Options<SetAccountRightsData>> => {
    const mutationOptions: UseMutationOptions<SetAccountRightsResponse, SetAccountRightsError, Options<SetAccountRightsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setAccountRights({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getMyRightsQueryKey = (options?: Options<GetMyRightsData>) => createQueryKey('getMyRights', options);

/**
 * What the account that asks may do
 */
export const getMyRightsOptions = (options?: Options<GetMyRightsData>) => queryOptions<GetMyRightsResponse, GetMyRightsError, GetMyRightsResponse, ReturnType<typeof getMyRightsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getMyRights({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getMyRightsQueryKey(options)
});

export const listSharePeopleQueryKey = (options?: Options<ListSharePeopleData>) => createQueryKey('listSharePeople', options);

/**
 * The accounts of the hub by name, whom something can be offered to
 */
export const listSharePeopleOptions = (options?: Options<ListSharePeopleData>) => queryOptions<ListSharePeopleResponse, ListSharePeopleError, ListSharePeopleResponse, ReturnType<typeof listSharePeopleQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listSharePeople({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listSharePeopleQueryKey(options)
});

export const listSharesGivenQueryKey = (options?: Options<ListSharesGivenData>) => createQueryKey('listSharesGiven', options);

/**
 * What the account has offered or opened to others
 */
export const listSharesGivenOptions = (options?: Options<ListSharesGivenData>) => queryOptions<ListSharesGivenResponse, ListSharesGivenError, ListSharesGivenResponse, ReturnType<typeof listSharesGivenQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listSharesGiven({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listSharesGivenQueryKey(options)
});

export const listSharesReceivedQueryKey = (options?: Options<ListSharesReceivedData>) => createQueryKey('listSharesReceived', options);

/**
 * What others offered or opened to the account
 */
export const listSharesReceivedOptions = (options?: Options<ListSharesReceivedData>) => queryOptions<ListSharesReceivedResponse, ListSharesReceivedError, ListSharesReceivedResponse, ReturnType<typeof listSharesReceivedQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listSharesReceived({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listSharesReceivedQueryKey(options)
});

export const listMutedShareSendersQueryKey = (options?: Options<ListMutedShareSendersData>) => createQueryKey('listMutedShareSenders', options);

/**
 * The people whose offers of sharing the account does not receive
 */
export const listMutedShareSendersOptions = (options?: Options<ListMutedShareSendersData>) => queryOptions<ListMutedShareSendersResponse, ListMutedShareSendersError, ListMutedShareSendersResponse, ReturnType<typeof listMutedShareSendersQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listMutedShareSenders({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listMutedShareSendersQueryKey(options)
});

/**
 * Receive offers from a person again
 */
export const unmuteShareSenderMutation = (options?: Partial<Options<UnmuteShareSenderData>>): UseMutationOptions<UnmuteShareSenderResponse, UnmuteShareSenderError, Options<UnmuteShareSenderData>> => {
    const mutationOptions: UseMutationOptions<UnmuteShareSenderResponse, UnmuteShareSenderError, Options<UnmuteShareSenderData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await unmuteShareSender({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Stop receiving offers from a person; offers that wait from them are taken away
 */
export const muteShareSenderMutation = (options?: Partial<Options<MuteShareSenderData>>): UseMutationOptions<MuteShareSenderResponse, MuteShareSenderError, Options<MuteShareSenderData>> => {
    const mutationOptions: UseMutationOptions<MuteShareSenderResponse, MuteShareSenderError, Options<MuteShareSenderData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await muteShareSender({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Offer a thing of the account to another one for reading; it shows nothing until accepted
 */
export const offerShareMutation = (options?: Partial<Options<OfferShareData>>): UseMutationOptions<OfferShareResponse, OfferShareError, Options<OfferShareData>> => {
    const mutationOptions: UseMutationOptions<OfferShareResponse, OfferShareError, Options<OfferShareData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await offerShare({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Accept an offer, so that what it names shows in the account
 */
export const acceptShareMutation = (options?: Partial<Options<AcceptShareData>>): UseMutationOptions<AcceptShareResponse, AcceptShareError, Options<AcceptShareData>> => {
    const mutationOptions: UseMutationOptions<AcceptShareResponse, AcceptShareError, Options<AcceptShareData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await acceptShare({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Turn an offer down
 */
export const declineShareMutation = (options?: Partial<Options<DeclineShareData>>): UseMutationOptions<DeclineShareResponse, DeclineShareError, Options<DeclineShareData>> => {
    const mutationOptions: UseMutationOptions<DeclineShareResponse, DeclineShareError, Options<DeclineShareData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await declineShare({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Give up access that was given to the account
 */
export const leaveShareMutation = (options?: Partial<Options<LeaveShareData>>): UseMutationOptions<LeaveShareResponse, LeaveShareError, Options<LeaveShareData>> => {
    const mutationOptions: UseMutationOptions<LeaveShareResponse, LeaveShareError, Options<LeaveShareData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await leaveShare({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Let the assistant of the recipient read what was shared, or not
 */
export const setShareAssistantMutation = (options?: Partial<Options<SetShareAssistantData>>): UseMutationOptions<SetShareAssistantResponse, SetShareAssistantError, Options<SetShareAssistantData>> => {
    const mutationOptions: UseMutationOptions<SetShareAssistantResponse, SetShareAssistantError, Options<SetShareAssistantData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setShareAssistant({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Count what was shared in the calendar and the free time of the recipient, or not
 */
export const setShareInBriefMutation = (options?: Partial<Options<SetShareInBriefData>>): UseMutationOptions<SetShareInBriefResponse, SetShareInBriefError, Options<SetShareInBriefData>> => {
    const mutationOptions: UseMutationOptions<SetShareInBriefResponse, SetShareInBriefError, Options<SetShareInBriefData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setShareInBrief({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Let the recipient only read what was shared, or also change what lies inside
 */
export const setShareLevelMutation = (options?: Partial<Options<SetShareLevelData>>): UseMutationOptions<SetShareLevelResponse, SetShareLevelError, Options<SetShareLevelData>> => {
    const mutationOptions: UseMutationOptions<SetShareLevelResponse, SetShareLevelError, Options<SetShareLevelData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setShareLevel({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Hear of the changes an editor makes inside what was shared, or not
 */
export const setShareNotifyOwnerMutation = (options?: Partial<Options<SetShareNotifyOwnerData>>): UseMutationOptions<SetShareNotifyOwnerResponse, SetShareNotifyOwnerError, Options<SetShareNotifyOwnerData>> => {
    const mutationOptions: UseMutationOptions<SetShareNotifyOwnerResponse, SetShareNotifyOwnerError, Options<SetShareNotifyOwnerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setShareNotifyOwner({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Take access back or withdraw an offer
 */
export const revokeShareMutation = (options?: Partial<Options<RevokeShareData>>): UseMutationOptions<RevokeShareResponse, RevokeShareError, Options<RevokeShareData>> => {
    const mutationOptions: UseMutationOptions<RevokeShareResponse, RevokeShareError, Options<RevokeShareData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await revokeShare({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listModuleInstallRequestsQueryKey = (options?: Options<ListModuleInstallRequestsData>) => createQueryKey('listModuleInstallRequests', options);

/**
 * Installs and updates waiting for the administrator's yes, each with every right it asks for
 */
export const listModuleInstallRequestsOptions = (options?: Options<ListModuleInstallRequestsData>) => queryOptions<ListModuleInstallRequestsResponse, ListModuleInstallRequestsError, ListModuleInstallRequestsResponse, ReturnType<typeof listModuleInstallRequestsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listModuleInstallRequests({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listModuleInstallRequestsQueryKey(options)
});

/**
 * Install a waiting package: the same yes as the one in Telegram, behind a fresh second factor
 *
 * A request answered, withdrawn or past its day is refused with `MODULE_INSTALL_REQUEST_GONE`; one whose installed version changed since with `MODULE_INSTALL_REQUEST_STALE`.
 */
export const approveModuleInstallRequestMutation = (options?: Partial<Options<ApproveModuleInstallRequestData>>): UseMutationOptions<ApproveModuleInstallRequestResponse, ApproveModuleInstallRequestError, Options<ApproveModuleInstallRequestData>> => {
    const mutationOptions: UseMutationOptions<ApproveModuleInstallRequestResponse, ApproveModuleInstallRequestError, Options<ApproveModuleInstallRequestData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await approveModuleInstallRequest({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Refuse a waiting package; its file is dropped and nothing is installed
 */
export const declineModuleInstallRequestMutation = (options?: Partial<Options<DeclineModuleInstallRequestData>>): UseMutationOptions<DeclineModuleInstallRequestResponse, DeclineModuleInstallRequestError, Options<DeclineModuleInstallRequestData>> => {
    const mutationOptions: UseMutationOptions<DeclineModuleInstallRequestResponse, DeclineModuleInstallRequestError, Options<DeclineModuleInstallRequestData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await declineModuleInstallRequest({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Ask to sign in; the request is confirmed by its code typed to the bot
 */
export const createLoginChallengeMutation = (options?: Partial<Options<CreateLoginChallengeData>>): UseMutationOptions<CreateLoginChallengeResponse, CreateLoginChallengeError, Options<CreateLoginChallengeData>> => {
    const mutationOptions: UseMutationOptions<CreateLoginChallengeResponse, CreateLoginChallengeError, Options<CreateLoginChallengeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createLoginChallenge({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Check whether the request was confirmed; the first poll after that sets the session cookie
 */
export const pollLoginChallengeMutation = (options?: Partial<Options<PollLoginChallengeData>>): UseMutationOptions<PollLoginChallengeResponse, PollLoginChallengeError, Options<PollLoginChallengeData>> => {
    const mutationOptions: UseMutationOptions<PollLoginChallengeResponse, PollLoginChallengeError, Options<PollLoginChallengeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await pollLoginChallenge({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Sign in from the Telegram Mini App with signed initData
 */
export const signInFromMiniAppMutation = (options?: Partial<Options<SignInFromMiniAppData>>): UseMutationOptions<SignInFromMiniAppResponse, SignInFromMiniAppError, Options<SignInFromMiniAppData>> => {
    const mutationOptions: UseMutationOptions<SignInFromMiniAppResponse, SignInFromMiniAppError, Options<SignInFromMiniAppData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await signInFromMiniApp({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getCurrentSessionQueryKey = (options?: Options<GetCurrentSessionData>) => createQueryKey('getCurrentSession', options);

/**
 * Who is signed in
 */
export const getCurrentSessionOptions = (options?: Options<GetCurrentSessionData>) => queryOptions<GetCurrentSessionResponse, GetCurrentSessionError, GetCurrentSessionResponse, ReturnType<typeof getCurrentSessionQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getCurrentSession({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getCurrentSessionQueryKey(options)
});

export const getAccountQueryKey = (options?: Options<GetAccountData>) => createQueryKey('getAccount', options);

/**
 * The signed-in account and the ways to sign in
 */
export const getAccountOptions = (options?: Options<GetAccountData>) => queryOptions<GetAccountResponse, GetAccountError, GetAccountResponse, ReturnType<typeof getAccountQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAccount({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAccountQueryKey(options)
});

/**
 * End the current session
 */
export const logoutMutation = (options?: Partial<Options<LogoutData>>): UseMutationOptions<LogoutResponse, LogoutError, Options<LogoutData>> => {
    const mutationOptions: UseMutationOptions<LogoutResponse, LogoutError, Options<LogoutData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await logout({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listSessionsQueryKey = (options?: Options<ListSessionsData>) => createQueryKey('listSessions', options);

/**
 * Active sessions of the owner
 */
export const listSessionsOptions = (options?: Options<ListSessionsData>) => queryOptions<ListSessionsResponse, ListSessionsError, ListSessionsResponse, ReturnType<typeof listSessionsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listSessions({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listSessionsQueryKey(options)
});

/**
 * End every session except the current one
 */
export const endOtherSessionsMutation = (options?: Partial<Options<EndOtherSessionsData>>): UseMutationOptions<EndOtherSessionsResponse, EndOtherSessionsError, Options<EndOtherSessionsData>> => {
    const mutationOptions: UseMutationOptions<EndOtherSessionsResponse, EndOtherSessionsError, Options<EndOtherSessionsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await endOtherSessions({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * End one session
 */
export const endSessionMutation = (options?: Partial<Options<EndSessionData>>): UseMutationOptions<EndSessionResponse, EndSessionError, Options<EndSessionData>> => {
    const mutationOptions: UseMutationOptions<EndSessionResponse, EndSessionError, Options<EndSessionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await endSession({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * The key that seals provider keys and other secrets, to be saved outside the backups (needs a fresh code)
 */
export const revealEncryptionKeyMutation = (options?: Partial<Options<RevealEncryptionKeyData>>): UseMutationOptions<RevealEncryptionKeyResponse, RevealEncryptionKeyError, Options<RevealEncryptionKeyData>> => {
    const mutationOptions: UseMutationOptions<RevealEncryptionKeyResponse, RevealEncryptionKeyError, Options<RevealEncryptionKeyData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await revealEncryptionKey({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getSecurityStatusQueryKey = (options?: Options<GetSecurityStatusData>) => createQueryKey('getSecurityStatus', options);

/**
 * Whether the second factor is on and whether dangerous actions are open now
 */
export const getSecurityStatusOptions = (options?: Options<GetSecurityStatusData>) => queryOptions<GetSecurityStatusResponse, GetSecurityStatusError, GetSecurityStatusResponse, ReturnType<typeof getSecurityStatusQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getSecurityStatus({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getSecurityStatusQueryKey(options)
});

/**
 * A new TOTP secret to scan; it counts only after a code confirms it
 */
export const startTotpSetupMutation = (options?: Partial<Options<StartTotpSetupData>>): UseMutationOptions<StartTotpSetupResponse, StartTotpSetupError, Options<StartTotpSetupData>> => {
    const mutationOptions: UseMutationOptions<StartTotpSetupResponse, StartTotpSetupError, Options<StartTotpSetupData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await startTotpSetup({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Turn the second factor on with a code; returns the recovery codes once
 */
export const enableTotpMutation = (options?: Partial<Options<EnableTotpData>>): UseMutationOptions<EnableTotpResponse, EnableTotpError, Options<EnableTotpData>> => {
    const mutationOptions: UseMutationOptions<EnableTotpResponse, EnableTotpError, Options<EnableTotpData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await enableTotp({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Open dangerous actions for ten minutes with a code or a recovery code
 */
export const stepUpMutation = (options?: Partial<Options<StepUpData>>): UseMutationOptions<StepUpResponse, StepUpError, Options<StepUpData>> => {
    const mutationOptions: UseMutationOptions<StepUpResponse, StepUpError, Options<StepUpData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await stepUp({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Turn the second factor off (needs a fresh code)
 */
export const disableTotpMutation = (options?: Partial<Options<DisableTotpData>>): UseMutationOptions<DisableTotpResponse, DisableTotpError, Options<DisableTotpData>> => {
    const mutationOptions: UseMutationOptions<DisableTotpResponse, DisableTotpError, Options<DisableTotpData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await disableTotp({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Replace the recovery codes with new ones, shown once
 */
export const regenerateRecoveryCodesMutation = (options?: Partial<Options<RegenerateRecoveryCodesData>>): UseMutationOptions<RegenerateRecoveryCodesResponse, RegenerateRecoveryCodesError, Options<RegenerateRecoveryCodesData>> => {
    const mutationOptions: UseMutationOptions<RegenerateRecoveryCodesResponse, RegenerateRecoveryCodesError, Options<RegenerateRecoveryCodesData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await regenerateRecoveryCodes({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const searchConversationsQueryKey = (options?: Options<SearchConversationsData>) => createQueryKey('searchConversations', options);

/**
 * Chats whose title or messages hold the words
 */
export const searchConversationsOptions = (options?: Options<SearchConversationsData>) => queryOptions<SearchConversationsResponse, SearchConversationsError, SearchConversationsResponse, ReturnType<typeof searchConversationsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await searchConversations({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: searchConversationsQueryKey(options)
});

export const exportConversationQueryKey = (options: Options<ExportConversationData>) => createQueryKey('exportConversation', options);

/**
 * A chat as a Markdown file
 */
export const exportConversationOptions = (options: Options<ExportConversationData>) => queryOptions<ExportConversationResponse, ExportConversationError, ExportConversationResponse, ReturnType<typeof exportConversationQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await exportConversation({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: exportConversationQueryKey(options)
});

export const getConversationContextQueryKey = (options: Options<GetConversationContextData>) => createQueryKey('getConversationContext', options);

/**
 * How full the context is and what the next message would cost
 */
export const getConversationContextOptions = (options: Options<GetConversationContextData>) => queryOptions<GetConversationContextResponse, GetConversationContextError, GetConversationContextResponse, ReturnType<typeof getConversationContextQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getConversationContext({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getConversationContextQueryKey(options)
});

export const listPendingToolCallsQueryKey = (options: Options<ListPendingToolCallsData>) => createQueryKey('listPendingToolCalls', options);

/**
 * Cards still waiting for the owner in a conversation
 */
export const listPendingToolCallsOptions = (options: Options<ListPendingToolCallsData>) => queryOptions<ListPendingToolCallsResponse, ListPendingToolCallsError, ListPendingToolCallsResponse, ReturnType<typeof listPendingToolCallsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listPendingToolCalls({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listPendingToolCallsQueryKey(options)
});

/**
 * Put away the plan of a conversation
 */
export const dismissConversationPlanMutation = (options?: Partial<Options<DismissConversationPlanData>>): UseMutationOptions<DismissConversationPlanResponse, DismissConversationPlanError, Options<DismissConversationPlanData>> => {
    const mutationOptions: UseMutationOptions<DismissConversationPlanResponse, DismissConversationPlanError, Options<DismissConversationPlanData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await dismissConversationPlan({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getConversationPlanQueryKey = (options: Options<GetConversationPlanData>) => createQueryKey('getConversationPlan', options);

/**
 * The plan of the task in progress, if any
 */
export const getConversationPlanOptions = (options: Options<GetConversationPlanData>) => queryOptions<GetConversationPlanResponse, GetConversationPlanError, GetConversationPlanResponse, ReturnType<typeof getConversationPlanQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getConversationPlan({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getConversationPlanQueryKey(options)
});

export const listConversationsQueryKey = (options?: Options<ListConversationsData>) => createQueryKey('listConversations', options);

/**
 * Chats of the owner, newest activity first
 */
export const listConversationsOptions = (options?: Options<ListConversationsData>) => queryOptions<ListConversationsResponse, ListConversationsError, ListConversationsResponse, ReturnType<typeof listConversationsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listConversations({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listConversationsQueryKey(options)
});

/**
 * Start a new chat
 */
export const createConversationMutation = (options?: Partial<Options<CreateConversationData>>): UseMutationOptions<CreateConversationResponse, CreateConversationError, Options<CreateConversationData>> => {
    const mutationOptions: UseMutationOptions<CreateConversationResponse, CreateConversationError, Options<CreateConversationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createConversation({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Rename, pin, change the mode of, move between projects, archive or restore a chat
 */
export const updateConversationMutation = (options?: Partial<Options<UpdateConversationData>>): UseMutationOptions<UpdateConversationResponse, UpdateConversationError, Options<UpdateConversationData>> => {
    const mutationOptions: UseMutationOptions<UpdateConversationResponse, UpdateConversationError, Options<UpdateConversationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateConversation({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Choose how much the agent asks before it writes in a conversation
 */
export const setConversationConfirmationMutation = (options?: Partial<Options<SetConversationConfirmationData>>): UseMutationOptions<SetConversationConfirmationResponse, SetConversationConfirmationError, Options<SetConversationConfirmationData>> => {
    const mutationOptions: UseMutationOptions<SetConversationConfirmationResponse, SetConversationConfirmationError, Options<SetConversationConfirmationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setConversationConfirmation({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getConfirmationSettingsQueryKey = (options?: Options<GetConfirmationSettingsData>) => createQueryKey('getConfirmationSettings', options);

/**
 * When the agent asks: before any write, before every plan
 */
export const getConfirmationSettingsOptions = (options?: Options<GetConfirmationSettingsData>) => queryOptions<GetConfirmationSettingsResponse, GetConfirmationSettingsError, GetConfirmationSettingsResponse, ReturnType<typeof getConfirmationSettingsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getConfirmationSettings({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getConfirmationSettingsQueryKey(options)
});

/**
 * Change when the agent asks: before any write, before every plan
 *
 * A field that is left out keeps its value.
 */
export const setConfirmationSettingsMutation = (options?: Partial<Options<SetConfirmationSettingsData>>): UseMutationOptions<SetConfirmationSettingsResponse, SetConfirmationSettingsError, Options<SetConfirmationSettingsData>> => {
    const mutationOptions: UseMutationOptions<SetConfirmationSettingsResponse, SetConfirmationSettingsError, Options<SetConfirmationSettingsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setConfirmationSettings({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getMainConversationQueryKey = (options?: Options<GetMainConversationData>) => createQueryKey('getMainConversation', options);

/**
 * The main conversation of the owner
 */
export const getMainConversationOptions = (options?: Options<GetMainConversationData>) => queryOptions<GetMainConversationResponse, GetMainConversationError, GetMainConversationResponse, ReturnType<typeof getMainConversationQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getMainConversation({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getMainConversationQueryKey(options)
});

export const getConversationPartSettingsQueryKey = (options?: Options<GetConversationPartSettingsData>) => createQueryKey('getConversationPartSettings', options);

/**
 * When the main conversation starts a new part by itself
 */
export const getConversationPartSettingsOptions = (options?: Options<GetConversationPartSettingsData>) => queryOptions<GetConversationPartSettingsResponse, GetConversationPartSettingsError, GetConversationPartSettingsResponse, ReturnType<typeof getConversationPartSettingsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getConversationPartSettings({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getConversationPartSettingsQueryKey(options)
});

/**
 * Change or switch off the silence that starts a new part
 */
export const setConversationPartSettingsMutation = (options?: Partial<Options<SetConversationPartSettingsData>>): UseMutationOptions<SetConversationPartSettingsResponse, SetConversationPartSettingsError, Options<SetConversationPartSettingsData>> => {
    const mutationOptions: UseMutationOptions<SetConversationPartSettingsResponse, SetConversationPartSettingsError, Options<SetConversationPartSettingsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setConversationPartSettings({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Start a new part of the main conversation: the next answer gets no earlier history
 */
export const startConversationPartMutation = (options?: Partial<Options<StartConversationPartData>>): UseMutationOptions<StartConversationPartResponse, StartConversationPartError, Options<StartConversationPartData>> => {
    const mutationOptions: UseMutationOptions<StartConversationPartResponse, StartConversationPartError, Options<StartConversationPartData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await startConversationPart({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Go on with the part of the main conversation a message belongs to
 */
export const continueConversationPartMutation = (options?: Partial<Options<ContinueConversationPartData>>): UseMutationOptions<ContinueConversationPartResponse, ContinueConversationPartError, Options<ContinueConversationPartData>> => {
    const mutationOptions: UseMutationOptions<ContinueConversationPartResponse, ContinueConversationPartError, Options<ContinueConversationPartData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await continueConversationPart({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Join the current part with the one before it
 */
export const rejoinConversationPartMutation = (options?: Partial<Options<RejoinConversationPartData>>): UseMutationOptions<RejoinConversationPartResponse, RejoinConversationPartError, Options<RejoinConversationPartData>> => {
    const mutationOptions: UseMutationOptions<RejoinConversationPartResponse, RejoinConversationPartError, Options<RejoinConversationPartData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await rejoinConversationPart({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listMessagesQueryKey = (options: Options<ListMessagesData>) => createQueryKey('listMessages', options);

/**
 * The newest messages of a conversation or those around one of them, oldest first
 */
export const listMessagesOptions = (options: Options<ListMessagesData>) => queryOptions<ListMessagesResponse, ListMessagesError, ListMessagesResponse, ReturnType<typeof listMessagesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listMessages({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listMessagesQueryKey(options)
});

/**
 * Send a message; the answer is a run that streams over SSE
 */
export const sendMessageMutation = (options?: Partial<Options<SendMessageData>>): UseMutationOptions<SendMessageResponse, SendMessageError, Options<SendMessageData>> => {
    const mutationOptions: UseMutationOptions<SendMessageResponse, SendMessageError, Options<SendMessageData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await sendMessage({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * The owner has seen the conversation: it is no longer unread
 */
export const markConversationReadMutation = (options?: Partial<Options<MarkConversationReadData>>): UseMutationOptions<MarkConversationReadResponse, MarkConversationReadError, Options<MarkConversationReadData>> => {
    const mutationOptions: UseMutationOptions<MarkConversationReadResponse, MarkConversationReadError, Options<MarkConversationReadData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await markConversationRead({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Answer the last message again (the old answer stays as variant 1), or try a failed run once more
 */
export const regenerateAnswerMutation = (options?: Partial<Options<RegenerateAnswerData>>): UseMutationOptions<RegenerateAnswerResponse, RegenerateAnswerError, Options<RegenerateAnswerData>> => {
    const mutationOptions: UseMutationOptions<RegenerateAnswerResponse, RegenerateAnswerError, Options<RegenerateAnswerData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await regenerateAnswer({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getRunQueryKey = (options: Options<GetRunData>) => createQueryKey('getRun', options);

/**
 * State of a run and its tool calls
 */
export const getRunOptions = (options: Options<GetRunData>) => queryOptions<GetRunResponse, GetRunError, GetRunResponse, ReturnType<typeof getRunQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getRun({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getRunQueryKey(options)
});

/**
 * Stop a run; what already arrived is kept
 */
export const stopRunMutation = (options?: Partial<Options<StopRunData>>): UseMutationOptions<StopRunResponse, StopRunError, Options<StopRunData>> => {
    const mutationOptions: UseMutationOptions<StopRunResponse, StopRunError, Options<StopRunData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await stopRun({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Confirm or decline a write, approve or decline a plan, or skip a question
 */
export const decideToolCallMutation = (options?: Partial<Options<DecideToolCallData>>): UseMutationOptions<DecideToolCallResponse, DecideToolCallError, Options<DecideToolCallData>> => {
    const mutationOptions: UseMutationOptions<DecideToolCallResponse, DecideToolCallError, Options<DecideToolCallData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await decideToolCall({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Answer a question of the agent with one of its options, or free text when it allowed that
 */
export const answerQuestionMutation = (options?: Partial<Options<AnswerQuestionData>>): UseMutationOptions<AnswerQuestionResponse, AnswerQuestionError, Options<AnswerQuestionData>> => {
    const mutationOptions: UseMutationOptions<AnswerQuestionResponse, AnswerQuestionError, Options<AnswerQuestionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await answerQuestion({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Press a button of the view a call showed, under the write policy of the agent
 *
 * A read and a reversible write run at once, every other write and deletion comes back as a pending card. An action the view does not hold is refused.
 */
export const runViewActionMutation = (options?: Partial<Options<RunViewActionData>>): UseMutationOptions<RunViewActionResponse, RunViewActionError, Options<RunViewActionData>> => {
    const mutationOptions: UseMutationOptions<RunViewActionResponse, RunViewActionError, Options<RunViewActionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await runViewAction({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Undo a reversible write inside its ten-minute window
 */
export const undoToolCallMutation = (options?: Partial<Options<UndoToolCallData>>): UseMutationOptions<UndoToolCallResponse, UndoToolCallError, Options<UndoToolCallData>> => {
    const mutationOptions: UseMutationOptions<UndoToolCallResponse, UndoToolCallError, Options<UndoToolCallData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await undoToolCall({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listProjectsQueryKey = (options?: Options<ListProjectsData>) => createQueryKey('listProjects', options);

/**
 * Projects of chats, pinned first
 */
export const listProjectsOptions = (options?: Options<ListProjectsData>) => queryOptions<ListProjectsResponse, ListProjectsError, ListProjectsResponse, ReturnType<typeof listProjectsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listProjects({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listProjectsQueryKey(options)
});

/**
 * Start a project
 */
export const createProjectMutation = (options?: Partial<Options<CreateProjectData>>): UseMutationOptions<CreateProjectResponse, CreateProjectError, Options<CreateProjectData>> => {
    const mutationOptions: UseMutationOptions<CreateProjectResponse, CreateProjectError, Options<CreateProjectData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createProject({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Delete a project; its chats, artifacts and memory file stay
 */
export const deleteProjectMutation = (options?: Partial<Options<DeleteProjectData>>): UseMutationOptions<DeleteProjectResponse, DeleteProjectError, Options<DeleteProjectData>> => {
    const mutationOptions: UseMutationOptions<DeleteProjectResponse, DeleteProjectError, Options<DeleteProjectData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteProject({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getProjectQueryKey = (options: Options<GetProjectData>) => createQueryKey('getProject', options);

/**
 * A project with its files, chats and memory file
 */
export const getProjectOptions = (options: Options<GetProjectData>) => queryOptions<GetProjectResponse, GetProjectError, GetProjectResponse, ReturnType<typeof getProjectQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getProject({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getProjectQueryKey(options)
});

/**
 * Rename or pin a project, change its instruction, tag, mode or model
 */
export const updateProjectMutation = (options?: Partial<Options<UpdateProjectData>>): UseMutationOptions<UpdateProjectResponse, UpdateProjectError, Options<UpdateProjectData>> => {
    const mutationOptions: UseMutationOptions<UpdateProjectResponse, UpdateProjectError, Options<UpdateProjectData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateProject({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Bring a deleted project back with its chats
 */
export const restoreProjectMutation = (options?: Partial<Options<RestoreProjectData>>): UseMutationOptions<RestoreProjectResponse, RestoreProjectError, Options<RestoreProjectData>> => {
    const mutationOptions: UseMutationOptions<RestoreProjectResponse, RestoreProjectError, Options<RestoreProjectData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await restoreProject({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Unlink the Telegram topic from the project; the topic itself stays
 */
export const unlinkProjectTopicMutation = (options?: Partial<Options<UnlinkProjectTopicData>>): UseMutationOptions<UnlinkProjectTopicResponse, UnlinkProjectTopicError, Options<UnlinkProjectTopicData>> => {
    const mutationOptions: UseMutationOptions<UnlinkProjectTopicResponse, UnlinkProjectTopicError, Options<UnlinkProjectTopicData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await unlinkProjectTopic({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Create a topic for the project in the private chat with the Telegram bot
 */
export const openProjectTopicMutation = (options?: Partial<Options<OpenProjectTopicData>>): UseMutationOptions<OpenProjectTopicResponse, OpenProjectTopicError, Options<OpenProjectTopicData>> => {
    const mutationOptions: UseMutationOptions<OpenProjectTopicResponse, OpenProjectTopicError, Options<OpenProjectTopicData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await openProjectTopic({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Attach artifacts to the knowledge base of a project
 */
export const addProjectFilesMutation = (options?: Partial<Options<AddProjectFilesData>>): UseMutationOptions<AddProjectFilesResponse, AddProjectFilesError, Options<AddProjectFilesData>> => {
    const mutationOptions: UseMutationOptions<AddProjectFilesResponse, AddProjectFilesError, Options<AddProjectFilesData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await addProjectFiles({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Detach an artifact from a project; it stays in the library
 */
export const removeProjectFileMutation = (options?: Partial<Options<RemoveProjectFileData>>): UseMutationOptions<RemoveProjectFileResponse, RemoveProjectFileError, Options<RemoveProjectFileData>> => {
    const mutationOptions: UseMutationOptions<RemoveProjectFileResponse, RemoveProjectFileError, Options<RemoveProjectFileData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removeProjectFile({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getAiStatusQueryKey = (options?: Options<GetAiStatusData>) => createQueryKey('getAiStatus', options);

/**
 * Whether a message would get an answer, and why not
 */
export const getAiStatusOptions = (options?: Options<GetAiStatusData>) => queryOptions<GetAiStatusResponse, GetAiStatusError, GetAiStatusResponse, ReturnType<typeof getAiStatusQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAiStatus({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAiStatusQueryKey(options)
});

/**
 * The main switch of AI; the hub keeps working without a model
 */
export const setAiEnabledMutation = (options?: Partial<Options<SetAiEnabledData>>): UseMutationOptions<SetAiEnabledResponse, SetAiEnabledError, Options<SetAiEnabledData>> => {
    const mutationOptions: UseMutationOptions<SetAiEnabledResponse, SetAiEnabledError, Options<SetAiEnabledData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setAiEnabled({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Disconnect a provider and the roles it served
 */
export const deleteAiProviderMutation = (options?: Partial<Options<DeleteAiProviderData>>): UseMutationOptions<DeleteAiProviderResponse, DeleteAiProviderError, Options<DeleteAiProviderData>> => {
    const mutationOptions: UseMutationOptions<DeleteAiProviderResponse, DeleteAiProviderError, Options<DeleteAiProviderData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteAiProvider({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * How much a connection may ask at once
 */
export const setAiProviderLimitsMutation = (options?: Partial<Options<SetAiProviderLimitsData>>): UseMutationOptions<SetAiProviderLimitsResponse, SetAiProviderLimitsError, Options<SetAiProviderLimitsData>> => {
    const mutationOptions: UseMutationOptions<SetAiProviderLimitsResponse, SetAiProviderLimitsError, Options<SetAiProviderLimitsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setAiProviderLimits({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Change a connection; a new key or address the provider refuses is not saved
 */
export const updateAiProviderMutation = (options?: Partial<Options<UpdateAiProviderData>>): UseMutationOptions<UpdateAiProviderResponse, UpdateAiProviderError, Options<UpdateAiProviderData>> => {
    const mutationOptions: UseMutationOptions<UpdateAiProviderResponse, UpdateAiProviderError, Options<UpdateAiProviderData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateAiProvider({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listAiProviderKindsQueryKey = (options?: Options<ListAiProviderKindsData>) => createQueryKey('listAiProviderKinds', options);

/**
 * Provider kinds this hub can connect: the core ones and those modules add
 */
export const listAiProviderKindsOptions = (options?: Options<ListAiProviderKindsData>) => queryOptions<ListAiProviderKindsResponse, ListAiProviderKindsError, ListAiProviderKindsResponse, ReturnType<typeof listAiProviderKindsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAiProviderKinds({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAiProviderKindsQueryKey(options)
});

export const listAiBalancesQueryKey = (options?: Options<ListAiBalancesData>) => createQueryKey('listAiBalances', options);

/**
 * What is left at the providers that report a balance
 */
export const listAiBalancesOptions = (options?: Options<ListAiBalancesData>) => queryOptions<ListAiBalancesResponse, ListAiBalancesError, ListAiBalancesResponse, ReturnType<typeof listAiBalancesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAiBalances({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAiBalancesQueryKey(options)
});

export const listAiProvidersQueryKey = (options?: Options<ListAiProvidersData>) => createQueryKey('listAiProviders', options);

/**
 * Connected AI providers; keys never leave the server
 */
export const listAiProvidersOptions = (options?: Options<ListAiProvidersData>) => queryOptions<ListAiProvidersResponse, ListAiProvidersError, ListAiProvidersResponse, ReturnType<typeof listAiProvidersQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAiProviders({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAiProvidersQueryKey(options)
});

/**
 * Connect an AI provider
 */
export const createAiProviderMutation = (options?: Partial<Options<CreateAiProviderData>>): UseMutationOptions<CreateAiProviderResponse, CreateAiProviderError, Options<CreateAiProviderData>> => {
    const mutationOptions: UseMutationOptions<CreateAiProviderResponse, CreateAiProviderError, Options<CreateAiProviderData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createAiProvider({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listAiModelsQueryKey = (options: Options<ListAiModelsData>) => createQueryKey('listAiModels', options);

/**
 * Models of a provider with the capabilities it reports
 */
export const listAiModelsOptions = (options: Options<ListAiModelsData>) => queryOptions<ListAiModelsResponse, ListAiModelsError, ListAiModelsResponse, ReturnType<typeof listAiModelsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAiModels({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAiModelsQueryKey(options)
});

/**
 * Ask the provider for its models again; a failure keeps the stored list
 */
export const refreshAiModelsMutation = (options?: Partial<Options<RefreshAiModelsData>>): UseMutationOptions<RefreshAiModelsResponse, RefreshAiModelsError, Options<RefreshAiModelsData>> => {
    const mutationOptions: UseMutationOptions<RefreshAiModelsResponse, RefreshAiModelsError, Options<RefreshAiModelsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await refreshAiModels({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getAiSharedQueryKey = (options?: Options<GetAiSharedData>) => createQueryKey('getAiShared', options);

/**
 * The models of the administrator offered to this account, its monthly cap and spending
 */
export const getAiSharedOptions = (options?: Options<GetAiSharedData>) => queryOptions<GetAiSharedResponse, GetAiSharedError, GetAiSharedResponse, ReturnType<typeof getAiSharedQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAiShared({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAiSharedQueryKey(options)
});

export const listAiRolesQueryKey = (options?: Options<ListAiRolesData>) => createQueryKey('listAiRoles', options);

/**
 * Which model answers for each role
 */
export const listAiRolesOptions = (options?: Options<ListAiRolesData>) => queryOptions<ListAiRolesResponse, ListAiRolesError, ListAiRolesResponse, ReturnType<typeof listAiRolesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAiRoles({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAiRolesQueryKey(options)
});

/**
 * Choose the model of a role; capability switches by hand win over detection
 */
export const setAiRoleMutation = (options?: Partial<Options<SetAiRoleData>>): UseMutationOptions<SetAiRoleResponse, SetAiRoleError, Options<SetAiRoleData>> => {
    const mutationOptions: UseMutationOptions<SetAiRoleResponse, SetAiRoleError, Options<SetAiRoleData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setAiRole({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getVoiceRepliesQueryKey = (options?: Options<GetVoiceRepliesData>) => createQueryKey('getVoiceReplies', options);

/**
 * When the bot answers aloud, in which voice and how fast
 */
export const getVoiceRepliesOptions = (options?: Options<GetVoiceRepliesData>) => queryOptions<GetVoiceRepliesResponse, GetVoiceRepliesError, GetVoiceRepliesResponse, ReturnType<typeof getVoiceRepliesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getVoiceReplies({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getVoiceRepliesQueryKey(options)
});

/**
 * Change the voice answers; they need a model on the `tts` role
 */
export const setVoiceRepliesMutation = (options?: Partial<Options<SetVoiceRepliesData>>): UseMutationOptions<SetVoiceRepliesResponse, SetVoiceRepliesError, Options<SetVoiceRepliesData>> => {
    const mutationOptions: UseMutationOptions<SetVoiceRepliesResponse, SetVoiceRepliesError, Options<SetVoiceRepliesData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setVoiceReplies({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Upload a file for a message; send its id with the message
 */
export const uploadAttachmentMutation = (options?: Partial<Options<UploadAttachmentData>>): UseMutationOptions<UploadAttachmentResponse, UploadAttachmentError, Options<UploadAttachmentData>> => {
    const mutationOptions: UseMutationOptions<UploadAttachmentResponse, UploadAttachmentError, Options<UploadAttachmentData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await uploadAttachment({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Turn a recording into text; the recording is not kept
 */
export const transcribeVoiceMutation = (options?: Partial<Options<TranscribeVoiceData>>): UseMutationOptions<TranscribeVoiceResponse, TranscribeVoiceError, Options<TranscribeVoiceData>> => {
    const mutationOptions: UseMutationOptions<TranscribeVoiceResponse, TranscribeVoiceError, Options<TranscribeVoiceData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await transcribeVoice({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listWebSourcesQueryKey = (options?: Options<ListWebSourcesData>) => createQueryKey('listWebSources', options);

/**
 * The built-in sources of web search and the owner's own feeds
 */
export const listWebSourcesOptions = (options?: Options<ListWebSourcesData>) => queryOptions<ListWebSourcesResponse, ListWebSourcesError, ListWebSourcesResponse, ReturnType<typeof listWebSourcesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listWebSources({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listWebSourcesQueryKey(options)
});

/**
 * Add an RSS or Atom feed the agent can read by name
 */
export const createWebSourceMutation = (options?: Partial<Options<CreateWebSourceData>>): UseMutationOptions<CreateWebSourceResponse, CreateWebSourceError, Options<CreateWebSourceData>> => {
    const mutationOptions: UseMutationOptions<CreateWebSourceResponse, CreateWebSourceError, Options<CreateWebSourceData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await createWebSource({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Remove an own feed
 */
export const deleteWebSourceMutation = (options?: Partial<Options<DeleteWebSourceData>>): UseMutationOptions<DeleteWebSourceResponse, DeleteWebSourceError, Options<DeleteWebSourceData>> => {
    const mutationOptions: UseMutationOptions<DeleteWebSourceResponse, DeleteWebSourceError, Options<DeleteWebSourceData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await deleteWebSource({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Rename, re-address, switch off or on an own feed
 */
export const updateWebSourceMutation = (options?: Partial<Options<UpdateWebSourceData>>): UseMutationOptions<UpdateWebSourceResponse, UpdateWebSourceError, Options<UpdateWebSourceData>> => {
    const mutationOptions: UseMutationOptions<UpdateWebSourceResponse, UpdateWebSourceError, Options<UpdateWebSourceData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await updateWebSource({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getAboutQueryKey = (options?: Options<GetAboutData>) => createQueryKey('getAbout', options);

/**
 * The version of the hub, the published ones and whether one of them is newer
 */
export const getAboutOptions = (options?: Options<GetAboutData>) => queryOptions<GetAboutResponse, GetAboutError, GetAboutResponse, ReturnType<typeof getAboutQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAbout({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAboutQueryKey(options)
});

/**
 * Ask for a newer version of the hub now
 */
export const checkHubUpdateMutation = (options?: Partial<Options<CheckHubUpdateData>>): UseMutationOptions<CheckHubUpdateResponse, CheckHubUpdateError, Options<CheckHubUpdateData>> => {
    const mutationOptions: UseMutationOptions<CheckHubUpdateResponse, CheckHubUpdateError, Options<CheckHubUpdateData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await checkHubUpdate({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getModuleCatalogQueryKey = (options?: Options<GetModuleCatalogData>) => createQueryKey('getModuleCatalog', options);

/**
 * Packages of the catalog against what is installed; read again when older than six hours
 */
export const getModuleCatalogOptions = (options?: Options<GetModuleCatalogData>) => queryOptions<GetModuleCatalogResponse, GetModuleCatalogError, GetModuleCatalogResponse, ReturnType<typeof getModuleCatalogQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getModuleCatalog({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getModuleCatalogQueryKey(options)
});

/**
 * Read the catalog again now
 */
export const checkModuleCatalogMutation = (options?: Partial<Options<CheckModuleCatalogData>>): UseMutationOptions<CheckModuleCatalogResponse, CheckModuleCatalogError, Options<CheckModuleCatalogData>> => {
    const mutationOptions: UseMutationOptions<CheckModuleCatalogResponse, CheckModuleCatalogError, Options<CheckModuleCatalogData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await checkModuleCatalog({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const downloadCatalogPackageQueryKey = (options: Options<DownloadCatalogPackageData>) => createQueryKey('downloadCatalogPackage', options);

/**
 * The package file of a module of the catalog, checked against its sum in the index
 */
export const downloadCatalogPackageOptions = (options: Options<DownloadCatalogPackageData>) => queryOptions<DownloadCatalogPackageResponse, DownloadCatalogPackageError, DownloadCatalogPackageResponse, ReturnType<typeof downloadCatalogPackageQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await downloadCatalogPackage({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: downloadCatalogPackageQueryKey(options)
});

export const getUpdatesQueryKey = (options?: Options<GetUpdatesData>) => createQueryKey('getUpdates', options);

/**
 * Whether the hub or its packages have newer versions
 */
export const getUpdatesOptions = (options?: Options<GetUpdatesData>) => queryOptions<GetUpdatesResponse, GetUpdatesError, GetUpdatesResponse, ReturnType<typeof getUpdatesQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getUpdates({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getUpdatesQueryKey(options)
});

export const getSearchAskStatusQueryKey = (options?: Options<GetSearchAskStatusData>) => createQueryKey('getSearchAskStatus', options);

/**
 * Whether a question to the search would be answered, and why not
 */
export const getSearchAskStatusOptions = (options?: Options<GetSearchAskStatusData>) => queryOptions<GetSearchAskStatusResponse, GetSearchAskStatusError, GetSearchAskStatusResponse, ReturnType<typeof getSearchAskStatusQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getSearchAskStatus({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getSearchAskStatusQueryKey(options)
});

/**
 * Ask the search a question; a model that can only read answers it in the worker
 */
export const askSearchMutation = (options?: Partial<Options<AskSearchData>>): UseMutationOptions<AskSearchResponse, AskSearchError, Options<AskSearchData>> => {
    const mutationOptions: UseMutationOptions<AskSearchResponse, AskSearchError, Options<AskSearchData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await askSearch({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Take back a question that is not answered yet
 */
export const cancelSearchQuestionMutation = (options?: Partial<Options<CancelSearchQuestionData>>): UseMutationOptions<CancelSearchQuestionResponse, CancelSearchQuestionError, Options<CancelSearchQuestionData>> => {
    const mutationOptions: UseMutationOptions<CancelSearchQuestionResponse, CancelSearchQuestionError, Options<CancelSearchQuestionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await cancelSearchQuestion({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getSearchAnswerQueryKey = (options: Options<GetSearchAnswerData>) => createQueryKey('getSearchAnswer', options);

/**
 * The answer to a question, kept for a quarter of an hour
 */
export const getSearchAnswerOptions = (options: Options<GetSearchAnswerData>) => queryOptions<GetSearchAnswerResponse, GetSearchAnswerError, GetSearchAnswerResponse, ReturnType<typeof getSearchAnswerQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getSearchAnswer({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getSearchAnswerQueryKey(options)
});

export const listSearchSectionsQueryKey = (options?: Options<ListSearchSectionsData>) => createQueryKey('listSearchSections', options);

/**
 * The sections a question looks through and which are kept from the model
 */
export const listSearchSectionsOptions = (options?: Options<ListSearchSectionsData>) => queryOptions<ListSearchSectionsResponse, ListSearchSectionsError, ListSearchSectionsResponse, ReturnType<typeof listSearchSectionsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listSearchSections({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listSearchSectionsQueryKey(options)
});

/**
 * Keep sections of the hub from the model of a question
 */
export const setSearchSectionsMutation = (options?: Partial<Options<SetSearchSectionsData>>): UseMutationOptions<SetSearchSectionsResponse, SetSearchSectionsError, Options<SetSearchSectionsData>> => {
    const mutationOptions: UseMutationOptions<SetSearchSectionsResponse, SetSearchSectionsError, Options<SetSearchSectionsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setSearchSections({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listAsksQueryKey = (options?: Options<ListAsksData>) => createQueryKey('listAsks', options);

/**
 * The questions of the agent that still wait for the owner
 */
export const listAsksOptions = (options?: Options<ListAsksData>) => queryOptions<ListAsksResponse, ListAsksError, ListAsksResponse, ReturnType<typeof listAsksQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listAsks({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listAsksQueryKey(options)
});

export const getAskSettingsQueryKey = (options?: Options<GetAskSettingsData>) => createQueryKey('getAskSettings', options);

/**
 * What the agent may ask by itself and how often
 */
export const getAskSettingsOptions = (options?: Options<GetAskSettingsData>) => queryOptions<GetAskSettingsResponse, GetAskSettingsError, GetAskSettingsResponse, ReturnType<typeof getAskSettingsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAskSettings({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAskSettingsQueryKey(options)
});

/**
 * Change the switches, the daily cap and the evening talk
 */
export const setAskSettingsMutation = (options?: Partial<Options<SetAskSettingsData>>): UseMutationOptions<SetAskSettingsResponse, SetAskSettingsError, Options<SetAskSettingsData>> => {
    const mutationOptions: UseMutationOptions<SetAskSettingsResponse, SetAskSettingsError, Options<SetAskSettingsData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setAskSettings({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getAskQueryKey = (options: Options<GetAskData>) => createQueryKey('getAsk', options);

/**
 * One question, such as while its answer is being sorted
 */
export const getAskOptions = (options: Options<GetAskData>) => queryOptions<GetAskResponse, GetAskError, GetAskResponse, ReturnType<typeof getAskQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getAsk({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getAskQueryKey(options)
});

/**
 * Yes, no or never offer this again
 */
export const decideAskMutation = (options?: Partial<Options<DecideAskData>>): UseMutationOptions<DecideAskResponse, DecideAskError, Options<DecideAskData>> => {
    const mutationOptions: UseMutationOptions<DecideAskResponse, DecideAskError, Options<DecideAskData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await decideAsk({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Answer a question about a missing field; the record gets it
 */
export const answerAskValueMutation = (options?: Partial<Options<AnswerAskValueData>>): UseMutationOptions<AnswerAskValueResponse, AnswerAskValueError, Options<AnswerAskValueData>> => {
    const mutationOptions: UseMutationOptions<AnswerAskValueResponse, AnswerAskValueError, Options<AnswerAskValueData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await answerAskValue({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Record what a form of the question holds; no model is involved
 */
export const recordAskFormMutation = (options?: Partial<Options<RecordAskFormData>>): UseMutationOptions<RecordAskFormResponse, RecordAskFormError, Options<RecordAskFormData>> => {
    const mutationOptions: UseMutationOptions<RecordAskFormResponse, RecordAskFormError, Options<RecordAskFormData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await recordAskForm({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Answer in words; a model sorts the answer into a card in the background
 */
export const answerAskMutation = (options?: Partial<Options<AnswerAskData>>): UseMutationOptions<AnswerAskResponse, AnswerAskError, Options<AnswerAskData>> => {
    const mutationOptions: UseMutationOptions<AnswerAskResponse, AnswerAskError, Options<AnswerAskData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await answerAsk({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Write the items of the card as edited; the ones left out are dropped
 */
export const confirmAskCardMutation = (options?: Partial<Options<ConfirmAskCardData>>): UseMutationOptions<ConfirmAskCardResponse, ConfirmAskCardError, Options<ConfirmAskCardData>> => {
    const mutationOptions: UseMutationOptions<ConfirmAskCardResponse, ConfirmAskCardError, Options<ConfirmAskCardData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await confirmAskCard({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getPushStateQueryKey = (options?: Options<GetPushStateData>) => createQueryKey('getPushState', options);

/**
 * The key to subscribe with and the browsers that did
 */
export const getPushStateOptions = (options?: Options<GetPushStateData>) => queryOptions<GetPushStateResponse, GetPushStateError, GetPushStateResponse, ReturnType<typeof getPushStateQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getPushState({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getPushStateQueryKey(options)
});

/**
 * Send critical notifications to this browser
 */
export const subscribePushMutation = (options?: Partial<Options<SubscribePushData>>): UseMutationOptions<SubscribePushResponse, SubscribePushError, Options<SubscribePushData>> => {
    const mutationOptions: UseMutationOptions<SubscribePushResponse, SubscribePushError, Options<SubscribePushData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await subscribePush({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Stop sending to a browser
 */
export const removePushSubscriptionMutation = (options?: Partial<Options<RemovePushSubscriptionData>>): UseMutationOptions<RemovePushSubscriptionResponse, RemovePushSubscriptionError, Options<RemovePushSubscriptionData>> => {
    const mutationOptions: UseMutationOptions<RemovePushSubscriptionResponse, RemovePushSubscriptionError, Options<RemovePushSubscriptionData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await removePushSubscription({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const getTelegramConnectionQueryKey = (options?: Options<GetTelegramConnectionData>) => createQueryKey('getTelegramConnection', options);

/**
 * How the bot and the Mini App are set up; never the token
 */
export const getTelegramConnectionOptions = (options?: Options<GetTelegramConnectionData>) => queryOptions<GetTelegramConnectionResponse, GetTelegramConnectionError, GetTelegramConnectionResponse, ReturnType<typeof getTelegramConnectionQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getTelegramConnection({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getTelegramConnectionQueryKey(options)
});

export const getTelegramReachQueryKey = (options?: Options<GetTelegramReachData>) => createQueryKey('getTelegramReach', options);

/**
 * Whether the owner has the bot blocked
 */
export const getTelegramReachOptions = (options?: Options<GetTelegramReachData>) => queryOptions<GetTelegramReachResponse, GetTelegramReachError, GetTelegramReachResponse, ReturnType<typeof getTelegramReachQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getTelegramReach({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getTelegramReachQueryKey(options)
});

export const getTelegramProfileQueryKey = (options?: Options<GetTelegramProfileData>) => createQueryKey('getTelegramProfile', options);

/**
 * The name and the picture of the bot, asked from Telegram
 */
export const getTelegramProfileOptions = (options?: Options<GetTelegramProfileData>) => queryOptions<GetTelegramProfileResponse, GetTelegramProfileError, GetTelegramProfileResponse, ReturnType<typeof getTelegramProfileQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getTelegramProfile({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getTelegramProfileQueryKey(options)
});

/**
 * Ask Telegram whether the bot and its webhook work
 */
export const checkTelegramMutation = (options?: Partial<Options<CheckTelegramData>>): UseMutationOptions<CheckTelegramResponse, CheckTelegramError, Options<CheckTelegramData>> => {
    const mutationOptions: UseMutationOptions<CheckTelegramResponse, CheckTelegramError, Options<CheckTelegramData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await checkTelegram({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Forget the stored token and fall back to the environment
 */
export const dropTelegramTokenMutation = (options?: Partial<Options<DropTelegramTokenData>>): UseMutationOptions<DropTelegramTokenResponse, DropTelegramTokenError, Options<DropTelegramTokenData>> => {
    const mutationOptions: UseMutationOptions<DropTelegramTokenResponse, DropTelegramTokenError, Options<DropTelegramTokenData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await dropTelegramToken({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Replace the bot token; it is checked with Telegram, sealed and applied without a restart
 */
export const setTelegramTokenMutation = (options?: Partial<Options<SetTelegramTokenData>>): UseMutationOptions<SetTelegramTokenResponse, SetTelegramTokenError, Options<SetTelegramTokenData>> => {
    const mutationOptions: UseMutationOptions<SetTelegramTokenResponse, SetTelegramTokenError, Options<SetTelegramTokenData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setTelegramToken({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Webhook, polling or off
 */
export const setTelegramModeMutation = (options?: Partial<Options<SetTelegramModeData>>): UseMutationOptions<SetTelegramModeResponse, SetTelegramModeError, Options<SetTelegramModeData>> => {
    const mutationOptions: UseMutationOptions<SetTelegramModeResponse, SetTelegramModeError, Options<SetTelegramModeData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setTelegramMode({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Start the bot again with the stored settings
 */
export const reconnectTelegramMutation = (options?: Partial<Options<ReconnectTelegramData>>): UseMutationOptions<ReconnectTelegramResponse, ReconnectTelegramError, Options<ReconnectTelegramData>> => {
    const mutationOptions: UseMutationOptions<ReconnectTelegramResponse, ReconnectTelegramError, Options<ReconnectTelegramData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await reconnectTelegram({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Switch the Mini App and its menu button; switching off ends the sessions it opened
 */
export const setTelegramMiniAppMutation = (options?: Partial<Options<SetTelegramMiniAppData>>): UseMutationOptions<SetTelegramMiniAppResponse, SetTelegramMiniAppError, Options<SetTelegramMiniAppData>> => {
    const mutationOptions: UseMutationOptions<SetTelegramMiniAppResponse, SetTelegramMiniAppError, Options<SetTelegramMiniAppData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setTelegramMiniApp({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Change the address the Mini App opens; it is a place the owner signs in from
 */
export const setTelegramMiniAppUrlMutation = (options?: Partial<Options<SetTelegramMiniAppUrlData>>): UseMutationOptions<SetTelegramMiniAppUrlResponse, SetTelegramMiniAppUrlError, Options<SetTelegramMiniAppUrlData>> => {
    const mutationOptions: UseMutationOptions<SetTelegramMiniAppUrlResponse, SetTelegramMiniAppUrlError, Options<SetTelegramMiniAppUrlData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await setTelegramMiniAppUrl({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Whether the address of the Mini App answers
 */
export const checkTelegramMiniAppMutation = (options?: Partial<Options<CheckTelegramMiniAppData>>): UseMutationOptions<CheckTelegramMiniAppResponse, CheckTelegramMiniAppError, Options<CheckTelegramMiniAppData>> => {
    const mutationOptions: UseMutationOptions<CheckTelegramMiniAppResponse, CheckTelegramMiniAppError, Options<CheckTelegramMiniAppData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await checkTelegramMiniApp({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Forget the list of strangers
 */
export const clearTelegramStrangersMutation = (options?: Partial<Options<ClearTelegramStrangersData>>): UseMutationOptions<ClearTelegramStrangersResponse, ClearTelegramStrangersError, Options<ClearTelegramStrangersData>> => {
    const mutationOptions: UseMutationOptions<ClearTelegramStrangersResponse, ClearTelegramStrangersError, Options<ClearTelegramStrangersData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await clearTelegramStrangers({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

export const listTelegramStrangersQueryKey = (options?: Options<ListTelegramStrangersData>) => createQueryKey('listTelegramStrangers', options);

/**
 * People other than the owner who wrote to the bot; never what they wrote
 */
export const listTelegramStrangersOptions = (options?: Options<ListTelegramStrangersData>) => queryOptions<ListTelegramStrangersResponse, ListTelegramStrangersError, ListTelegramStrangersResponse, ReturnType<typeof listTelegramStrangersQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await listTelegramStrangers({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: listTelegramStrangersQueryKey(options)
});

export const getCaptureOptionsQueryKey = (options?: Options<GetCaptureOptionsData>) => createQueryKey('getCaptureOptions', options);

/**
 * What can be saved without a model
 */
export const getCaptureOptionsOptions = (options?: Options<GetCaptureOptionsData>) => queryOptions<GetCaptureOptionsResponse, GetCaptureOptionsError, GetCaptureOptionsResponse, ReturnType<typeof getCaptureOptionsQueryKey>>({
    queryFn: async ({ queryKey, signal }) => {
        const { data } = await getCaptureOptions({
            ...options,
            ...queryKey[0],
            signal,
            throwOnError: true
        });
        return data;
    },
    queryKey: getCaptureOptionsQueryKey(options)
});

/**
 * Save a text as a note, a task or a reminder; a reminder without a date asks for one
 */
export const saveCaptureMutation = (options?: Partial<Options<SaveCaptureData>>): UseMutationOptions<SaveCaptureResponse, SaveCaptureError, Options<SaveCaptureData>> => {
    const mutationOptions: UseMutationOptions<SaveCaptureResponse, SaveCaptureError, Options<SaveCaptureData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await saveCapture({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Whether the invitation the Mini App was opened with still works
 */
export const checkInvitationMutation = (options?: Partial<Options<CheckInvitationData>>): UseMutationOptions<CheckInvitationResponse, CheckInvitationError, Options<CheckInvitationData>> => {
    const mutationOptions: UseMutationOptions<CheckInvitationResponse, CheckInvitationError, Options<CheckInvitationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await checkInvitation({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};

/**
 * Make an account with the invitation and sign in
 */
export const acceptInvitationMutation = (options?: Partial<Options<AcceptInvitationData>>): UseMutationOptions<AcceptInvitationResponse, AcceptInvitationError, Options<AcceptInvitationData>> => {
    const mutationOptions: UseMutationOptions<AcceptInvitationResponse, AcceptInvitationError, Options<AcceptInvitationData>> = {
        mutationFn: async (fnOptions) => {
            const { data } = await acceptInvitation({
                ...options,
                ...fnOptions,
                throwOnError: true
            });
            return data;
        }
    };
    return mutationOptions;
};
