// @ts-nocheck

import type { AddArtifactVersionResponse, AddJobFeedbackResponse, AddMcpServerResponse, AddOwnMcpServerResponse, AddProjectFilesResponse, AnswerAskResponse, AnswerAskValueResponse, AnswerQuestionResponse, ApproveModuleInstallRequestResponse, BlockAccountResponse, ChangeMcpServerResponse, ChangeOwnMcpServerResponse, ChangeSkillResponse, CheckHubUpdateResponse, CheckMcpServerResponse, CheckOwnMcpServerResponse, CheckTelegramResponse, ClearTelegramStrangersResponse, ConfirmAskCardResponse, CreateAiProviderResponse, CreateApiTokenResponse, CreateArtifactResponse, CreateBackgroundTaskResponse, CreateCalendarEventResponse, CreateConversationResponse, CreateInviteResponse, CreateJobResponse, CreateLoginChallengeResponse, CreateModuleDraftResponse, CreateProjectResponse, CreateWebSourceResponse, DecideAskResponse, DecideModuleDraftResponse, DecideToolCallResponse, DisableModulePackageResponse, DropTelegramTokenResponse, EnableModulePackageResponse, GetAboutResponse, GetAccountProfileResponse, GetAccountResponse, GetArtifactResponse, GetAskResponse, GetAuditEntryResponse, GetAuditStorageResponse, GetBackgroundTaskResponse, GetCalendarEventResponse, GetJobResponse, GetJobRunResponse, GetMemoryFileResponse, GetModuleCallsResponse, GetNotificationSettingsResponse, GetPrivacyResponse, GetProjectResponse, GetPushStateResponse, GetRunResponse, GetSecurityStatusResponse, GetTelegramConnectionResponse, GetTelegramReachResponse, GetUsageSummaryResponse, GrantModulePermissionResponse, InstallModulePackageResponse, InstallModuleSourceResponse, InstallSkillResponse, ListAccountsResponse, ListAdminAuditResponse, ListAiModelsResponse, ListAiProvidersResponse, ListApiTokensResponse, ListArtifactsResponse, ListArtifactVersionsResponse, ListAsksResponse, ListAuditResponse, ListAutomationRunsResponse, ListAutomationsResponse, ListBackgroundTasksResponse, ListCalendarEventsResponse, ListConversationsResponse, ListDataExportsResponse, ListExtensionCallsResponse, ListExtensionsResponse, ListHomeDraftsResponse, ListInvitesResponse, ListJobRunsResponse, ListJobsResponse, ListLogsResponse, ListMessagesResponse, ListModuleDraftsResponse, ListModuleInstallRequestsResponse, ListModulePackagesResponse, ListNotificationsResponse, ListOwnMcpServersResponse, ListPendingToolCallsResponse, ListProjectsResponse, ListQueuesResponse, ListRunsResponse, ListSessionsResponse, ListSharedCalendarEventsResponse, ListSharesGivenResponse, ListSharesReceivedResponse, ListTelegramStrangersResponse, ListWebSourcesResponse, OpenProjectTopicResponse, PauseBackgroundTaskResponse, ReadHomePageDataResponse, ReadHomeWidgetResponse, ReconnectTelegramResponse, RecordAskFormResponse, RefreshAiModelsResponse, RequestDataExportResponse, RestoreArtifactVersionResponse, RestoreProjectResponse, ResumeBackgroundTaskResponse, RevokeModulePermissionResponse, RunJobNowResponse, RunModuleActionResponse, RunNotificationActionResponse, RunViewActionResponse, SearchConversationsResponse, SetAccountProfileResponse, SetAiProviderLimitsResponse, SetBackgroundTaskLevelResponse, SetConversationConfirmationResponse, SetNotificationFocusResponse, SetNotificationSettingsResponse, SetPrivacyResponse, SetPrivacyThemeResponse, SetTelegramMiniAppResponse, SetTelegramMiniAppUrlResponse, SetTelegramModeResponse, SetTelegramTokenResponse, StepUpResponse, StopBackgroundTaskResponse, TrustModulePackageResponse, UnblockAccountResponse, UndoModuleDraftResponse, UndoToolCallResponse, UpdateAiProviderResponse, UpdateArtifactResponse, UpdateAuditStorageResponse, UpdateAutomationResponse, UpdateCalendarEventResponse, UpdateConversationResponse, UpdateJobResponse, UpdateMcpServerResponse, UpdateModuleDraftResponse, UpdateOwnMcpServerResponse, UpdateProjectResponse, UpdateSkillResponse, UpdateWebSourceResponse } from './types.gen';

const modulePackageSchemaResponseTransformer = (data: any) => {
    data.grants = data.grants.map((item: any) => {
        if (item.grantedAt) {
            item.grantedAt = new Date(item.grantedAt);
        }
        return item;
    });
    data.installedAt = new Date(data.installedAt);
    data.updatedAt = new Date(data.updatedAt);
    return data;
};

const modulePackageListSchemaResponseTransformer = (data: any) => {
    data.packages = data.packages.map((item: any) => modulePackageSchemaResponseTransformer(item));
    return data;
};

export const listModulePackagesResponseTransformer = async (data: any): Promise<ListModulePackagesResponse> => {
    data = modulePackageListSchemaResponseTransformer(data);
    return data;
};

export const installModulePackageResponseTransformer = async (data: any): Promise<InstallModulePackageResponse> => {
    data = modulePackageSchemaResponseTransformer(data);
    return data;
};

export const enableModulePackageResponseTransformer = async (data: any): Promise<EnableModulePackageResponse> => {
    data = modulePackageSchemaResponseTransformer(data);
    return data;
};

export const disableModulePackageResponseTransformer = async (data: any): Promise<DisableModulePackageResponse> => {
    data = modulePackageSchemaResponseTransformer(data);
    return data;
};

const trustModuleResultSchemaResponseTransformer = (data: any) => {
    data.grants = data.grants.map((item: any) => {
        if (item.grantedAt) {
            item.grantedAt = new Date(item.grantedAt);
        }
        return item;
    });
    data.installedAt = new Date(data.installedAt);
    data.updatedAt = new Date(data.updatedAt);
    return data;
};

export const trustModulePackageResponseTransformer = async (data: any): Promise<TrustModulePackageResponse> => {
    data = trustModuleResultSchemaResponseTransformer(data);
    return data;
};

export const revokeModulePermissionResponseTransformer = async (data: any): Promise<RevokeModulePermissionResponse> => {
    data = modulePackageSchemaResponseTransformer(data);
    return data;
};

export const grantModulePermissionResponseTransformer = async (data: any): Promise<GrantModulePermissionResponse> => {
    data = modulePackageSchemaResponseTransformer(data);
    return data;
};

export const installModuleSourceResponseTransformer = async (data: any): Promise<InstallModuleSourceResponse> => {
    data = modulePackageSchemaResponseTransformer(data);
    return data;
};

const notificationSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    return data;
};

const notificationListSchemaResponseTransformer = (data: any) => {
    data.notifications = data.notifications.map((item: any) => notificationSchemaResponseTransformer(item));
    return data;
};

export const listNotificationsResponseTransformer = async (data: any): Promise<ListNotificationsResponse> => {
    data = notificationListSchemaResponseTransformer(data);
    return data;
};

const notificationSettingsSchemaResponseTransformer = (data: any) => {
    if (data.focusUntil) {
        data.focusUntil = new Date(data.focusUntil);
    }
    return data;
};

export const getNotificationSettingsResponseTransformer = async (data: any): Promise<GetNotificationSettingsResponse> => {
    data = notificationSettingsSchemaResponseTransformer(data);
    return data;
};

export const setNotificationSettingsResponseTransformer = async (data: any): Promise<SetNotificationSettingsResponse> => {
    data = notificationSettingsSchemaResponseTransformer(data);
    return data;
};

export const setNotificationFocusResponseTransformer = async (data: any): Promise<SetNotificationFocusResponse> => {
    data = notificationSettingsSchemaResponseTransformer(data);
    return data;
};

const moduleDraftSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    data.expiresAt = new Date(data.expiresAt);
    if (data.undoUntil) {
        data.undoUntil = new Date(data.undoUntil);
    }
    return data;
};

const notificationActionResultSchemaResponseTransformer = (data: any) => {
    if (data.draft) {
        data.draft = moduleDraftSchemaResponseTransformer(data.draft);
    }
    return data;
};

export const runNotificationActionResponseTransformer = async (data: any): Promise<RunNotificationActionResponse> => {
    data = notificationActionResultSchemaResponseTransformer(data);
    return data;
};

const automationSchemaResponseTransformer = (data: any) => {
    if (data.nextFireAt) {
        data.nextFireAt = new Date(data.nextFireAt);
    }
    if (data.lastFiredAt) {
        data.lastFiredAt = new Date(data.lastFiredAt);
    }
    return data;
};

const automationListSchemaResponseTransformer = (data: any) => {
    data.automations = data.automations.map((item: any) => automationSchemaResponseTransformer(item));
    return data;
};

export const listAutomationsResponseTransformer = async (data: any): Promise<ListAutomationsResponse> => {
    data = automationListSchemaResponseTransformer(data);
    return data;
};

export const updateAutomationResponseTransformer = async (data: any): Promise<UpdateAutomationResponse> => {
    data = automationSchemaResponseTransformer(data);
    return data;
};

const auditEntrySchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    return data;
};

const auditListSchemaResponseTransformer = (data: any) => {
    data.entries = data.entries.map((item: any) => auditEntrySchemaResponseTransformer(item));
    return data;
};

export const listAuditResponseTransformer = async (data: any): Promise<ListAuditResponse> => {
    data = auditListSchemaResponseTransformer(data);
    return data;
};

const adminAuditEntrySchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    return data;
};

const adminAuditListSchemaResponseTransformer = (data: any) => {
    data.entries = data.entries.map((item: any) => adminAuditEntrySchemaResponseTransformer(item));
    return data;
};

export const listAdminAuditResponseTransformer = async (data: any): Promise<ListAdminAuditResponse> => {
    data = adminAuditListSchemaResponseTransformer(data);
    return data;
};

const auditStorageSchemaResponseTransformer = (data: any) => {
    if (data.oldestAt) {
        data.oldestAt = new Date(data.oldestAt);
    }
    return data;
};

export const getAuditStorageResponseTransformer = async (data: any): Promise<GetAuditStorageResponse> => {
    data = auditStorageSchemaResponseTransformer(data);
    return data;
};

export const updateAuditStorageResponseTransformer = async (data: any): Promise<UpdateAuditStorageResponse> => {
    data = auditStorageSchemaResponseTransformer(data);
    return data;
};

export const getAuditEntryResponseTransformer = async (data: any): Promise<GetAuditEntryResponse> => {
    data = auditEntrySchemaResponseTransformer(data);
    return data;
};

const usageSummarySchemaResponseTransformer = (data: any) => {
    data.periodStart = new Date(data.periodStart);
    data.periodEnd = new Date(data.periodEnd);
    if (data.exhaustedAt) {
        data.exhaustedAt = new Date(data.exhaustedAt);
    }
    return data;
};

export const getUsageSummaryResponseTransformer = async (data: any): Promise<GetUsageSummaryResponse> => {
    data = usageSummarySchemaResponseTransformer(data);
    return data;
};

const usageModuleCallsSchemaResponseTransformer = (data: any) => {
    data.calls = data.calls.map((item: any) => {
        item.createdAt = new Date(item.createdAt);
        return item;
    });
    return data;
};

export const getModuleCallsResponseTransformer = async (data: any): Promise<GetModuleCallsResponse> => {
    data = usageModuleCallsSchemaResponseTransformer(data);
    return data;
};

const automationLogEntrySchemaResponseTransformer = (data: any) => {
    if (data.startedAt) {
        data.startedAt = new Date(data.startedAt);
    }
    if (data.finishedAt) {
        data.finishedAt = new Date(data.finishedAt);
    }
    data.createdAt = new Date(data.createdAt);
    return data;
};

const automationLogListSchemaResponseTransformer = (data: any) => {
    data.runs = data.runs.map((item: any) => automationLogEntrySchemaResponseTransformer(item));
    return data;
};

export const listAutomationRunsResponseTransformer = async (data: any): Promise<ListAutomationRunsResponse> => {
    data = automationLogListSchemaResponseTransformer(data);
    return data;
};

const queueListSchemaResponseTransformer = (data: any) => {
    data.queues = data.queues.map((item: any) => {
        item.failures = item.failures.map((item: any) => {
            if (item.failedAt) {
                item.failedAt = new Date(item.failedAt);
            }
            return item;
        });
        return item;
    });
    return data;
};

export const listQueuesResponseTransformer = async (data: any): Promise<ListQueuesResponse> => {
    data = queueListSchemaResponseTransformer(data);
    return data;
};

const logEntrySchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    return data;
};

const logListSchemaResponseTransformer = (data: any) => {
    data.entries = data.entries.map((item: any) => logEntrySchemaResponseTransformer(item));
    return data;
};

export const listLogsResponseTransformer = async (data: any): Promise<ListLogsResponse> => {
    data = logListSchemaResponseTransformer(data);
    return data;
};

const runSummarySchemaResponseTransformer = (data: any) => {
    if (data.startedAt) {
        data.startedAt = new Date(data.startedAt);
    }
    if (data.finishedAt) {
        data.finishedAt = new Date(data.finishedAt);
    }
    data.createdAt = new Date(data.createdAt);
    return data;
};

const runListSchemaResponseTransformer = (data: any) => {
    data.runs = data.runs.map((item: any) => runSummarySchemaResponseTransformer(item));
    return data;
};

export const listRunsResponseTransformer = async (data: any): Promise<ListRunsResponse> => {
    data = runListSchemaResponseTransformer(data);
    return data;
};

const apiTokenSchemaResponseTransformer = (data: any) => {
    if (data.expiresAt) {
        data.expiresAt = new Date(data.expiresAt);
    }
    if (data.lastUsedAt) {
        data.lastUsedAt = new Date(data.lastUsedAt);
    }
    data.createdAt = new Date(data.createdAt);
    return data;
};

const apiTokenListSchemaResponseTransformer = (data: any) => {
    data.tokens = data.tokens.map((item: any) => apiTokenSchemaResponseTransformer(item));
    return data;
};

export const listApiTokensResponseTransformer = async (data: any): Promise<ListApiTokensResponse> => {
    data = apiTokenListSchemaResponseTransformer(data);
    return data;
};

const createdApiTokenSchemaResponseTransformer = (data: any) => {
    data.token = apiTokenSchemaResponseTransformer(data.token);
    return data;
};

export const createApiTokenResponseTransformer = async (data: any): Promise<CreateApiTokenResponse> => {
    data = createdApiTokenSchemaResponseTransformer(data);
    return data;
};

const artifactListItemSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    data.updatedAt = new Date(data.updatedAt);
    if (data.deletedAt) {
        data.deletedAt = new Date(data.deletedAt);
    }
    return data;
};

const artifactListSchemaResponseTransformer = (data: any) => {
    data.items = data.items.map((item: any) => artifactListItemSchemaResponseTransformer(item));
    return data;
};

export const listArtifactsResponseTransformer = async (data: any): Promise<ListArtifactsResponse> => {
    data = artifactListSchemaResponseTransformer(data);
    return data;
};

const artifactSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    data.updatedAt = new Date(data.updatedAt);
    if (data.deletedAt) {
        data.deletedAt = new Date(data.deletedAt);
    }
    return data;
};

export const createArtifactResponseTransformer = async (data: any): Promise<CreateArtifactResponse> => {
    data = artifactSchemaResponseTransformer(data);
    return data;
};

const artifactVersionSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    return data;
};

const artifactDetailSchemaResponseTransformer = (data: any) => {
    data.artifact = artifactSchemaResponseTransformer(data.artifact);
    data.version = artifactVersionSchemaResponseTransformer(data.version);
    return data;
};

export const getArtifactResponseTransformer = async (data: any): Promise<GetArtifactResponse> => {
    data = artifactDetailSchemaResponseTransformer(data);
    return data;
};

export const updateArtifactResponseTransformer = async (data: any): Promise<UpdateArtifactResponse> => {
    data = artifactSchemaResponseTransformer(data);
    return data;
};

const artifactVersionListSchemaResponseTransformer = (data: any) => {
    data.versions = data.versions.map((item: any) => artifactVersionSchemaResponseTransformer(item));
    return data;
};

export const listArtifactVersionsResponseTransformer = async (data: any): Promise<ListArtifactVersionsResponse> => {
    data = artifactVersionListSchemaResponseTransformer(data);
    return data;
};

export const addArtifactVersionResponseTransformer = async (data: any): Promise<AddArtifactVersionResponse> => {
    data = artifactSchemaResponseTransformer(data);
    return data;
};

export const restoreArtifactVersionResponseTransformer = async (data: any): Promise<RestoreArtifactVersionResponse> => {
    data = artifactSchemaResponseTransformer(data);
    return data;
};

const dataExportSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    if (data.expiresAt) {
        data.expiresAt = new Date(data.expiresAt);
    }
    return data;
};

export const requestDataExportResponseTransformer = async (data: any): Promise<RequestDataExportResponse> => {
    data = dataExportSchemaResponseTransformer(data);
    return data;
};

const dataExportListSchemaResponseTransformer = (data: any) => {
    data.exports = data.exports.map((item: any) => dataExportSchemaResponseTransformer(item));
    return data;
};

export const listDataExportsResponseTransformer = async (data: any): Promise<ListDataExportsResponse> => {
    data = dataExportListSchemaResponseTransformer(data);
    return data;
};

const memoryFileSchemaResponseTransformer = (data: any) => {
    data.updatedAt = new Date(data.updatedAt);
    data.versions = data.versions.map((item: any) => {
        item.createdAt = new Date(item.createdAt);
        return item;
    });
    return data;
};

export const getMemoryFileResponseTransformer = async (data: any): Promise<GetMemoryFileResponse> => {
    data = memoryFileSchemaResponseTransformer(data);
    return data;
};

const privacySchemaResponseTransformer = (data: any) => {
    if (data.lastSentAt) {
        data.lastSentAt = new Date(data.lastSentAt);
    }
    return data;
};

export const getPrivacyResponseTransformer = async (data: any): Promise<GetPrivacyResponse> => {
    data = privacySchemaResponseTransformer(data);
    return data;
};

export const setPrivacyResponseTransformer = async (data: any): Promise<SetPrivacyResponse> => {
    data = privacySchemaResponseTransformer(data);
    return data;
};

export const setPrivacyThemeResponseTransformer = async (data: any): Promise<SetPrivacyThemeResponse> => {
    data = privacySchemaResponseTransformer(data);
    return data;
};

const jobSchemaResponseTransformer = (data: any) => {
    if (data.nextRunAt) {
        data.nextRunAt = new Date(data.nextRunAt);
    }
    if (data.lastRun) {
        data.lastRun.at = new Date(data.lastRun.at);
    }
    data.createdAt = new Date(data.createdAt);
    return data;
};

const jobListSchemaResponseTransformer = (data: any) => {
    data.jobs = data.jobs.map((item: any) => jobSchemaResponseTransformer(item));
    return data;
};

export const listJobsResponseTransformer = async (data: any): Promise<ListJobsResponse> => {
    data = jobListSchemaResponseTransformer(data);
    return data;
};

export const createJobResponseTransformer = async (data: any): Promise<CreateJobResponse> => {
    data = jobSchemaResponseTransformer(data);
    return data;
};

export const getJobResponseTransformer = async (data: any): Promise<GetJobResponse> => {
    data = jobSchemaResponseTransformer(data);
    return data;
};

export const updateJobResponseTransformer = async (data: any): Promise<UpdateJobResponse> => {
    data = jobSchemaResponseTransformer(data);
    return data;
};

const jobRunSchemaResponseTransformer = (data: any) => {
    if (data.scheduledFor) {
        data.scheduledFor = new Date(data.scheduledFor);
    }
    if (data.startedAt) {
        data.startedAt = new Date(data.startedAt);
    }
    if (data.finishedAt) {
        data.finishedAt = new Date(data.finishedAt);
    }
    data.createdAt = new Date(data.createdAt);
    return data;
};

export const runJobNowResponseTransformer = async (data: any): Promise<RunJobNowResponse> => {
    data = jobRunSchemaResponseTransformer(data);
    return data;
};

const jobRunListSchemaResponseTransformer = (data: any) => {
    data.runs = data.runs.map((item: any) => jobRunSchemaResponseTransformer(item));
    return data;
};

export const listJobRunsResponseTransformer = async (data: any): Promise<ListJobRunsResponse> => {
    data = jobRunListSchemaResponseTransformer(data);
    return data;
};

const jobRunDetailSchemaResponseTransformer = (data: any) => {
    if (data.scheduledFor) {
        data.scheduledFor = new Date(data.scheduledFor);
    }
    if (data.startedAt) {
        data.startedAt = new Date(data.startedAt);
    }
    if (data.finishedAt) {
        data.finishedAt = new Date(data.finishedAt);
    }
    data.createdAt = new Date(data.createdAt);
    return data;
};

export const getJobRunResponseTransformer = async (data: any): Promise<GetJobRunResponse> => {
    data = jobRunDetailSchemaResponseTransformer(data);
    return data;
};

export const addJobFeedbackResponseTransformer = async (data: any): Promise<AddJobFeedbackResponse> => {
    data = jobSchemaResponseTransformer(data);
    return data;
};

const backgroundTaskSchemaResponseTransformer = (data: any) => {
    data.deadlineAt = new Date(data.deadlineAt);
    data.createdAt = new Date(data.createdAt);
    if (data.finishedAt) {
        data.finishedAt = new Date(data.finishedAt);
    }
    return data;
};

const backgroundTaskListSchemaResponseTransformer = (data: any) => {
    data.tasks = data.tasks.map((item: any) => backgroundTaskSchemaResponseTransformer(item));
    return data;
};

export const listBackgroundTasksResponseTransformer = async (data: any): Promise<ListBackgroundTasksResponse> => {
    data = backgroundTaskListSchemaResponseTransformer(data);
    return data;
};

export const createBackgroundTaskResponseTransformer = async (data: any): Promise<CreateBackgroundTaskResponse> => {
    data = backgroundTaskSchemaResponseTransformer(data);
    return data;
};

const backgroundTaskDetailSchemaResponseTransformer = (data: any) => {
    data.deadlineAt = new Date(data.deadlineAt);
    data.createdAt = new Date(data.createdAt);
    if (data.finishedAt) {
        data.finishedAt = new Date(data.finishedAt);
    }
    data.writes = data.writes.map((item: any) => {
        item.createdAt = new Date(item.createdAt);
        return item;
    });
    return data;
};

export const getBackgroundTaskResponseTransformer = async (data: any): Promise<GetBackgroundTaskResponse> => {
    data = backgroundTaskDetailSchemaResponseTransformer(data);
    return data;
};

export const pauseBackgroundTaskResponseTransformer = async (data: any): Promise<PauseBackgroundTaskResponse> => {
    data = backgroundTaskSchemaResponseTransformer(data);
    return data;
};

export const resumeBackgroundTaskResponseTransformer = async (data: any): Promise<ResumeBackgroundTaskResponse> => {
    data = backgroundTaskSchemaResponseTransformer(data);
    return data;
};

export const stopBackgroundTaskResponseTransformer = async (data: any): Promise<StopBackgroundTaskResponse> => {
    data = backgroundTaskSchemaResponseTransformer(data);
    return data;
};

export const setBackgroundTaskLevelResponseTransformer = async (data: any): Promise<SetBackgroundTaskLevelResponse> => {
    data = backgroundTaskSchemaResponseTransformer(data);
    return data;
};

const calendarOccurrenceSchemaResponseTransformer = (data: any) => {
    data.startsAt = new Date(data.startsAt);
    data.endsAt = new Date(data.endsAt);
    return data;
};

const calendarOccurrenceListSchemaResponseTransformer = (data: any) => {
    data.events = data.events.map((item: any) => calendarOccurrenceSchemaResponseTransformer(item));
    return data;
};

export const listCalendarEventsResponseTransformer = async (data: any): Promise<ListCalendarEventsResponse> => {
    data = calendarOccurrenceListSchemaResponseTransformer(data);
    return data;
};

const calendarEventSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    return data;
};

export const createCalendarEventResponseTransformer = async (data: any): Promise<CreateCalendarEventResponse> => {
    data = calendarEventSchemaResponseTransformer(data);
    return data;
};

export const getCalendarEventResponseTransformer = async (data: any): Promise<GetCalendarEventResponse> => {
    data = calendarEventSchemaResponseTransformer(data);
    return data;
};

export const updateCalendarEventResponseTransformer = async (data: any): Promise<UpdateCalendarEventResponse> => {
    data = calendarEventSchemaResponseTransformer(data);
    return data;
};

const sharedCalendarOccurrenceSchemaResponseTransformer = (data: any) => {
    data.startsAt = new Date(data.startsAt);
    data.endsAt = new Date(data.endsAt);
    return data;
};

const sharedCalendarOccurrenceListSchemaResponseTransformer = (data: any) => {
    data.events = data.events.map((item: any) => sharedCalendarOccurrenceSchemaResponseTransformer(item));
    return data;
};

export const listSharedCalendarEventsResponseTransformer = async (data: any): Promise<ListSharedCalendarEventsResponse> => {
    data = sharedCalendarOccurrenceListSchemaResponseTransformer(data);
    return data;
};

const toolCallSchemaResponseTransformer = (data: any) => {
    if (data.undoUntil) {
        data.undoUntil = new Date(data.undoUntil);
    }
    return data;
};

const homeDraftsSchemaResponseTransformer = (data: any) => {
    data.drafts = data.drafts.map((item: any) => {
        item.call = toolCallSchemaResponseTransformer(item.call);
        item.createdAt = new Date(item.createdAt);
        return item;
    });
    return data;
};

export const listHomeDraftsResponseTransformer = async (data: any): Promise<ListHomeDraftsResponse> => {
    data = homeDraftsSchemaResponseTransformer(data);
    return data;
};

const homeWidgetDataSchemaResponseTransformer = (data: any) => {
    data.computedAt = new Date(data.computedAt);
    return data;
};

export const readHomeWidgetResponseTransformer = async (data: any): Promise<ReadHomeWidgetResponse> => {
    data = homeWidgetDataSchemaResponseTransformer(data);
    return data;
};

const homePageDataSchemaResponseTransformer = (data: any) => {
    data.computedAt = new Date(data.computedAt);
    return data;
};

export const readHomePageDataResponseTransformer = async (data: any): Promise<ReadHomePageDataResponse> => {
    data = homePageDataSchemaResponseTransformer(data);
    return data;
};

const moduleDraftListSchemaResponseTransformer = (data: any) => {
    data.drafts = data.drafts.map((item: any) => moduleDraftSchemaResponseTransformer(item));
    return data;
};

export const listModuleDraftsResponseTransformer = async (data: any): Promise<ListModuleDraftsResponse> => {
    data = moduleDraftListSchemaResponseTransformer(data);
    return data;
};

export const createModuleDraftResponseTransformer = async (data: any): Promise<CreateModuleDraftResponse> => {
    data = moduleDraftSchemaResponseTransformer(data);
    return data;
};

export const updateModuleDraftResponseTransformer = async (data: any): Promise<UpdateModuleDraftResponse> => {
    data = moduleDraftSchemaResponseTransformer(data);
    return data;
};

export const decideModuleDraftResponseTransformer = async (data: any): Promise<DecideModuleDraftResponse> => {
    data = moduleDraftSchemaResponseTransformer(data);
    return data;
};

export const undoModuleDraftResponseTransformer = async (data: any): Promise<UndoModuleDraftResponse> => {
    data = moduleDraftSchemaResponseTransformer(data);
    return data;
};

const moduleActionResultSchemaResponseTransformer = (data: any) => {
    if (data.draft) {
        data.draft = moduleDraftSchemaResponseTransformer(data.draft);
    }
    return data;
};

export const runModuleActionResponseTransformer = async (data: any): Promise<RunModuleActionResponse> => {
    data = moduleActionResultSchemaResponseTransformer(data);
    return data;
};

const agentSkillSchemaResponseTransformer = (data: any) => {
    data.installedAt = new Date(data.installedAt);
    data.updatedAt = new Date(data.updatedAt);
    return data;
};

const mcpServerSchemaResponseTransformer = (data: any) => {
    if (data.checkedAt) {
        data.checkedAt = new Date(data.checkedAt);
    }
    return data;
};

const extensionListSchemaResponseTransformer = (data: any) => {
    data.skills = data.skills.map((item: any) => agentSkillSchemaResponseTransformer(item));
    data.servers = data.servers.map((item: any) => mcpServerSchemaResponseTransformer(item));
    return data;
};

export const listExtensionsResponseTransformer = async (data: any): Promise<ListExtensionsResponse> => {
    data = extensionListSchemaResponseTransformer(data);
    return data;
};

const extensionJournalSchemaResponseTransformer = (data: any) => {
    data.calls = data.calls.map((item: any) => {
        item.createdAt = new Date(item.createdAt);
        return item;
    });
    return data;
};

export const listExtensionCallsResponseTransformer = async (data: any): Promise<ListExtensionCallsResponse> => {
    data = extensionJournalSchemaResponseTransformer(data);
    return data;
};

export const installSkillResponseTransformer = async (data: any): Promise<InstallSkillResponse> => {
    data = agentSkillSchemaResponseTransformer(data);
    return data;
};

export const changeSkillResponseTransformer = async (data: any): Promise<ChangeSkillResponse> => {
    data = agentSkillSchemaResponseTransformer(data);
    return data;
};

export const updateSkillResponseTransformer = async (data: any): Promise<UpdateSkillResponse> => {
    data = agentSkillSchemaResponseTransformer(data);
    return data;
};

export const addMcpServerResponseTransformer = async (data: any): Promise<AddMcpServerResponse> => {
    data = mcpServerSchemaResponseTransformer(data);
    return data;
};

export const changeMcpServerResponseTransformer = async (data: any): Promise<ChangeMcpServerResponse> => {
    data = mcpServerSchemaResponseTransformer(data);
    return data;
};

export const checkMcpServerResponseTransformer = async (data: any): Promise<CheckMcpServerResponse> => {
    data = mcpServerSchemaResponseTransformer(data);
    return data;
};

export const updateMcpServerResponseTransformer = async (data: any): Promise<UpdateMcpServerResponse> => {
    data = mcpServerSchemaResponseTransformer(data);
    return data;
};

const ownMcpServerListSchemaResponseTransformer = (data: any) => {
    data.servers = data.servers.map((item: any) => mcpServerSchemaResponseTransformer(item));
    return data;
};

export const listOwnMcpServersResponseTransformer = async (data: any): Promise<ListOwnMcpServersResponse> => {
    data = ownMcpServerListSchemaResponseTransformer(data);
    return data;
};

export const addOwnMcpServerResponseTransformer = async (data: any): Promise<AddOwnMcpServerResponse> => {
    data = mcpServerSchemaResponseTransformer(data);
    return data;
};

export const changeOwnMcpServerResponseTransformer = async (data: any): Promise<ChangeOwnMcpServerResponse> => {
    data = mcpServerSchemaResponseTransformer(data);
    return data;
};

export const checkOwnMcpServerResponseTransformer = async (data: any): Promise<CheckOwnMcpServerResponse> => {
    data = mcpServerSchemaResponseTransformer(data);
    return data;
};

export const updateOwnMcpServerResponseTransformer = async (data: any): Promise<UpdateOwnMcpServerResponse> => {
    data = mcpServerSchemaResponseTransformer(data);
    return data;
};

const managedAccountSchemaResponseTransformer = (data: any) => {
    data.since = new Date(data.since);
    if (data.blockedAt) {
        data.blockedAt = new Date(data.blockedAt);
    }
    if (data.activeAt) {
        data.activeAt = new Date(data.activeAt);
    }
    return data;
};

const managedAccountListSchemaResponseTransformer = (data: any) => {
    data.items = data.items.map((item: any) => managedAccountSchemaResponseTransformer(item));
    return data;
};

export const listAccountsResponseTransformer = async (data: any): Promise<ListAccountsResponse> => {
    data = managedAccountListSchemaResponseTransformer(data);
    return data;
};

const inviteSchemaResponseTransformer = (data: any) => {
    data.expiresAt = new Date(data.expiresAt);
    data.createdAt = new Date(data.createdAt);
    return data;
};

const inviteListSchemaResponseTransformer = (data: any) => {
    data.items = data.items.map((item: any) => inviteSchemaResponseTransformer(item));
    return data;
};

export const listInvitesResponseTransformer = async (data: any): Promise<ListInvitesResponse> => {
    data = inviteListSchemaResponseTransformer(data);
    return data;
};

const createdInviteSchemaResponseTransformer = (data: any) => {
    data.invite = inviteSchemaResponseTransformer(data.invite);
    return data;
};

export const createInviteResponseTransformer = async (data: any): Promise<CreateInviteResponse> => {
    data = createdInviteSchemaResponseTransformer(data);
    return data;
};

export const blockAccountResponseTransformer = async (data: any): Promise<BlockAccountResponse> => {
    data = managedAccountSchemaResponseTransformer(data);
    return data;
};

export const unblockAccountResponseTransformer = async (data: any): Promise<UnblockAccountResponse> => {
    data = managedAccountSchemaResponseTransformer(data);
    return data;
};

const accountProfileSchemaResponseTransformer = (data: any) => {
    if (data.syncedAt) {
        data.syncedAt = new Date(data.syncedAt);
    }
    return data;
};

export const getAccountProfileResponseTransformer = async (data: any): Promise<GetAccountProfileResponse> => {
    data = accountProfileSchemaResponseTransformer(data);
    return data;
};

export const setAccountProfileResponseTransformer = async (data: any): Promise<SetAccountProfileResponse> => {
    data = accountProfileSchemaResponseTransformer(data);
    return data;
};

const givenShareSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    if (data.acceptedAt) {
        data.acceptedAt = new Date(data.acceptedAt);
    }
    return data;
};

const givenSharesSchemaResponseTransformer = (data: any) => {
    data.items = data.items.map((item: any) => givenShareSchemaResponseTransformer(item));
    return data;
};

export const listSharesGivenResponseTransformer = async (data: any): Promise<ListSharesGivenResponse> => {
    data = givenSharesSchemaResponseTransformer(data);
    return data;
};

const receivedShareSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    if (data.acceptedAt) {
        data.acceptedAt = new Date(data.acceptedAt);
    }
    return data;
};

const receivedSharesSchemaResponseTransformer = (data: any) => {
    data.items = data.items.map((item: any) => receivedShareSchemaResponseTransformer(item));
    return data;
};

export const listSharesReceivedResponseTransformer = async (data: any): Promise<ListSharesReceivedResponse> => {
    data = receivedSharesSchemaResponseTransformer(data);
    return data;
};

const moduleInstallRequestSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    data.expiresAt = new Date(data.expiresAt);
    return data;
};

const moduleInstallRequestListSchemaResponseTransformer = (data: any) => {
    data.requests = data.requests.map((item: any) => moduleInstallRequestSchemaResponseTransformer(item));
    return data;
};

export const listModuleInstallRequestsResponseTransformer = async (data: any): Promise<ListModuleInstallRequestsResponse> => {
    data = moduleInstallRequestListSchemaResponseTransformer(data);
    return data;
};

export const approveModuleInstallRequestResponseTransformer = async (data: any): Promise<ApproveModuleInstallRequestResponse> => {
    data = modulePackageSchemaResponseTransformer(data);
    return data;
};

const loginChallengeSchemaResponseTransformer = (data: any) => {
    data.expiresAt = new Date(data.expiresAt);
    return data;
};

export const createLoginChallengeResponseTransformer = async (data: any): Promise<CreateLoginChallengeResponse> => {
    data = loginChallengeSchemaResponseTransformer(data);
    return data;
};

const accountSchemaResponseTransformer = (data: any) => {
    data.since = new Date(data.since);
    return data;
};

export const getAccountResponseTransformer = async (data: any): Promise<GetAccountResponse> => {
    data = accountSchemaResponseTransformer(data);
    return data;
};

const sessionSchemaResponseTransformer = (data: any) => {
    data.lastSeenAt = new Date(data.lastSeenAt);
    data.expiresAt = new Date(data.expiresAt);
    return data;
};

const sessionListSchemaResponseTransformer = (data: any) => {
    data.sessions = data.sessions.map((item: any) => sessionSchemaResponseTransformer(item));
    return data;
};

export const listSessionsResponseTransformer = async (data: any): Promise<ListSessionsResponse> => {
    data = sessionListSchemaResponseTransformer(data);
    return data;
};

const securityStatusSchemaResponseTransformer = (data: any) => {
    if (data.stepUpUntil) {
        data.stepUpUntil = new Date(data.stepUpUntil);
    }
    return data;
};

export const getSecurityStatusResponseTransformer = async (data: any): Promise<GetSecurityStatusResponse> => {
    data = securityStatusSchemaResponseTransformer(data);
    return data;
};

const stepUpResultSchemaResponseTransformer = (data: any) => {
    data.until = new Date(data.until);
    return data;
};

export const stepUpResponseTransformer = async (data: any): Promise<StepUpResponse> => {
    data = stepUpResultSchemaResponseTransformer(data);
    return data;
};

const conversationSchemaResponseTransformer = (data: any) => {
    data.updatedAt = new Date(data.updatedAt);
    return data;
};

const chatSearchSchemaResponseTransformer = (data: any) => {
    data.results = data.results.map((item: any) => {
        item.conversation = conversationSchemaResponseTransformer(item.conversation);
        return item;
    });
    return data;
};

export const searchConversationsResponseTransformer = async (data: any): Promise<SearchConversationsResponse> => {
    data = chatSearchSchemaResponseTransformer(data);
    return data;
};

const pendingToolCallsSchemaResponseTransformer = (data: any) => {
    data.toolCalls = data.toolCalls.map((item: any) => toolCallSchemaResponseTransformer(item));
    return data;
};

export const listPendingToolCallsResponseTransformer = async (data: any): Promise<ListPendingToolCallsResponse> => {
    data = pendingToolCallsSchemaResponseTransformer(data);
    return data;
};

const conversationListItemSchemaResponseTransformer = (data: any) => {
    data.updatedAt = new Date(data.updatedAt);
    return data;
};

const conversationListSchemaResponseTransformer = (data: any) => {
    data.conversations = data.conversations.map((item: any) => conversationListItemSchemaResponseTransformer(item));
    return data;
};

export const listConversationsResponseTransformer = async (data: any): Promise<ListConversationsResponse> => {
    data = conversationListSchemaResponseTransformer(data);
    return data;
};

export const createConversationResponseTransformer = async (data: any): Promise<CreateConversationResponse> => {
    data = conversationSchemaResponseTransformer(data);
    return data;
};

export const updateConversationResponseTransformer = async (data: any): Promise<UpdateConversationResponse> => {
    data = conversationSchemaResponseTransformer(data);
    return data;
};

export const setConversationConfirmationResponseTransformer = async (data: any): Promise<SetConversationConfirmationResponse> => {
    data = conversationSchemaResponseTransformer(data);
    return data;
};

const conversationTalkSchemaResponseTransformer = (data: any) => {
    data.parts = data.parts.map((item: any) => {
        item.startedAt = new Date(item.startedAt);
        return item;
    });
    return data;
};

const messageSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    return data;
};

const toolActivitySchemaResponseTransformer = (data: any) => {
    if (data.card) {
        if (data.card.decidedAt) {
            data.card.decidedAt = new Date(data.card.decidedAt);
        }
    }
    data.createdAt = new Date(data.createdAt);
    return data;
};

const messageListSchemaResponseTransformer = (data: any) => {
    if (data.talk) {
        data.talk = conversationTalkSchemaResponseTransformer(data.talk);
    }
    data.messages = data.messages.map((item: any) => messageSchemaResponseTransformer(item));
    data.toolCalls = data.toolCalls.map((item: any) => toolActivitySchemaResponseTransformer(item));
    return data;
};

export const listMessagesResponseTransformer = async (data: any): Promise<ListMessagesResponse> => {
    data = messageListSchemaResponseTransformer(data);
    return data;
};

const agentRunSchemaResponseTransformer = (data: any) => {
    data.toolCalls = data.toolCalls.map((item: any) => toolCallSchemaResponseTransformer(item));
    return data;
};

export const getRunResponseTransformer = async (data: any): Promise<GetRunResponse> => {
    data = agentRunSchemaResponseTransformer(data);
    return data;
};

const toolCallDecisionSchemaResponseTransformer = (data: any) => {
    if (data.undoUntil) {
        data.undoUntil = new Date(data.undoUntil);
    }
    return data;
};

export const decideToolCallResponseTransformer = async (data: any): Promise<DecideToolCallResponse> => {
    data = toolCallDecisionSchemaResponseTransformer(data);
    return data;
};

export const answerQuestionResponseTransformer = async (data: any): Promise<AnswerQuestionResponse> => {
    data = toolCallDecisionSchemaResponseTransformer(data);
    return data;
};

const viewActionResultSchemaResponseTransformer = (data: any) => {
    data.toolCall = toolCallSchemaResponseTransformer(data.toolCall);
    return data;
};

export const runViewActionResponseTransformer = async (data: any): Promise<RunViewActionResponse> => {
    data = viewActionResultSchemaResponseTransformer(data);
    return data;
};

export const undoToolCallResponseTransformer = async (data: any): Promise<UndoToolCallResponse> => {
    data = toolCallSchemaResponseTransformer(data);
    return data;
};

const projectSchemaResponseTransformer = (data: any) => {
    data.updatedAt = new Date(data.updatedAt);
    return data;
};

const projectListSchemaResponseTransformer = (data: any) => {
    data.projects = data.projects.map((item: any) => projectSchemaResponseTransformer(item));
    return data;
};

export const listProjectsResponseTransformer = async (data: any): Promise<ListProjectsResponse> => {
    data = projectListSchemaResponseTransformer(data);
    return data;
};

export const createProjectResponseTransformer = async (data: any): Promise<CreateProjectResponse> => {
    data = projectSchemaResponseTransformer(data);
    return data;
};

const projectDetailSchemaResponseTransformer = (data: any) => {
    data.project = projectSchemaResponseTransformer(data.project);
    data.files = data.files.map((item: any) => artifactSchemaResponseTransformer(item));
    data.chats = data.chats.map((item: any) => conversationListItemSchemaResponseTransformer(item));
    return data;
};

export const getProjectResponseTransformer = async (data: any): Promise<GetProjectResponse> => {
    data = projectDetailSchemaResponseTransformer(data);
    return data;
};

export const updateProjectResponseTransformer = async (data: any): Promise<UpdateProjectResponse> => {
    data = projectSchemaResponseTransformer(data);
    return data;
};

export const restoreProjectResponseTransformer = async (data: any): Promise<RestoreProjectResponse> => {
    data = projectSchemaResponseTransformer(data);
    return data;
};

export const openProjectTopicResponseTransformer = async (data: any): Promise<OpenProjectTopicResponse> => {
    data = projectSchemaResponseTransformer(data);
    return data;
};

export const addProjectFilesResponseTransformer = async (data: any): Promise<AddProjectFilesResponse> => {
    data = projectSchemaResponseTransformer(data);
    return data;
};

const aiProviderSchemaResponseTransformer = (data: any) => {
    if (data.modelsFetchedAt) {
        data.modelsFetchedAt = new Date(data.modelsFetchedAt);
    }
    data.createdAt = new Date(data.createdAt);
    return data;
};

export const setAiProviderLimitsResponseTransformer = async (data: any): Promise<SetAiProviderLimitsResponse> => {
    data = aiProviderSchemaResponseTransformer(data);
    return data;
};

export const updateAiProviderResponseTransformer = async (data: any): Promise<UpdateAiProviderResponse> => {
    data = aiProviderSchemaResponseTransformer(data);
    return data;
};

const aiProviderListSchemaResponseTransformer = (data: any) => {
    data.providers = data.providers.map((item: any) => aiProviderSchemaResponseTransformer(item));
    return data;
};

export const listAiProvidersResponseTransformer = async (data: any): Promise<ListAiProvidersResponse> => {
    data = aiProviderListSchemaResponseTransformer(data);
    return data;
};

export const createAiProviderResponseTransformer = async (data: any): Promise<CreateAiProviderResponse> => {
    data = aiProviderSchemaResponseTransformer(data);
    return data;
};

const aiModelListSchemaResponseTransformer = (data: any) => {
    if (data.fetchedAt) {
        data.fetchedAt = new Date(data.fetchedAt);
    }
    return data;
};

export const listAiModelsResponseTransformer = async (data: any): Promise<ListAiModelsResponse> => {
    data = aiModelListSchemaResponseTransformer(data);
    return data;
};

export const refreshAiModelsResponseTransformer = async (data: any): Promise<RefreshAiModelsResponse> => {
    data = aiModelListSchemaResponseTransformer(data);
    return data;
};

const webSourceSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    return data;
};

const webSourceListSchemaResponseTransformer = (data: any) => {
    data.custom = data.custom.map((item: any) => webSourceSchemaResponseTransformer(item));
    return data;
};

export const listWebSourcesResponseTransformer = async (data: any): Promise<ListWebSourcesResponse> => {
    data = webSourceListSchemaResponseTransformer(data);
    return data;
};

export const createWebSourceResponseTransformer = async (data: any): Promise<CreateWebSourceResponse> => {
    data = webSourceSchemaResponseTransformer(data);
    return data;
};

export const updateWebSourceResponseTransformer = async (data: any): Promise<UpdateWebSourceResponse> => {
    data = webSourceSchemaResponseTransformer(data);
    return data;
};

const hubReleaseSchemaResponseTransformer = (data: any) => {
    if (data.publishedAt) {
        data.publishedAt = new Date(data.publishedAt);
    }
    return data;
};

const aboutHubSchemaResponseTransformer = (data: any) => {
    if (data.update.latest) {
        data.update.latest = hubReleaseSchemaResponseTransformer(data.update.latest);
    }
    if (data.update.checkedAt) {
        data.update.checkedAt = new Date(data.update.checkedAt);
    }
    data.releases = data.releases.map((item: any) => hubReleaseSchemaResponseTransformer(item));
    return data;
};

export const getAboutResponseTransformer = async (data: any): Promise<GetAboutResponse> => {
    data = aboutHubSchemaResponseTransformer(data);
    return data;
};

export const checkHubUpdateResponseTransformer = async (data: any): Promise<CheckHubUpdateResponse> => {
    data = aboutHubSchemaResponseTransformer(data);
    return data;
};

const askSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    data.expiresAt = new Date(data.expiresAt);
    return data;
};

const askListSchemaResponseTransformer = (data: any) => {
    data.asks = data.asks.map((item: any) => askSchemaResponseTransformer(item));
    return data;
};

export const listAsksResponseTransformer = async (data: any): Promise<ListAsksResponse> => {
    data = askListSchemaResponseTransformer(data);
    return data;
};

export const getAskResponseTransformer = async (data: any): Promise<GetAskResponse> => {
    data = askSchemaResponseTransformer(data);
    return data;
};

const askResultSchemaResponseTransformer = (data: any) => {
    data.ask = askSchemaResponseTransformer(data.ask);
    return data;
};

export const decideAskResponseTransformer = async (data: any): Promise<DecideAskResponse> => {
    data = askResultSchemaResponseTransformer(data);
    return data;
};

export const answerAskValueResponseTransformer = async (data: any): Promise<AnswerAskValueResponse> => {
    data = askResultSchemaResponseTransformer(data);
    return data;
};

export const recordAskFormResponseTransformer = async (data: any): Promise<RecordAskFormResponse> => {
    data = askResultSchemaResponseTransformer(data);
    return data;
};

export const answerAskResponseTransformer = async (data: any): Promise<AnswerAskResponse> => {
    data = askSchemaResponseTransformer(data);
    return data;
};

export const confirmAskCardResponseTransformer = async (data: any): Promise<ConfirmAskCardResponse> => {
    data = askResultSchemaResponseTransformer(data);
    return data;
};

const pushDeviceSchemaResponseTransformer = (data: any) => {
    data.createdAt = new Date(data.createdAt);
    if (data.lastSentAt) {
        data.lastSentAt = new Date(data.lastSentAt);
    }
    return data;
};

const pushStateSchemaResponseTransformer = (data: any) => {
    data.devices = data.devices.map((item: any) => pushDeviceSchemaResponseTransformer(item));
    return data;
};

export const getPushStateResponseTransformer = async (data: any): Promise<GetPushStateResponse> => {
    data = pushStateSchemaResponseTransformer(data);
    return data;
};

const telegramFaultSchemaResponseTransformer = (data: any) => {
    data.at = new Date(data.at);
    return data;
};

const telegramConnectionSchemaResponseTransformer = (data: any) => {
    if (data.lastError) {
        data.lastError = telegramFaultSchemaResponseTransformer(data.lastError);
    }
    return data;
};

export const getTelegramConnectionResponseTransformer = async (data: any): Promise<GetTelegramConnectionResponse> => {
    data = telegramConnectionSchemaResponseTransformer(data);
    return data;
};

const telegramReachSchemaResponseTransformer = (data: any) => {
    if (data.blockedSince) {
        data.blockedSince = new Date(data.blockedSince);
    }
    return data;
};

export const getTelegramReachResponseTransformer = async (data: any): Promise<GetTelegramReachResponse> => {
    data = telegramReachSchemaResponseTransformer(data);
    return data;
};

const telegramCheckSchemaResponseTransformer = (data: any) => {
    if (data.webhook) {
        if (data.webhook.lastErrorAt) {
            data.webhook.lastErrorAt = new Date(data.webhook.lastErrorAt);
        }
    }
    return data;
};

export const checkTelegramResponseTransformer = async (data: any): Promise<CheckTelegramResponse> => {
    data = telegramCheckSchemaResponseTransformer(data);
    return data;
};

export const dropTelegramTokenResponseTransformer = async (data: any): Promise<DropTelegramTokenResponse> => {
    data = telegramConnectionSchemaResponseTransformer(data);
    return data;
};

export const setTelegramTokenResponseTransformer = async (data: any): Promise<SetTelegramTokenResponse> => {
    data = telegramConnectionSchemaResponseTransformer(data);
    return data;
};

export const setTelegramModeResponseTransformer = async (data: any): Promise<SetTelegramModeResponse> => {
    data = telegramConnectionSchemaResponseTransformer(data);
    return data;
};

export const reconnectTelegramResponseTransformer = async (data: any): Promise<ReconnectTelegramResponse> => {
    data = telegramConnectionSchemaResponseTransformer(data);
    return data;
};

export const setTelegramMiniAppResponseTransformer = async (data: any): Promise<SetTelegramMiniAppResponse> => {
    data = telegramConnectionSchemaResponseTransformer(data);
    return data;
};

export const setTelegramMiniAppUrlResponseTransformer = async (data: any): Promise<SetTelegramMiniAppUrlResponse> => {
    data = telegramConnectionSchemaResponseTransformer(data);
    return data;
};

const telegramStrangersSchemaResponseTransformer = (data: any) => {
    data.items = data.items.map((item: any) => {
        item.firstSeenAt = new Date(item.firstSeenAt);
        item.lastSeenAt = new Date(item.lastSeenAt);
        return item;
    });
    return data;
};

export const clearTelegramStrangersResponseTransformer = async (data: any): Promise<ClearTelegramStrangersResponse> => {
    data = telegramStrangersSchemaResponseTransformer(data);
    return data;
};

export const listTelegramStrangersResponseTransformer = async (data: any): Promise<ListTelegramStrangersResponse> => {
    data = telegramStrangersSchemaResponseTransformer(data);
    return data;
};
