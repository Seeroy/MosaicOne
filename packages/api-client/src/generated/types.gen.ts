// @ts-nocheck

export type ClientOptions = {
    baseUrl: string;
};

export type Schema0 = string | number | boolean | null | Array<Schema0> | {
    [key: string]: Schema0;
};

export type Schema1 = string | number | boolean | null | Array<Schema1> | {
    [key: string]: Schema1;
};

export type AboutHub = {
    version: string;
    repository: string;
    update: {
        state: 'current' | 'available' | 'unknown' | 'off';
        latest: HubRelease | null;
        checkedAt: Date | null;
    };
    releases: Array<HubRelease>;
};

export type Account = {
    telegramId: string;
    role: 'administrator' | 'user';
    since: Date;
    bot: boolean;
    miniApp: boolean;
};

export type AccountLimits = {
    storageMb: number;
    fileMb: number;
    jobs: number;
    backgroundTasks: number;
    concurrentRuns: number;
    runsPerHour: number;
    requestsPerMinute: number;
    botPerMinute: number;
    webPerDay: number;
    networkPerMinute: number;
    sharesGiven: number;
    shareOffersPending: number;
    shareOffersPerDay: number;
};

export type AccountLimitsInput = {
    storageMb: number;
    fileMb: number;
    jobs: number;
    backgroundTasks: number;
    concurrentRuns: number;
    runsPerHour: number;
    requestsPerMinute: number;
    botPerMinute: number;
    webPerDay: number;
    networkPerMinute: number;
    sharesGiven: number;
    shareOffersPending: number;
    shareOffersPerDay: number;
};

export type AccountProfile = {
    name: string | null;
    firstName: string | null;
    lastName: string | null;
    username: string | null;
    nameEdited: boolean;
    fromTelegram: boolean;
    syncedAt: Date | null;
    avatar: string | null;
};

export type AccountRights = {
    modules: ModulePolicy;
    ownAiKeys: boolean;
    remoteMcp: boolean;
    htmlWidgets: boolean;
    apiTokens: boolean;
    webSearch: boolean;
    imageGeneration: boolean;
    sharing: boolean;
    shared: {
        monthlyRub: number;
        monthlyTokens: number;
        models: Array<SharedModel>;
    };
    limits: AccountLimits;
};

export type AccountRightsBody = {
    rights: AccountRightsInput;
};

export type AccountRightsInput = {
    modules: ModulePolicyInput;
    ownAiKeys: boolean;
    remoteMcp: boolean;
    htmlWidgets: boolean;
    apiTokens: boolean;
    webSearch: boolean;
    imageGeneration: boolean;
    sharing: boolean;
    shared: {
        monthlyRub: number;
        monthlyTokens: number;
        models: Array<SharedModelInput>;
    };
    limits: AccountLimitsInput;
};

export type AccountStorage = {
    files: number;
    memory: number;
    moduleData: number;
    moduleState: number;
    totalBytes: number;
    quotaBytes: number | null;
};

export type AccountUsage = {
    storage: AccountStorage;
    sharedSpentTokens: number;
    jobs: number;
    backgroundTasks: number;
};

export type ActiveThemeInput = {
    id: string | null;
};

export type ActiveThemeInputInput = {
    id: string | null;
};

export type ActiveThemeStyle = {
    id: string | null;
    css: string;
};

export type AddMcpServerRequest = {
    source: {
        kind: 'registry';
        name: string;
        mode?: 'remote' | 'local';
    } | {
        kind: 'url';
        url: string;
        transport?: 'http' | 'sse';
        title?: string;
        headers?: Array<{
            name: string;
            value: string;
        }>;
    } | {
        kind: 'command';
        title: string;
        command: string;
        args?: Array<string>;
        env?: Array<{
            name: string;
            value: string;
        }>;
    };
    values?: {
        [key: string]: string;
    };
};

export type AdminAuditEntry = {
    id: string;
    adminName: string | null;
    action: string;
    category: string;
    targetUserId: string | null;
    targetName: string | null;
    resourceType: string | null;
    resourceName: string | null;
    changes: Array<{
        field: string;
        from?: unknown;
        to?: unknown;
        secret?: boolean;
    }>;
    result: 'success' | 'failed';
    error: string | null;
    createdAt: Date;
};

export type AdminAuditList = {
    entries: Array<AdminAuditEntry>;
    nextCursor: string | null;
};

export type AgentRun = {
    id: string;
    status: 'queued' | 'running' | 'awaiting_confirmation' | 'completed' | 'failed' | 'stopped' | 'interrupted';
    steps: number;
    errorCode: string | null;
    errorParams: {
        [key: string]: string | number | boolean;
    } | null;
    errorDetail: string | null;
    toolCalls: Array<ToolCall>;
};

export type AgentSkill = {
    id: string;
    name: string;
    description: string;
    license: string | null;
    source: {
        kind: 'catalog';
        catalog: 'anthropics' | 'huggingface' | 'vercel';
        name: string;
    } | {
        kind: 'url';
        url: string;
    } | {
        kind: 'upload';
        filename: string;
    };
    enabled: boolean;
    fields: Array<{
        name: string;
        description: string;
        filled: boolean;
    }>;
    files: Array<{
        path: string;
        size: number;
    }>;
    installedAt: Date;
    updatedAt: Date;
};

export type AiBalanceList = {
    balances: Array<{
        providerId: string;
        name: string;
        available: boolean | null;
        lines: Array<string>;
        errorCode: string | null;
    }>;
};

export type AiModelList = {
    models: Array<AiModelOption>;
    fetchedAt: Date | null;
    errorCode: string | null;
};

export type AiModelOption = {
    vision: boolean;
    search: boolean;
    pdf: boolean;
    audio: boolean;
    tools: boolean | null;
    reasoning: boolean | null;
    contextTokens: number | null;
    id: string;
    stt: boolean;
    fits: Array<'chat' | 'fast' | 'search' | 'vision' | 'voice' | 'image' | 'tts'>;
};

export type AiProvider = {
    id: string;
    kind: string;
    name: string;
    available: boolean;
    baseUrl: string;
    options: {
        [key: string]: boolean;
    };
    params: {
        [key: string]: string;
    };
    shared: boolean;
    privateAddress: boolean;
    requestsPerMinute: number | null;
    maxConcurrent: number | null;
    modelCount: number;
    modelsFetchedAt: Date | null;
    modelsErrorCode: string | null;
    keyUnverified: boolean;
    createdAt: Date;
};

export type AiProviderKind = {
    kind: string;
    label: string;
    baseUrl: string | null;
    editableUrl: boolean;
    keysUrl: string | null;
    options: Array<{
        key: string;
        label: string;
        hint: string;
    }>;
    params: Array<{
        key: string;
        label: string;
        hint: string;
    }>;
    group: 'russia' | 'abroad' | 'local' | 'custom' | 'other';
    keyOptional: boolean;
    privateAddress: boolean;
    source: string;
    thinkingLevels: Array<ThinkingLevel>;
    unservedRoles: Array<'chat' | 'fast' | 'search' | 'vision' | 'voice' | 'image' | 'tts'>;
};

export type AiProviderKindList = {
    kinds: Array<AiProviderKind>;
};

export type AiProviderLimitsBody = {
    requestsPerMinute?: number | null;
    maxConcurrent?: number | null;
};

export type AiProviderList = {
    providers: Array<AiProvider>;
};

export type AiRole = {
    role: 'chat' | 'fast' | 'search' | 'vision' | 'voice' | 'image' | 'tts';
    providerId: string;
    providerName: string;
    shared: boolean;
    model: string;
    detected: {
        vision: boolean;
        search: boolean;
        pdf: boolean;
        audio: boolean;
        tools: boolean | null;
        reasoning: boolean | null;
        contextTokens: number | null;
    };
    overrides: {
        vision: boolean | null;
        search: boolean | null;
        pdf: boolean | null;
        audio: boolean | null;
        tools: boolean | null;
        reasoning: boolean | null;
        contextTokens: number | null;
    };
    effective: {
        vision: boolean;
        search: boolean;
        pdf: boolean;
        audio: boolean;
        tools: boolean;
        reasoning: boolean | null;
        contextTokens: number | null;
    };
    fallbacks: Array<{
        providerId: string;
        model: string;
        providerName: string;
    }>;
    thinking: ThinkingLevel | null;
    dailyLimit: number | null;
    prices: {
        inputPerM: number | null;
        cachedPerM: number | null;
        outputPerM: number | null;
        perMinute: number | null;
        currency: 'USD' | 'RUB';
    };
    listedPrices: {
        inputPerM: number | null;
        outputPerM: number | null;
        perMinute: number | null;
        currency: 'USD' | 'RUB';
        asOf: string | null;
    } | null;
};

export type AiRoleList = {
    roles: Array<AiRole>;
};

export type AiShared = {
    monthlyRub: number | null;
    spentRub: number;
    offers: Array<{
        role: 'chat' | 'fast' | 'search' | 'vision' | 'voice' | 'image' | 'tts';
        providerId: string;
        providerName: string;
        model: string;
    }>;
};

export type AiStatus = {
    enabled: boolean;
    reason: 'disabled' | 'not_configured' | 'limit_day' | 'limit_period' | 'limit_shared' | null;
};

export type AiSwitchBody = {
    enabled: boolean;
};

export type AnswerQuestionBody = {
    choices?: Array<string>;
    text?: string;
};

export type ApiToken = {
    id: string;
    name: string;
    prefix: string;
    permissions: {
        [key: string]: 'read' | 'write';
    };
    modules: Array<string>;
    mcp: boolean;
    expiresAt: Date | null;
    lastUsedAt: Date | null;
    lastIp: string | null;
    createdAt: Date;
};

export type ApiTokenList = {
    tokens: Array<ApiToken>;
};

export type ApiTokenSectionList = {
    sections: Array<{
        id: 'modules' | 'chats' | 'memory' | 'artifacts' | 'calendar' | 'jobs' | 'notifications' | 'journal' | 'usage' | 'ai' | 'settings';
        levels: Array<'read' | 'write'>;
        dangerous: Array<'read' | 'write'>;
        allModulesOnly: boolean;
        requires: Array<{
            level: 'read' | 'write';
            needs: Array<{
                section: 'modules' | 'chats' | 'memory' | 'artifacts' | 'calendar' | 'jobs' | 'notifications' | 'journal' | 'usage' | 'ai' | 'settings';
                level: 'read' | 'write';
            }>;
        }>;
    }>;
};

export type Artifact = {
    id: string;
    kind: 'document' | 'html' | 'code' | 'table' | 'diagram' | 'image' | 'audio' | 'pdf' | 'file';
    title: string;
    mime: string;
    language: string | null;
    source: 'owner' | 'agent' | 'job' | 'module';
    sourceRef: string | null;
    conversationId: string | null;
    messageId: string | null;
    jobRunId: string | null;
    moduleId: string | null;
    tags: Array<string>;
    pinned: boolean;
    version: number;
    size: number;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
};

export type ArtifactDetail = {
    artifact: Artifact;
    version: ArtifactVersion;
    text: string | null;
};

export type ArtifactList = {
    items: Array<ArtifactListItem>;
    total: number;
};

export type ArtifactListItem = {
    id: string;
    kind: 'document' | 'html' | 'code' | 'table' | 'diagram' | 'image' | 'audio' | 'pdf' | 'file';
    title: string;
    mime: string;
    language: string | null;
    source: 'owner' | 'agent' | 'job' | 'module';
    sourceRef: string | null;
    conversationId: string | null;
    messageId: string | null;
    jobRunId: string | null;
    moduleId: string | null;
    tags: Array<string>;
    pinned: boolean;
    version: number;
    size: number;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    snippet: string | null;
};

export type ArtifactOrigins = {
    modules: Array<string>;
    chats: Array<{
        id: string;
        kind: 'main' | 'chat';
        title: string | null;
    }>;
};

export type ArtifactRef = {
    id: string;
    title: string;
    kind: 'document' | 'html' | 'code' | 'table' | 'diagram' | 'image' | 'audio' | 'pdf' | 'file';
    version: number;
};

export type ArtifactsAffected = {
    affected: number;
};

export type ArtifactUsage = {
    usedBytes: number;
    accountBytes: number;
    quotaBytes: number;
    artifacts: number;
    trashed: number;
};

export type ArtifactVersion = {
    id: string;
    n: number;
    size: number;
    sha256: string;
    createdBy: string;
    note: string;
    createdAt: Date;
};

export type ArtifactVersionList = {
    versions: Array<ArtifactVersion>;
};

export type Ask = {
    id: string;
    kind: 'follow_up' | 'missing' | 'evening' | 'hint';
    status: 'open' | 'working' | 'ready' | 'done' | 'declined' | 'muted' | 'expired';
    title: string;
    body: string;
    module: {
        slug: string;
        name: {
            ru: string;
            en: string;
        };
        tileColor: string;
    } | null;
    createdAt: Date;
    expiresAt: Date;
    error: string | null;
    link: string | null;
    answer: {
        type: 'text' | 'number' | 'date';
        choices: Array<{
            label: string;
            value: string;
        }>;
    } | null;
    forms: Array<AskForm>;
    card: Array<AskCardItem>;
    filled: Array<string>;
    acceptable: boolean;
    typed: boolean;
};

export type AskAnswer = {
    text: string;
};

export type AskCardItem = {
    key: string;
    title: string;
    module: {
        slug: string;
        name: {
            ru: string;
            en: string;
        };
        tileColor: string;
    } | null;
    fields: Array<{
        name: string;
        label: string;
        kind: 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'date' | 'time' | 'datetime' | 'tags';
        value?: string | number | boolean | Array<string>;
        required?: boolean;
        nullable?: boolean;
        options?: Array<{
            value: string;
            label: string;
        }>;
        hint?: string;
    }>;
    state: 'waiting' | 'saved' | 'failed';
    error: string | null;
    draftId: string | null;
};

export type AskConfirm = {
    items: Array<{
        key: string;
        values: {
            [key: string]: string | number | boolean | Array<string>;
        };
    }>;
};

export type AskDecision = {
    decision: 'yes' | 'no' | 'never';
};

export type AskForm = {
    intake: string;
    title: string;
    question: string | null;
    module: {
        slug: string;
        name: {
            ru: string;
            en: string;
        };
        tileColor: string;
    };
    fields: Array<{
        name: string;
        label: string;
        kind: 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'date' | 'time' | 'datetime' | 'tags';
        value?: string | number | boolean | Array<string>;
        required?: boolean;
        nullable?: boolean;
        options?: Array<{
            value: string;
            label: string;
        }>;
        hint?: string;
    }>;
};

export type AskList = {
    asks: Array<Ask>;
};

export type AskRecord = {
    intake: string;
    values: {
        [key: string]: string | number | boolean | Array<string>;
    };
};

export type AskResult = {
    ask: Ask;
    draftId: string | null;
};

export type AskSettings = {
    enabled: boolean;
    followUps: boolean;
    missing: boolean;
    hints: boolean;
    evening: boolean;
    eveningTime: string;
    dailyLimit: number;
    mutedModules: Array<string>;
    mutedKeys: Array<string>;
    modules: Array<{
        slug: string;
        name: {
            ru: string;
            en: string;
        };
        tileColor: string;
    }>;
    muted: Array<{
        key: string;
        title: string;
    }>;
};

export type AskSettingsBody = {
    enabled: boolean;
    followUps: boolean;
    missing: boolean;
    hints: boolean;
    evening: boolean;
    eveningTime: string;
    dailyLimit: number;
    mutedModules: Array<string>;
    mutedKeys: Array<string>;
};

export type AskValue = {
    value: string;
};

export type Attachment = {
    id: string;
    name: string;
    mime: string;
    size: number;
    class: 'image' | 'pdf' | 'docx' | 'xlsx' | 'csv' | 'text' | 'audio' | 'other';
};

export type AuditEntry = {
    id: string;
    action: string;
    category: string;
    source: string;
    actor: string;
    moduleId: string | null;
    resourceType: string | null;
    resourceId: string | null;
    resourceName: string | null;
    changes: Array<{
        field: string;
        from?: unknown;
        to?: unknown;
        secret?: boolean;
    }>;
    details?: unknown;
    result: 'success' | 'failed';
    error: string | null;
    ip: string | null;
    agentRunId: string | null;
    createdAt: Date;
};

export type AuditExport = {
    filename: string;
    contentType: string;
    content: string;
};

export type AuditExportRequest = {
    category?: string;
    source?: 'web' | 'miniapp' | 'telegram' | 'agent' | 'automation' | 'module' | 'mcp' | 'api' | 'system';
    moduleId?: string;
    result?: 'success' | 'failed';
    q?: string;
    from?: Date;
    to?: Date;
    performer?: 'owner' | 'agent' | 'system';
    format: 'csv' | 'json';
};

export type AuditList = {
    entries: Array<AuditEntry>;
    nextCursor: string | null;
    categories: Array<string>;
    performers: {
        all: number;
        owner: number;
        agent: number;
        system: number;
    };
    total: number;
};

export type AuditStorage = {
    retentionDays: number;
    defaultDays: number;
    chosen: boolean;
    entries: number;
    oldestAt: Date | null;
};

export type AuditStorageUpdate = {
    retentionDays: number | null;
};

export type Automation = {
    id: string;
    source: string;
    key: string;
    title: string;
    rrule: string | null;
    time: string | null;
    timeZone: string;
    paused: boolean;
    skipHolidays: boolean | null;
    nextFireAt: Date | null;
    lastFiredAt: Date | null;
    editable: boolean;
    runnable: boolean;
};

export type AutomationList = {
    automations: Array<Automation>;
};

export type AutomationLogEntry = {
    id: string;
    source: string;
    key: string;
    title: string;
    trigger: 'schedule' | 'manual';
    status: 'running' | 'completed' | 'failed' | 'skipped';
    reason: string | null;
    error: string | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    createdAt: Date;
};

export type AutomationLogList = {
    runs: Array<AutomationLogEntry>;
    nextCursor: string | null;
};

export type AutomationPatch = {
    paused?: boolean;
    skipHolidays?: boolean;
    time?: string;
};

export type AutomationRun = {
    status: 'started';
    module: string;
    key: string;
};

export type AvailableUpdates = {
    hub: string | null;
    modules: number;
};

export type BackgroundTask = {
    id: string;
    conversationId: string;
    title: string;
    goal: string;
    doneWhen: string;
    status: 'active' | 'paused' | 'done' | 'stopped';
    reason: 'owner' | 'decision' | 'no_progress' | 'failures' | 'ai_unavailable' | 'budget' | 'time' | 'runs' | null;
    confirmation: ConfirmationLevel;
    budgetRub: number;
    spentRub: number;
    unpriced: boolean;
    timeLimitMinutes: number;
    deadlineAt: Date;
    maxRuns: number;
    runs: number;
    reportEveryMinutes: number;
    stepsDone: number;
    stepsTotal: number;
    summary: string;
    working: boolean;
    waiting: number;
    createdAt: Date;
    finishedAt: Date | null;
};

export type BackgroundTaskDetail = {
    id: string;
    conversationId: string;
    title: string;
    goal: string;
    doneWhen: string;
    status: 'active' | 'paused' | 'done' | 'stopped';
    reason: 'owner' | 'decision' | 'no_progress' | 'failures' | 'ai_unavailable' | 'budget' | 'time' | 'runs' | null;
    confirmation: ConfirmationLevel;
    budgetRub: number;
    spentRub: number;
    unpriced: boolean;
    timeLimitMinutes: number;
    deadlineAt: Date;
    maxRuns: number;
    runs: number;
    reportEveryMinutes: number;
    stepsDone: number;
    stepsTotal: number;
    summary: string;
    working: boolean;
    waiting: number;
    createdAt: Date;
    finishedAt: Date | null;
    notes: string;
    plan: Array<{
        text: string;
        action: 'read' | 'write' | 'delete';
        status: 'pending' | 'in_progress' | 'done' | 'skipped';
    }>;
    writes: Array<{
        id: string;
        name: string;
        title: string;
        status: 'pending' | 'ok' | 'error' | 'declined' | 'expired' | 'undone';
        undoable: boolean;
        withoutCard: boolean;
        createdAt: Date;
    }>;
};

export type BackgroundTaskLevel = {
    level: ConfirmationLevel;
};

export type BackgroundTaskList = {
    tasks: Array<BackgroundTask>;
};

export type Budget = {
    period: 'month' | 'rolling30';
    dailyRub: number | null;
    periodRub: number | null;
    runRub: number | null;
};

export type BudgetInput = {
    period: 'month' | 'rolling30';
    dailyRub: number | null;
    periodRub: number | null;
    runRub: number | null;
};

export type BuiltinSource = {
    id: string;
    label: string;
};

export type BulkArtifactsBody = {
    action: 'trash';
    ids: Array<string>;
} | {
    action: 'restore';
    ids: Array<string>;
} | {
    action: 'purge';
    ids: Array<string>;
} | {
    action: 'pin';
    ids: Array<string>;
} | {
    action: 'unpin';
    ids: Array<string>;
} | {
    action: 'tag';
    ids: Array<string>;
    add?: Array<string>;
    remove?: Array<string>;
};

export type Calendar = {
    id: string;
    name: string;
    color: string;
    isDefault: boolean;
};

export type CalendarEvent = {
    id: string;
    calendarId: string;
    title: string;
    notes: string;
    location: string;
    allDay: boolean;
    start: string;
    end: string;
    timeZone: string;
    rrule: string | null;
    busy: boolean;
    reminders: Array<number>;
    ref: {
        type: string;
        id: string;
    } | null;
    exceptions: Array<{
        originalLocal: string;
        kind: 'cancelled' | 'modified';
    }>;
    createdAt: Date;
};

export type CalendarLayer = {
    key: string;
    module: string;
    moduleName: {
        ru: string;
        en: string;
    };
    title: string;
    color: string;
    movable: boolean;
    resizable: boolean;
    completable: boolean;
    hatched: boolean;
};

export type CalendarLayerChange = {
    itemId: string;
    kind: 'move' | 'resize';
    allDay: boolean;
    start: string | string;
    end: string | string;
};

export type CalendarLayerCompletion = {
    itemId: string;
    done: boolean;
};

export type CalendarLayerItem = {
    layer: string;
    id: string;
    title: string;
    start: string;
    end: string;
    allDay: boolean;
    done?: boolean;
    movable?: boolean;
    ref?: {
        type: string;
        id: string;
    };
    actions?: Array<{
        label: string;
        tool: string;
        input?: {
            [key: string]: Schema0;
        };
    }>;
    link?: string;
};

export type CalendarLayerItems = {
    timeZone: string;
    items: Array<CalendarLayerItem>;
    failed: Array<string>;
};

export type CalendarLayerList = {
    layers: Array<CalendarLayer>;
};

export type CalendarList = {
    calendars: Array<Calendar>;
};

export type CalendarOccurrence = {
    key: string;
    eventId: string;
    calendarId: string;
    title: string;
    notes: string;
    location: string;
    allDay: boolean;
    start: string;
    end: string;
    timeZone: string;
    startsAt: Date;
    endsAt: Date;
    recurring: boolean;
    recurrenceId: string | null;
    modified: boolean;
    busy: boolean;
    reminders: Array<number>;
    ref: {
        type: string;
        id: string;
    } | null;
};

export type CalendarOccurrenceList = {
    timeZone: string;
    events: Array<CalendarOccurrence>;
};

export type CalendarSettings = {
    defaultViewDesktop?: 'day' | 'threeDays' | 'week' | 'month' | 'schedule' | 'year';
    defaultViewMobile?: 'day' | 'threeDays' | 'week' | 'month' | 'schedule' | 'year';
    weekStart?: 0 | 1 | 6;
    showWeekends?: boolean;
    dayStartHour?: number;
    dayEndHour?: number;
    density?: 'compact' | 'normal' | 'comfortable';
    weekNumbers?: boolean;
    hour24?: boolean;
    secondTimeZone?: string | null;
    snapMinutes?: 5 | 10 | 15 | 30;
    defaultDurationMinutes?: number;
    defaultReminderMinutes?: number | null;
    hiddenCalendars?: Array<string>;
    hiddenLayers?: Array<string>;
};

export type CalendarSettingsView = {
    timeZone: string;
    settings: {
        defaultViewDesktop: 'day' | 'threeDays' | 'week' | 'month' | 'schedule' | 'year';
        defaultViewMobile: 'day' | 'threeDays' | 'week' | 'month' | 'schedule' | 'year';
        weekStart: 0 | 1 | 6;
        showWeekends: boolean;
        dayStartHour: number;
        dayEndHour: number;
        density: 'compact' | 'normal' | 'comfortable';
        weekNumbers: boolean;
        hour24: boolean;
        secondTimeZone: string | null;
        snapMinutes: 5 | 10 | 15 | 30;
        defaultDurationMinutes: number;
        defaultReminderMinutes: number | null;
        hiddenCalendars: Array<string>;
        hiddenLayers: Array<string>;
    };
};

export type Capture = {
    item: CaptureItem;
    text: string;
    at?: string;
    channel?: 'web' | 'miniapp';
};

export type CaptureItem = 'note' | 'task' | 'reminder';

export type CaptureOptions = {
    /**
     * The kinds whose module is installed and on
     */
    items: Array<CaptureItem>;
};

export type CaptureResult = {
    kind: 'saved';
    item: CaptureItem;
    toolCallId: string;
    title: string;
    /**
     * A day or a moment on the owner's wall clock
     */
    when: string | null;
} | {
    kind: 'needs_date';
    title: string;
};

export type CatalogModule = {
    moduleId: string;
    slug: string;
    name: {
        ru: string;
        en: string;
    };
    description: {
        ru: string;
        en: string;
    };
    version: string;
    author: string;
    license: string;
    tile: {
        color: string;
        icon: string;
    };
    size: number;
    source: string | null;
    changelog: Array<{
        version: string;
        date: string;
        notes: {
            ru: Array<string>;
            en: Array<string>;
        };
    }>;
    needs: Array<string>;
    installedVersion: string | null;
    state: 'new' | 'current' | 'update' | 'incompatible';
};

export type CatalogPackage = {
    archiveBase64: string;
};

export type ChangeMcpServerRequest = {
    enabled?: boolean;
    askBeforeWrite?: boolean;
    title?: string;
    values?: {
        [key: string]: string | null;
    };
};

export type ChangeSkillRequest = {
    enabled?: boolean;
    values?: {
        [key: string]: string | null;
    };
};

export type ChatContext = {
    measured: boolean;
    model: string | null;
    limitTokens: number;
    limitKnown: boolean;
    usedTokens: number;
    blocks: {
        core: number;
        memory: number;
        project: number;
        modules: number;
        tools: number;
        summary: number;
        history: number;
        message: number;
    };
    summarized: boolean;
    nextCostUsd: number | null;
    nextCostRub: number | null;
    inputPerMUsd: number | null;
    rubPerUsd: number | null;
};

export type ChatExport = {
    fileName: string;
    markdown: string;
};

export type ChatSearch = {
    results: Array<{
        conversation: Conversation;
        messageId: string | null;
        snippet: string | null;
    }>;
};

export type ChatText = {
    size: 'small' | 'medium' | 'large' | 'xlarge' | 'xxlarge';
};

export type ChatTextInput = {
    size: 'small' | 'medium' | 'large' | 'xlarge' | 'xxlarge';
};

export type ConfirmationBody = {
    level: ConfirmationLevel;
};

export type ConfirmationLevel = 'ask' | 'auto' | 'auto_plus';

export type ConfirmationSettings = {
    askBeforeWrite: boolean;
    planApproval: 'soft' | 'always';
};

export type ConfirmationSettingsBody = {
    askBeforeWrite?: boolean;
    planApproval?: 'soft' | 'always';
};

export type ContinuedPart = {
    partId: string | null;
    moved: boolean;
};

export type ContinuePartBody = {
    messageId: string;
};

export type Conversation = {
    id: string;
    kind: 'main' | 'chat';
    mode: 'hub' | 'memory' | 'clean';
    title: string | null;
    model: ModelChoice | null;
    thinking: ThinkingLevel | null;
    webSearch: boolean;
    confirmation: ConfirmationLevel;
    pinned: boolean;
    archived: boolean;
    updatedAt: Date;
    project: ConversationProject | null;
};

export type ConversationList = {
    conversations: Array<ConversationListItem>;
};

export type ConversationListItem = {
    id: string;
    kind: 'main' | 'chat';
    mode: 'hub' | 'memory' | 'clean';
    title: string | null;
    model: ModelChoice | null;
    thinking: ThinkingLevel | null;
    webSearch: boolean;
    confirmation: ConfirmationLevel;
    pinned: boolean;
    archived: boolean;
    updatedAt: Date;
    project: ConversationProject | null;
    preview: string | null;
    failed: boolean;
    unread: boolean;
};

export type ConversationPartSettings = {
    newPartAfterHours: number | null;
};

export type ConversationPartSettingsInput = {
    newPartAfterHours: number | null;
};

export type ConversationPlan = {
    steps: Array<{
        text: string;
        action: 'read' | 'write' | 'delete';
        status: 'pending' | 'in_progress' | 'done' | 'skipped';
    }> | null;
};

export type ConversationProject = {
    id: string;
    title: string;
    model: ModelChoice | null;
};

export type ConversationTalk = {
    currentPartId: string | null;
    parts: Array<{
        id: string | null;
        startedAt: Date;
    }>;
};

export type CreateAiProviderBody = {
    kind: string;
    name: string;
    baseUrl?: string;
    apiKey?: string;
    options?: {
        [key: string]: boolean;
    };
    params?: {
        [key: string]: string;
    };
    allowPrivateAddress?: boolean;
};

export type CreateApiToken = {
    name: string;
    permissions: {
        [key: string]: 'read' | 'write';
    };
    modules?: Array<string>;
    mcp?: boolean;
    expiresInDays?: number | null;
};

export type CreateArtifactBody = {
    kind?: 'document' | 'html' | 'code' | 'table' | 'diagram' | 'image' | 'audio' | 'pdf' | 'file';
    title: string;
    content?: string;
    contentBase64?: string;
    mime?: string;
    fileName?: string;
    language?: string;
    tags?: Array<string>;
};

export type CreateBackgroundTask = {
    title?: string;
    goal: string;
    doneWhen: string;
    budgetRub: number;
    timeLimitMinutes: number;
    maxRuns?: number;
    reportEveryMinutes?: number;
    steps?: Array<string>;
    conversationId: string;
};

export type CreateCalendar = {
    name: string;
    color?: 'amber' | 'rose' | 'orange' | 'lime' | 'emerald' | 'teal' | 'sky' | 'indigo' | 'violet' | 'slate';
    isDefault?: boolean;
};

export type CreateCalendarEvent = {
    calendarId?: string;
    title: string;
    notes?: string;
    location?: string;
    allDay?: boolean;
    start: string;
    end: string;
    timeZone?: string;
    rrule?: string | null;
    busy?: boolean;
    reminders?: Array<number>;
    ref?: {
        type: string;
        id: string;
    } | null;
};

export type CreateConversationBody = {
    mode?: 'hub' | 'memory' | 'clean';
    title?: string;
    projectId?: string;
};

export type CreatedApiToken = {
    token: ApiToken;
    secret: string;
};

export type CreatedInvite = {
    invite: Invite;
    botLink: string;
    miniAppLink: string | null;
};

export type CreatedLink = {
    linkId: string;
    created: boolean;
};

export type CreateInviteBody = {
    label?: string;
    maxUses?: number;
    expiresInDays?: number;
    profileId?: string | null;
};

export type CreateJob = {
    title: string;
    instruction: string;
    rrule: string;
    time: string;
    skipHolidays?: boolean;
    timeZone?: string;
    modelRole?: 'chat' | 'fast';
    sources?: Array<string>;
    delivery?: 'main' | 'chat';
    format?: 'auto' | 'digest' | 'text' | 'file';
    runBudgetRub?: number | null;
    monthBudgetRub?: number | null;
};

export type CreateLinkBody = {
    from: RecordRef;
    to: RecordRef;
};

export type CreateProjectBody = {
    title: string;
    instruction?: string;
    mode?: 'hub' | 'memory' | 'clean';
};

export type CreateSharedCalendarEvent = {
    calendarId?: string;
    title: string;
    notes?: string;
    location?: string;
    allDay?: boolean;
    start: string;
    end: string;
    timeZone?: string;
    rrule?: string | null;
    busy?: boolean;
    reminders?: Array<number>;
    ref?: {
        type: string;
        id: string;
    } | null;
};

export type CreateWebSourceBody = {
    slug: string;
    title: string;
    url: string;
};

export type CurrentSession = {
    userId: string;
    sessionId: string;
};

export type DataDeleted = {
    deleted: {
        [key: string]: number;
    };
};

export type DataExport = {
    id: string;
    status: 'queued' | 'running' | 'ready' | 'failed' | 'expired';
    bytes: number | null;
    createdAt: Date;
    expiresAt: Date | null;
};

export type DataExportList = {
    exports: Array<DataExport>;
};

export type DeleteAccountRequest = {
    confirm: string;
};

export type DeletedAccount = {
    deleted: {
        [key: string]: number;
    };
};

export type DeleteDataRequest = {
    scope: 'all' | 'module' | 'period';
    module?: string;
    before?: Date;
    confirm: string;
};

export type DeleteOwnAccountRequest = {
    confirm: string;
};

export type EncryptionKey = {
    name: string;
    value: string;
};

export type EndedSessions = {
    ended: number;
};

export type ExtensionJournal = {
    calls: Array<{
        id: string;
        tool: string;
        status: string;
        input: string;
        error: string | null;
        createdAt: Date;
    }>;
};

export type ExtensionList = {
    skills: Array<AgentSkill>;
    servers: Array<McpServer>;
};

export type FieldError = {
    path: string;
    message: string;
};

export type FontList = {
    fonts: Array<{
        family: string;
        category: string;
    }>;
};

export type GivenShare = {
    id: string;
    space: string;
    kind: string;
    resourceId: string;
    title: string | null;
    kindTitle: {
        ru: string;
        en: string;
    };
    level: 'read' | 'write';
    state: 'offered' | 'active';
    assistant: boolean;
    createdAt: Date;
    acceptedAt: Date | null;
    recipient: SharePerson;
    notifyOwner: boolean;
};

export type GivenShares = {
    items: Array<GivenShare>;
};

export type HomeBoard = {
    wide: Array<HomePlacement>;
    phone: Array<HomePlacement>;
    standard: {
        wide: boolean;
        phone: boolean;
    };
    own: Array<HomeOwnWidgetView>;
    built: Array<HomeBuiltWidget>;
    pages: Array<HomePageWidget>;
    core: Array<HomeCoreWidget>;
};

export type HomeBuiltWidget = {
    id: string;
    title: string;
    everyMinutes: number;
    sources: Array<{
        as: string;
        tool: string;
        input: {
            [key: string]: Schema1;
        };
    }>;
    blocks: Array<{
        type: 'number';
        label: string;
        value: {
            op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
            of: Array<number | {
                op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
                of: Array<number | {
                    from: string;
                    agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                    field?: string;
                    join?: {
                        from: string;
                        on: string;
                        equals: string;
                        as: string;
                    };
                    where?: Array<{
                        field: string;
                        op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                        value?: string | number | boolean | null | {
                            $date: 'today' | 'weekStart' | 'monthStart';
                            days?: number;
                        };
                    }>;
                    divideBy?: number;
                }>;
            } | {
                from: string;
                agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                field?: string;
                join?: {
                    from: string;
                    on: string;
                    equals: string;
                    as: string;
                };
                where?: Array<{
                    field: string;
                    op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                    value?: string | number | boolean | null | {
                        $date: 'today' | 'weekStart' | 'monthStart';
                        days?: number;
                    };
                }>;
                divideBy?: number;
            }>;
        } | {
            from: string;
            agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
            field?: string;
            join?: {
                from: string;
                on: string;
                equals: string;
                as: string;
            };
            where?: Array<{
                field: string;
                op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                value?: string | number | boolean | null | {
                    $date: 'today' | 'weekStart' | 'monthStart';
                    days?: number;
                };
            }>;
            divideBy?: number;
        };
        unit?: string;
    } | {
        type: 'progress';
        label: string;
        value: {
            op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
            of: Array<number | {
                op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
                of: Array<number | {
                    from: string;
                    agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                    field?: string;
                    join?: {
                        from: string;
                        on: string;
                        equals: string;
                        as: string;
                    };
                    where?: Array<{
                        field: string;
                        op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                        value?: string | number | boolean | null | {
                            $date: 'today' | 'weekStart' | 'monthStart';
                            days?: number;
                        };
                    }>;
                    divideBy?: number;
                }>;
            } | {
                from: string;
                agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                field?: string;
                join?: {
                    from: string;
                    on: string;
                    equals: string;
                    as: string;
                };
                where?: Array<{
                    field: string;
                    op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                    value?: string | number | boolean | null | {
                        $date: 'today' | 'weekStart' | 'monthStart';
                        days?: number;
                    };
                }>;
                divideBy?: number;
            }>;
        } | {
            from: string;
            agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
            field?: string;
            join?: {
                from: string;
                on: string;
                equals: string;
                as: string;
            };
            where?: Array<{
                field: string;
                op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                value?: string | number | boolean | null | {
                    $date: 'today' | 'weekStart' | 'monthStart';
                    days?: number;
                };
            }>;
            divideBy?: number;
        };
        max: number | {
            op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
            of: Array<number | {
                op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
                of: Array<number | {
                    from: string;
                    agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                    field?: string;
                    join?: {
                        from: string;
                        on: string;
                        equals: string;
                        as: string;
                    };
                    where?: Array<{
                        field: string;
                        op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                        value?: string | number | boolean | null | {
                            $date: 'today' | 'weekStart' | 'monthStart';
                            days?: number;
                        };
                    }>;
                    divideBy?: number;
                }>;
            } | {
                from: string;
                agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                field?: string;
                join?: {
                    from: string;
                    on: string;
                    equals: string;
                    as: string;
                };
                where?: Array<{
                    field: string;
                    op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                    value?: string | number | boolean | null | {
                        $date: 'today' | 'weekStart' | 'monthStart';
                        days?: number;
                    };
                }>;
                divideBy?: number;
            }>;
        } | {
            from: string;
            agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
            field?: string;
            join?: {
                from: string;
                on: string;
                equals: string;
                as: string;
            };
            where?: Array<{
                field: string;
                op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                value?: string | number | boolean | null | {
                    $date: 'today' | 'weekStart' | 'monthStart';
                    days?: number;
                };
            }>;
            divideBy?: number;
        };
    } | {
        type: 'list';
        label?: string;
        from: string;
        join?: {
            from: string;
            on: string;
            equals: string;
            as: string;
        };
        title: string;
        meta?: string;
        note?: string;
        where?: Array<{
            field: string;
            op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
            value?: string | number | boolean | null | {
                $date: 'today' | 'weekStart' | 'monthStart';
                days?: number;
            };
        }>;
        sort?: {
            by: string;
            desc?: boolean;
        };
        limit?: number;
        empty?: string;
    } | {
        type: 'chart';
        kind: 'bar' | 'line' | 'area' | 'sparkline';
        label?: string;
        from: string;
        join?: {
            from: string;
            on: string;
            equals: string;
            as: string;
        };
        name: string;
        field?: string;
        agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
        where?: Array<{
            field: string;
            op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
            value?: string | number | boolean | null | {
                $date: 'today' | 'weekStart' | 'monthStart';
                days?: number;
            };
        }>;
        sort?: {
            by: string;
            desc?: boolean;
        };
        limit?: number;
        divideBy?: number;
        unit?: string;
        empty?: string;
    } | {
        type: 'text';
        text: string;
    }>;
};

export type HomeBuiltWidgetInput = {
    id: string;
    title: string;
    everyMinutes: number;
    sources: Array<{
        as: string;
        tool: string;
        input: {
            [key: string]: Schema1;
        };
    }>;
    blocks: Array<{
        type: 'number';
        label: string;
        value: {
            op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
            of: Array<number | {
                op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
                of: Array<number | {
                    from: string;
                    agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                    field?: string;
                    join?: {
                        from: string;
                        on: string;
                        equals: string;
                        as: string;
                    };
                    where?: Array<{
                        field: string;
                        op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                        value?: string | number | boolean | null | {
                            $date: 'today' | 'weekStart' | 'monthStart';
                            days?: number;
                        };
                    }>;
                    divideBy?: number;
                }>;
            } | {
                from: string;
                agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                field?: string;
                join?: {
                    from: string;
                    on: string;
                    equals: string;
                    as: string;
                };
                where?: Array<{
                    field: string;
                    op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                    value?: string | number | boolean | null | {
                        $date: 'today' | 'weekStart' | 'monthStart';
                        days?: number;
                    };
                }>;
                divideBy?: number;
            }>;
        } | {
            from: string;
            agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
            field?: string;
            join?: {
                from: string;
                on: string;
                equals: string;
                as: string;
            };
            where?: Array<{
                field: string;
                op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                value?: string | number | boolean | null | {
                    $date: 'today' | 'weekStart' | 'monthStart';
                    days?: number;
                };
            }>;
            divideBy?: number;
        };
        unit?: string;
    } | {
        type: 'progress';
        label: string;
        value: {
            op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
            of: Array<number | {
                op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
                of: Array<number | {
                    from: string;
                    agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                    field?: string;
                    join?: {
                        from: string;
                        on: string;
                        equals: string;
                        as: string;
                    };
                    where?: Array<{
                        field: string;
                        op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                        value?: string | number | boolean | null | {
                            $date: 'today' | 'weekStart' | 'monthStart';
                            days?: number;
                        };
                    }>;
                    divideBy?: number;
                }>;
            } | {
                from: string;
                agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                field?: string;
                join?: {
                    from: string;
                    on: string;
                    equals: string;
                    as: string;
                };
                where?: Array<{
                    field: string;
                    op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                    value?: string | number | boolean | null | {
                        $date: 'today' | 'weekStart' | 'monthStart';
                        days?: number;
                    };
                }>;
                divideBy?: number;
            }>;
        } | {
            from: string;
            agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
            field?: string;
            join?: {
                from: string;
                on: string;
                equals: string;
                as: string;
            };
            where?: Array<{
                field: string;
                op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                value?: string | number | boolean | null | {
                    $date: 'today' | 'weekStart' | 'monthStart';
                    days?: number;
                };
            }>;
            divideBy?: number;
        };
        max: number | {
            op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
            of: Array<number | {
                op: 'add' | 'subtract' | 'multiply' | 'divide' | 'percent';
                of: Array<number | {
                    from: string;
                    agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                    field?: string;
                    join?: {
                        from: string;
                        on: string;
                        equals: string;
                        as: string;
                    };
                    where?: Array<{
                        field: string;
                        op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                        value?: string | number | boolean | null | {
                            $date: 'today' | 'weekStart' | 'monthStart';
                            days?: number;
                        };
                    }>;
                    divideBy?: number;
                }>;
            } | {
                from: string;
                agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
                field?: string;
                join?: {
                    from: string;
                    on: string;
                    equals: string;
                    as: string;
                };
                where?: Array<{
                    field: string;
                    op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                    value?: string | number | boolean | null | {
                        $date: 'today' | 'weekStart' | 'monthStart';
                        days?: number;
                    };
                }>;
                divideBy?: number;
            }>;
        } | {
            from: string;
            agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
            field?: string;
            join?: {
                from: string;
                on: string;
                equals: string;
                as: string;
            };
            where?: Array<{
                field: string;
                op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
                value?: string | number | boolean | null | {
                    $date: 'today' | 'weekStart' | 'monthStart';
                    days?: number;
                };
            }>;
            divideBy?: number;
        };
    } | {
        type: 'list';
        label?: string;
        from: string;
        join?: {
            from: string;
            on: string;
            equals: string;
            as: string;
        };
        title: string;
        meta?: string;
        note?: string;
        where?: Array<{
            field: string;
            op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
            value?: string | number | boolean | null | {
                $date: 'today' | 'weekStart' | 'monthStart';
                days?: number;
            };
        }>;
        sort?: {
            by: string;
            desc?: boolean;
        };
        limit?: number;
        empty?: string;
    } | {
        type: 'chart';
        kind: 'bar' | 'line' | 'area' | 'sparkline';
        label?: string;
        from: string;
        join?: {
            from: string;
            on: string;
            equals: string;
            as: string;
        };
        name: string;
        field?: string;
        agg?: 'count' | 'sum' | 'avg' | 'min' | 'max';
        where?: Array<{
            field: string;
            op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'exists' | 'missing';
            value?: string | number | boolean | null | {
                $date: 'today' | 'weekStart' | 'monthStart';
                days?: number;
            };
        }>;
        sort?: {
            by: string;
            desc?: boolean;
        };
        limit?: number;
        divideBy?: number;
        unit?: string;
        empty?: string;
    } | {
        type: 'text';
        text: string;
    }>;
};

export type HomeChange = {
    wide?: Array<HomePlacement> | null;
    phone?: Array<HomePlacement> | null;
    own?: Array<HomeOwnWidget>;
    built?: Array<HomeBuiltWidget>;
    pages?: Array<HomePageWidget>;
};

export type HomeChangeInput = {
    wide?: Array<HomePlacementInput> | null;
    phone?: Array<HomePlacementInput> | null;
    own?: Array<HomeOwnWidgetInput>;
    built?: Array<HomeBuiltWidgetInput>;
    pages?: Array<HomePageWidgetInput>;
};

export type HomeCoreWidget = {
    id: HomeCoreWidgetId;
    wide: HomeSize;
    phone: HomeSize;
};

export type HomeCoreWidgetId = 'hero' | 'budget' | 'drafts' | 'ribbon' | 'metrics' | 'spending' | 'modules' | 'byModules' | 'today' | 'activity';

export type HomeDrafts = {
    drafts: Array<{
        call: ToolCall;
        conversationId: string;
        createdAt: Date;
    }>;
};

export type HomeEdited = {
    previous: HomeChange;
    board: HomeBoard;
};

export type HomeOwnWidget = {
    id: string;
    view: string;
    params: {
        [key: string]: Schema0;
    };
    title: string;
};

export type HomeOwnWidgetInput = {
    id: string;
    view: string;
    params: {
        [key: string]: Schema0;
    };
    title: string;
};

export type HomeOwnWidgetView = {
    id: string;
    view: string;
    params: {
        [key: string]: Schema0;
    };
    title: string;
    module: string | null;
    fields: Array<{
        name: string;
        label: string;
        kind: 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'date' | 'time' | 'datetime' | 'tags';
        value?: string | number | boolean | Array<string>;
        required?: boolean;
        nullable?: boolean;
        options?: Array<{
            value: string;
            label: string;
        }>;
        hint?: string;
    }>;
};

export type HomePageAllowBody = {
    versionId: string;
    digest: string;
};

export type HomePageData = {
    data: {
        [key: string]: unknown;
    } | null;
    problem: HomeWidgetProblem | null;
    computedAt: Date;
    floorSeconds: number;
};

export type HomePageRequest = {
    as: string;
    tool: string;
    module: string | null;
    input: {
        [key: string]: unknown;
    };
    unavailable: boolean;
};

export type HomePageStatus = {
    widgetId: string;
    artifactId: string;
    title: string;
    page: {
        versionId: string;
        version: number;
        html: string;
    } | null;
    requests: Array<HomePageRequest>;
    digest: string;
    access: 'none' | 'needed' | 'granted';
    changed: boolean;
};

export type HomePageWidget = {
    id: string;
    artifactId: string;
    title: string;
    sources: Array<{
        as: string;
        tool: string;
        input: {
            [key: string]: Schema1;
        };
    }>;
};

export type HomePageWidgetInput = {
    id: string;
    artifactId: string;
    title: string;
    sources: Array<{
        as: string;
        tool: string;
        input: {
            [key: string]: Schema1;
        };
    }>;
};

export type HomePinBody = {
    toolCallId: string;
};

export type HomePinned = {
    widgetId: string;
    title: string;
    alreadyThere: boolean;
    previous: HomeChange;
    board: HomeBoard;
};

export type HomePinPageBody = {
    artifactId: string;
};

export type HomePlacement = {
    id: 'hero' | 'budget' | 'drafts' | 'ribbon' | 'metrics' | 'spending' | 'modules' | 'byModules' | 'today' | 'activity' | string | string;
    w: number;
    h: number;
};

export type HomePlacementInput = {
    id: 'hero' | 'budget' | 'drafts' | 'ribbon' | 'metrics' | 'spending' | 'modules' | 'byModules' | 'today' | 'activity' | string | string;
    w: number;
    h: number;
};

export type HomeSize = {
    w: number;
    h: number;
};

export type HomeWidgetData = {
    node: {
        [key: string]: unknown;
    } | null;
    problem: HomeWidgetProblem | null;
    computedAt: Date;
    floorSeconds: number;
};

export type HomeWidgetEdit = {
    title?: string;
    params?: {
        [key: string]: Schema0;
    };
    everyMinutes?: number;
};

export type HomeWidgetNode = {
    node: {
        [key: string]: unknown;
    };
};

export type HomeWidgetProblem = {
    code: 'HOME_WIDGET_SOURCE_UNAVAILABLE' | 'HOME_WIDGET_SOURCE_FAILED' | 'AI_REFUSED_IN_WIDGET' | 'HOME_WIDGET_TOO_SLOW' | 'HOME_WIDGET_DATA_MISMATCH' | 'HOME_WIDGET_DATA_TOO_LARGE';
    params: {
        [key: string]: string;
    };
};

export type HubRelease = {
    version: string;
    name: string | null;
    notes: string;
    url: string;
    publishedAt: Date | null;
    prerelease: boolean;
};

export type ImportedSettings = {
    written: number;
};

export type ImportSettingsArchive = {
    archive: string;
    sourceKey?: string;
};

export type InstallModulePackage = {
    archiveBase64: string;
    confirmUnsigned?: boolean;
    confirmPermissions?: boolean;
};

export type InstallModuleSource = {
    sha256: string;
};

export type InstallSkillRequest = {
    source: {
        kind: 'catalog';
        catalog: 'anthropics' | 'huggingface' | 'vercel';
        name: string;
    } | {
        kind: 'url';
        url: string;
    } | {
        kind: 'upload';
        filename: string;
        content: string;
    };
};

export type InvitationBody = {
    initData: string;
};

export type InvitationCheck = {
    state: 'open' | 'dead';
};

export type Invite = {
    id: string;
    label: string;
    profileName: string | null;
    prefix: string;
    maxUses: number;
    uses: number;
    state: 'active' | 'used' | 'expired' | 'revoked';
    expiresAt: Date;
    createdAt: Date;
};

export type InviteList = {
    items: Array<Invite>;
};

export type Job = {
    id: string;
    title: string;
    instruction: string;
    adjustments: string;
    rrule: string;
    time: string;
    timeZone: string;
    skipHolidays: boolean;
    modelRole: 'chat' | 'fast';
    sources: Array<string>;
    delivery: 'main' | 'chat';
    format: 'auto' | 'digest' | 'text' | 'file';
    chatId: string | null;
    status: 'active' | 'paused';
    pauseReason: string | null;
    pausedUntil: string | null;
    runBudgetRub: number | null;
    monthBudgetRub: number | null;
    monthSpentRub: number;
    consecutiveFailures: number;
    nextRunAt: Date | null;
    lastRun: {
        id: string;
        status: 'queued' | 'running' | 'completed' | 'failed' | 'stopped' | 'skipped';
        reason: string | null;
        at: Date;
    } | null;
    createdAt: Date;
};

export type JobFeedback = {
    kind: 'less' | 'more';
    note?: string;
    jobRunId?: string;
};

export type JobList = {
    jobs: Array<Job>;
};

export type JobRun = {
    id: string;
    jobId: string;
    trigger: 'schedule' | 'manual';
    status: 'queued' | 'running' | 'completed' | 'failed' | 'stopped' | 'skipped';
    reason: string | null;
    steps: number;
    promptTokens: number;
    completionTokens: number;
    costRub: number | null;
    costUsd: number | null;
    errorCode: string | null;
    errorDetail: string | null;
    result: string;
    drafts: number;
    scheduledFor: Date | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    createdAt: Date;
};

export type JobRunDetail = {
    id: string;
    jobId: string;
    trigger: 'schedule' | 'manual';
    status: 'queued' | 'running' | 'completed' | 'failed' | 'stopped' | 'skipped';
    reason: string | null;
    steps: number;
    promptTokens: number;
    completionTokens: number;
    costRub: number | null;
    costUsd: number | null;
    errorCode: string | null;
    errorDetail: string | null;
    result: string;
    drafts: number;
    scheduledFor: Date | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    createdAt: Date;
    conversationId: string | null;
    toolCalls: Array<{
        id: string;
        name: string;
        title: string;
        kind: string;
        status: string;
        outputText: string;
    }>;
};

export type JobRunList = {
    runs: Array<JobRun>;
};

export type JobTemplateList = {
    templates: Array<{
        key: 'weekly-review' | 'source-digest' | 'page-watch' | 'rate-watch';
        title: string;
        instruction: string;
        rrule: string;
        time: string;
        modelRole: 'chat' | 'fast';
        format: 'auto' | 'digest' | 'text' | 'file';
    }>;
};

export type LinkCandidates = {
    groups: Array<{
        kind: LinkKind;
        records: Array<{
            type: string;
            id: string;
            title: string;
            subtitle?: string;
            muted: boolean;
            path: string | null;
        }>;
    }>;
    failed: Array<LinkKind>;
};

export type LinkedRecord = {
    type: string;
    id: string;
    title: string;
    subtitle?: string;
    muted: boolean;
    path: string | null;
    state: 'ok';
    linkId: string;
    kind: LinkKind;
} | {
    linkId: string;
    type: string;
    id: string;
    state: 'gone';
    kind: LinkKind;
} | {
    linkId: string;
    type: string;
    id: string;
    state: 'unavailable';
};

export type LinkKind = {
    type: string;
    module: {
        slug: string;
        name: {
            ru: string;
            en: string;
        };
    };
    tile: {
        color: string;
        icon: string;
    };
    title: {
        ru: string;
        en: string;
    };
    icon: string;
};

export type LogEntry = {
    id: string;
    level: 'warn' | 'error';
    process: string;
    context: string | null;
    moduleId: string | null;
    requestId: string | null;
    runId: string | null;
    hidden: boolean;
    message: string;
    stack: string | null;
    createdAt: Date;
};

export type LoginChallenge = {
    id: string;
    code: string;
    secret: string;
    expiresAt: Date;
    link: string | null;
};

export type LoginChallengeStatus = {
    status: 'pending' | 'opened' | 'confirmed';
};

export type LogList = {
    entries: Array<LogEntry>;
    nextCursor: string | null;
};

export type MainConversation = {
    id: string;
};

export type ManagedAccount = {
    id: string;
    telegramId: string;
    name: string | null;
    username: string | null;
    avatar: string | null;
    role: 'administrator' | 'user';
    since: Date;
    blockedAt: Date | null;
    you: boolean;
    invitedAs: string | null;
    rights: AccountRights | null;
    sharedSpentRub: number;
    usage: AccountUsage;
    activeAt: Date | null;
    spend: ManagedAccountSpend;
    volume: ManagedAccountVolume;
    errors: Array<{
        code: string;
        count: number;
    }>;
};

export type ManagedAccountList = {
    items: Array<ManagedAccount>;
};

export type ManagedAccountSpend = {
    recentRub: number;
    totalRub: number;
    unpricedCalls: number;
};

export type ManagedAccountVolume = {
    chats: number;
    messages: number;
    files: number;
    storageBytes: number;
    jobs: number;
};

export type McpAuthorization = {
    url: string | null;
};

export type McpRegistryPage = {
    servers: Array<{
        name: string;
        title: string;
        description: string;
        version: string;
        remote: {
            transport: 'http' | 'sse';
            url: string;
            fields: Array<{
                name: string;
                description: string;
                required: boolean;
                secret: boolean;
                target: 'header' | 'env' | 'arg';
            }>;
        } | null;
        local: {
            runtime: 'npm' | 'pypi';
            identifier: string;
            version: string;
            fields: Array<{
                name: string;
                description: string;
                required: boolean;
                secret: boolean;
                target: 'header' | 'env' | 'arg';
            }>;
        } | null;
        other: Array<string>;
    }>;
    nextCursor: string | null;
};

export type McpServer = {
    id: string;
    key: string;
    title: string;
    description: string;
    transport: 'http' | 'sse' | 'stdio';
    address: string;
    registryName: string | null;
    version: string | null;
    enabled: boolean;
    askBeforeWrite: boolean;
    status: 'new' | 'ready' | 'error' | 'needs_keys' | 'needs_auth';
    lastError: string | null;
    checkedAt: Date | null;
    checking: boolean;
    problem: {
        code: string;
        params?: {
            [key: string]: string | number | boolean;
        };
    } | null;
    authorized: boolean;
    fields: Array<{
        name: string;
        description: string;
        required: boolean;
        secret: boolean;
        target: 'header' | 'env' | 'arg';
        filled: boolean;
        value: string | null;
    }>;
    tools: Array<{
        name: string;
        exposed: string;
        description: string;
        kind: 'read' | 'write' | 'destructive';
    }>;
};

export type MemoryChange = {
    path: string;
    state: 'done' | 'proposed';
    before: string;
    after: string;
    exists: boolean;
};

export type MemoryFile = {
    path: string;
    content: string;
    alwaysInContext: boolean;
    updatedAt: Date;
    versions: Array<{
        id: string;
        content: string;
        source: string;
        createdAt: Date;
    }>;
};

export type MemoryFileInfo = {
    path: string;
    summary: string;
    alwaysInContext: boolean;
    size: number;
};

export type MemoryFileList = {
    files: Array<MemoryFileInfo>;
};

export type MemoryRestore = {
    path: string;
    versionId: string;
};

export type MemoryWrite = {
    path: string;
    content: string;
    alwaysInContext?: boolean;
};

export type Message = {
    id: string;
    role: 'user' | 'assistant';
    channel: string;
    text: string;
    runId: string | null;
    partId: string | null;
    attachments: Array<Attachment>;
    variantOf: string | null;
    fallback: {
        from: string;
        to: string;
        code: string;
    } | null;
    usage: RunUsage | null;
    job: {
        jobId: string;
        jobRunId: string;
    } | null;
    queued: boolean;
    createdAt: Date;
};

export type MessageList = {
    talk: ConversationTalk | null;
    messages: Array<Message>;
    toolCalls: Array<ToolActivity>;
    hasNewer: boolean;
    activeRunId: string | null;
    interruptedRunId: string | null;
};

export type MiniAppSignInBody = {
    initData: string;
};

export type MobileNavigation = {
    tabs: Array<'home' | 'chat' | 'chats' | 'today' | 'calendar' | 'notifications' | 'artifacts' | 'memory' | 'settings' | string> | null;
    showLabels: boolean;
    start: 'home' | 'chat' | 'chats' | 'today' | 'calendar' | 'notifications' | 'artifacts' | 'memory' | 'settings' | string | null;
};

export type MobileNavigationInput = {
    tabs: Array<'home' | 'chat' | 'chats' | 'today' | 'calendar' | 'notifications' | 'artifacts' | 'memory' | 'settings' | string> | null;
    showLabels?: boolean;
    start?: 'home' | 'chat' | 'chats' | 'today' | 'calendar' | 'notifications' | 'artifacts' | 'memory' | 'settings' | string | null;
};

export type ModelChoice = {
    providerId: string;
    model: string;
};

export type ModelChoiceInput = {
    providerId: string;
    model: string;
};

export type ModuleAction = {
    module: string;
    tool: string;
    input: {
        [key: string]: Schema0;
    };
};

export type ModuleActionResult = {
    outcome: 'done' | 'confirm';
    result: unknown | null;
    draft: ModuleDraft | null;
};

export type ModuleCatalog = {
    enabled: boolean;
    failed: boolean;
    modules: Array<CatalogModule>;
    pulled: Array<{
        moduleId: string;
        reason: {
            ru: string;
            en: string;
        };
    }>;
};

export type ModuleCommand = {
    command: string;
    module: {
        slug: string;
        name: {
            ru: string;
            en: string;
        };
        tile: {
            color: string;
            icon: string;
        };
    };
    description: {
        ru: string;
        en: string;
    };
};

export type ModuleCommandList = {
    commands: Array<ModuleCommand>;
};

export type ModuleCommandResult = {
    outcome: 'unknown';
} | {
    outcome: 'reply';
    text: string;
} | {
    outcome: 'done';
    draft: ModuleDraft | null;
} | {
    outcome: 'confirm';
    draft: ModuleDraft;
};

export type ModuleCommandRun = {
    command: string;
    args: string;
};

export type ModuleCounters = {
    counters: Array<{
        slug: string;
        count: number;
        sections: {
            [key: string]: number;
        };
    }>;
};

export type ModuleDraft = {
    id: string;
    module: {
        slug: string;
        name: {
            ru: string;
            en: string;
        };
        tileColor: string;
    };
    kind: 'entity' | 'tool';
    name: string;
    title: string;
    status: 'pending' | 'saving' | 'saved' | 'declined' | 'undone';
    origin: 'module' | 'screen';
    payload: {
        [key: string]: Schema0;
    };
    destructive: boolean;
    rows: Array<{
        label: string;
        value: string;
    }>;
    card: {
        [key: string]: unknown;
    } | null;
    fields: Array<{
        name: string;
        label: string;
        kind: 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'date' | 'time' | 'datetime' | 'tags';
        value?: string | number | boolean | Array<string>;
        required?: boolean;
        nullable?: boolean;
        options?: Array<{
            value: string;
            label: string;
        }>;
        hint?: string;
    }>;
    duplicate: boolean;
    note: string | null;
    available: boolean;
    interrupted: boolean;
    error: string | null;
    createdAt: Date;
    expiresAt: Date;
    undoUntil: Date | null;
};

export type ModuleDraftCreate = {
    module: string;
    entity: string;
    payload: {
        [key: string]: Schema0;
    };
};

export type ModuleDraftDecision = {
    approve: boolean;
};

export type ModuleDraftList = {
    drafts: Array<ModuleDraft>;
};

export type ModuleDraftUpdate = {
    payload: {
        [key: string]: Schema0;
    };
};

export type ModuleInstallRequest = {
    id: string;
    source: 'agent' | 'cli';
    createdAt: Date;
    expiresAt: Date;
    review: ModulePackageReview;
};

export type ModuleInstallRequestList = {
    requests: Array<ModuleInstallRequest>;
};

export type ModuleMessages = {
    locale: 'ru' | 'en';
    messages: {
        [key: string]: string;
    };
};

export type ModulePackage = {
    id: string;
    moduleId: string;
    slug: string;
    name: {
        ru: string;
        en: string;
    };
    description: {
        ru: string;
        en: string;
    };
    version: string;
    author: string;
    license: string;
    tile: {
        color: string;
        icon: string;
    };
    trust: 'builtin' | 'trusted' | 'isolated';
    status: 'installed' | 'active' | 'disabled' | 'error';
    lastError: string | null;
    signature: 'signed' | 'unsigned' | 'invalid';
    publisherKey: string | null;
    official: boolean;
    permissions: Array<{
        id: 'network' | 'web' | 'secrets' | 'vault' | 'attachments' | 'oauth' | 'ai' | 'aiProvider' | 'scheduler' | 'artifacts' | 'notify' | 'notifyUrgent' | 'events' | 'modules' | 'telegramInbox' | 'memory' | 'calendar' | 'calendarWrite' | 'shares';
        items: Array<string>;
        elevated: boolean;
        limit: number | null;
    }>;
    grants: Array<{
        id: 'artifacts' | 'aiProvider' | 'attachments';
        hosts: Array<string>;
        grantedAt: Date | null;
    }>;
    configurable: boolean;
    dependencies: {
        [key: string]: string;
    };
    installedAt: Date;
    updatedAt: Date;
};

export type ModulePackageList = {
    packages: Array<ModulePackage>;
};

export type ModulePackageReview = {
    moduleId: string;
    name: {
        ru: string;
        en: string;
    };
    version: string;
    description: {
        ru: string;
        en: string;
    };
    sha256: string;
    installedVersion: string | null;
    trust: 'builtin' | 'trusted' | 'isolated';
    signature: 'signed' | 'unsigned' | 'invalid';
    publisherKey: string | null;
    official: boolean;
    signatureConcern: 'unsigned' | 'bad_signature' | 'publisher_changed' | null;
    coreFits: boolean;
    engine: string;
    requires: Array<{
        moduleId: string;
        range: string;
        optional: boolean;
        installedVersion: string | null;
        satisfied: boolean;
    }>;
    permissions: Array<{
        id: 'network' | 'web' | 'secrets' | 'vault' | 'attachments' | 'oauth' | 'ai' | 'aiProvider' | 'scheduler' | 'artifacts' | 'notify' | 'notifyUrgent' | 'events' | 'modules' | 'telegramInbox' | 'memory' | 'calendar' | 'calendarWrite' | 'shares';
        items: Array<string>;
        elevated: boolean;
        limit: number | null;
        added: boolean;
    }>;
    removed: Array<{
        id: 'network' | 'web' | 'secrets' | 'vault' | 'attachments' | 'oauth' | 'ai' | 'aiProvider' | 'scheduler' | 'artifacts' | 'notify' | 'notifyUrgent' | 'events' | 'modules' | 'telegramInbox' | 'memory' | 'calendar' | 'calendarWrite' | 'shares';
        items: Array<string>;
        elevated: boolean;
        limit: number | null;
    }>;
    ownScreens: boolean;
};

export type ModulePolicy = {
    mode: 'builtin';
} | {
    mode: 'all';
} | {
    mode: 'chosen';
    slugs: Array<string>;
};

export type ModulePolicyInput = {
    mode: 'builtin';
} | {
    mode: 'all';
} | {
    mode: 'chosen';
    slugs: Array<string>;
};

export type ModuleRegistry = {
    modules: Array<ModuleRegistryEntry>;
};

export type ModuleRegistryEntry = {
    id: string;
    slug: string;
    name: {
        ru: string;
        en: string;
    };
    version: string;
    tile: {
        color: string;
        icon: string;
    };
    bundleUrl?: string;
    screens: Array<{
        path: string;
        component: string;
        nav?: ModuleSectionNav;
    } | {
        path: string;
        view: string;
        nav?: ModuleSectionNav;
    }>;
    slots: Array<{
        slot: string;
        component: string;
        order: number;
    } | {
        slot: string;
        view: string;
        order: number;
    }>;
    tour?: ModuleTourStep;
    views: Array<{
        id: string;
        title: {
            ru: string;
            en: string;
        } | null;
        widget: {
            kind: string;
            maxItems: number | null;
        } | null;
    }>;
    automations: Array<{
        key: string;
        title: {
            ru: string;
            en: string;
        };
        cron: string | null;
        usesAi: boolean;
        defaultMode: 'on' | 'off';
    }>;
    searchProviders: Array<{
        id: string;
        title: string;
    }>;
    calendarLayers: Array<{
        id: string;
        title: {
            ru: string;
            en: string;
        };
        movable: boolean;
        resizable: boolean;
        completable: boolean;
        hatched: boolean;
    }>;
    entities: Array<{
        name: string;
        title: {
            ru: string;
            en: string;
        };
        card: string | null;
    }>;
};

export type ModuleSectionNav = {
    title: {
        ru: string;
        en: string;
    };
    icon: 'archive' | 'bank' | 'barbell' | 'bed' | 'bell' | 'bookmark-simple' | 'books' | 'brain' | 'briefcase' | 'calendar' | 'car' | 'chalkboard-teacher' | 'chart-bar' | 'chart-line' | 'chart-pie' | 'check' | 'check-circle' | 'clock' | 'credit-card' | 'currency-circle-dollar' | 'device-mobile' | 'download-simple' | 'file' | 'flag' | 'folder' | 'fork-knife' | 'garage' | 'gas-pump' | 'gauge' | 'gear' | 'graduation-cap' | 'heart' | 'heartbeat' | 'hourglass' | 'house' | 'kanban' | 'lightbulb' | 'list-checks' | 'map-pin' | 'moon' | 'note' | 'notebook' | 'person-simple-run' | 'piggy-bank' | 'plug' | 'pulse' | 'push-pin' | 'receipt' | 'repeat' | 'scales' | 'star' | 'sun' | 'tag' | 'target' | 'ticket' | 'timer' | 'tire' | 'tray' | 'trophy' | 'user-circle' | 'users' | 'wallet' | 'wrench';
    order: number;
    counter?: string;
};

export type ModuleSettingsForm = {
    fields: Array<{
        key: string;
        type: 'string' | 'number' | 'boolean' | 'time' | 'cron' | 'secret' | 'select' | 'multiselect';
        label: {
            ru: string;
            en: string;
        };
        scope: 'user' | 'instance';
        options: Array<{
            value: string;
            label: {
                ru: string;
                en: string;
            };
        }>;
        value: string | number | boolean | Array<string> | null;
        set: boolean;
    }>;
};

export type ModuleSource = {
    name: string;
    moduleId: string;
    slug: string;
    title: {
        ru: string;
        en: string;
    };
    description: {
        ru: string;
        en: string;
    };
    version: string;
    sha256: string;
    installedVersion: string | null;
    current: boolean;
    permissions: Array<{
        id: 'network' | 'web' | 'secrets' | 'vault' | 'attachments' | 'oauth' | 'ai' | 'aiProvider' | 'scheduler' | 'artifacts' | 'notify' | 'notifyUrgent' | 'events' | 'modules' | 'telegramInbox' | 'memory' | 'calendar' | 'calendarWrite' | 'shares';
        items: Array<string>;
        elevated: boolean;
        limit: number | null;
        added: boolean;
    }>;
    removed: Array<{
        id: 'network' | 'web' | 'secrets' | 'vault' | 'attachments' | 'oauth' | 'ai' | 'aiProvider' | 'scheduler' | 'artifacts' | 'notify' | 'notifyUrgent' | 'events' | 'modules' | 'telegramInbox' | 'memory' | 'calendar' | 'calendarWrite' | 'shares';
        items: Array<string>;
        elevated: boolean;
        limit: number | null;
    }>;
    ownScreens: boolean;
};

export type ModuleSourceFiles = {
    files: Array<{
        path: string;
        content: string;
    }>;
};

export type ModuleSourceList = {
    drafts: Array<ModuleSource>;
};

export type ModuleTourStep = {
    title: {
        ru: string;
        en: string;
    };
    text: {
        ru: string;
        en: string;
    };
    path: string;
    target?: string;
};

export type ModuleView = {
    node: {
        [key: string]: unknown;
    };
};

export type ModuleViewRequest = {
    view: string;
    params?: {
        [key: string]: Schema0;
    };
};

export type MutedShareSenders = {
    items: Array<SharePerson>;
};

export type MyModule = {
    slug: string;
    name: {
        ru: string;
        en: string;
    };
    description: {
        ru: string;
        en: string;
    };
    tile: {
        color: string;
        icon: string;
    };
    state: 'on' | 'off' | 'denied';
};

export type MyModuleList = {
    modules: Array<MyModule>;
};

export type MyRights = {
    administrator: boolean;
    rights: AccountRights;
    sharedSpentRub: number;
    usage: AccountUsage;
};

export type NewArtifactVersionBody = {
    content?: string;
    contentBase64?: string;
    title?: string;
    note?: string;
};

export type Notification = {
    id: string;
    source: string;
    title: string;
    body: string;
    read: boolean;
    createdAt: Date;
    link?: string;
    actions?: Array<{
        index: number;
        label: string;
        navigate?: string;
    }>;
};

export type NotificationActionResult = {
    outcome: 'done' | 'confirm' | 'unchanged';
    draft: ModuleDraft | null;
};

export type NotificationFocus = {
    minutes: number | null;
};

export type NotificationList = {
    notifications: Array<Notification>;
    unread: number;
};

export type NotificationSettings = {
    quietEnabled: boolean;
    quietFrom: string;
    quietTo: string;
    focusUntil: Date | null;
};

export type NotificationSettingsBody = {
    quietEnabled: boolean;
    quietFrom: string;
    quietTo: string;
};

export type NotificationsMarked = {
    marked: number;
};

export type NotificationsRemoved = {
    removed: number;
};

export type OfferedShare = {
    id: string;
};

export type OfferShareBody = {
    recipientId: string;
    space: string;
    kind: string;
    resourceId: string;
    assistant?: boolean;
    level?: 'read' | 'write';
};

export type Onboarding = {
    step: number;
    steps: Array<string>;
    done: boolean;
};

export type OnboardingProgress = {
    step: number;
};

export type OwnMcpServerList = {
    allowed: boolean;
    servers: Array<McpServer>;
};

export type PackagedTheme = {
    module: string;
    id: string;
    name: {
        ru: string;
        en: string;
    };
    tokens: ThemeTokens;
};

export type PageStorage = {
    entries: {
        [key: string]: unknown;
    };
};

export type PageStorageCleared = {
    removed: number;
};

export type PageStorageDone = {
    done: boolean;
};

export type PageStorageValueBody = {
    value: Schema0;
};

export type PendingToolCalls = {
    toolCalls: Array<ToolCall>;
};

export type PollLoginChallengeBody = {
    secret: string;
};

export type Privacy = {
    send: boolean | null;
    locked: boolean;
    lastSentAt: Date | null;
    theme: 'dark' | 'light' | null;
};

export type PrivacyChoice = {
    send: boolean;
};

export type PrivacyTheme = {
    theme: 'dark' | 'light';
};

export type ProblemDetails = {
    type: string;
    title: string;
    status: number;
    detail?: string;
    instance?: string;
    code: 'ACCOUNT_ADMINISTRATOR_KEPT' | 'ACCOUNT_BLOCKED' | 'ACCOUNT_DELETE_CONFIRMATION' | 'ACCOUNT_FILE_TOO_LARGE' | 'ACCOUNT_IS_ADMINISTRATOR' | 'ACCOUNT_IS_LAST_ADMINISTRATOR' | 'ACCOUNT_STORAGE_FULL' | 'ACTION_FAILED' | 'ADMIN_REQUIRED' | 'AGENT_RUN_COST_LIMIT' | 'AGENT_RUN_INTERRUPTED' | 'AGENT_RUN_RATE_LIMITED' | 'AGENT_TOOL_ERROR_REPEATED' | 'AI_AUTOMATION_LIMIT_SPENT' | 'AI_BUDGET_CONFIRM_REQUIRED' | 'AI_BUDGET_SPENT' | 'AI_CONTEXT_TOO_LONG' | 'AI_DISABLED' | 'AI_ENDPOINT_REJECTED' | 'AI_IMAGE_LIMIT_SPENT' | 'AI_KEY_REQUIRED_FOR_ADDRESS' | 'AI_MODEL_NOT_FOUND' | 'AI_MODULE_LIMIT_SPENT' | 'AI_MODULE_TOKENS_SPENT' | 'AI_NOT_CONFIGURED' | 'AI_OWN_KEYS_NOT_ALLOWED' | 'AI_PROVIDER_AUTH' | 'AI_PROVIDER_KIND_UNAVAILABLE' | 'AI_PROVIDER_QUOTA' | 'AI_PROVIDER_RATE_LIMIT' | 'AI_PROVIDER_REFUSED' | 'AI_PROVIDER_REJECTED' | 'AI_PROVIDER_UNAVAILABLE' | 'AI_REFUSED_IN_WIDGET' | 'AI_SEARCH_NO_TOOLS' | 'AI_SHARED_LIMIT_SPENT' | 'AI_SHARED_MODEL_NOT_ALLOWED' | 'AI_SHARED_TOKENS_SPENT' | 'AI_TIMEOUT' | 'API_TOKENS_NOT_ALLOWED' | 'ARTIFACT_EXPORT_TOO_LARGE' | 'ARTIFACT_NOT_DOCUMENT' | 'ARTIFACT_NOT_TEXT' | 'ARTIFACT_QUOTA_EXCEEDED' | 'ARTIFACT_STORAGE_REJECTED' | 'ARTIFACT_STORAGE_UNAVAILABLE' | 'ARTIFACT_TOO_LARGE' | 'ASK_ANSWER_INVALID' | 'ASK_INTAKE_UNAVAILABLE' | 'ASK_NOTHING_FOUND' | 'ASK_NOT_WAITING' | 'ATTACHMENT_TOO_LARGE' | 'ATTACHMENT_TYPE_NOT_ALLOWED' | 'ATTACHMENT_UNREADABLE' | 'BACKGROUND_FINISHED' | 'BACKGROUND_LIMIT_REACHED' | 'BAD_REQUEST' | 'CALENDAR_DEFAULT_NOT_SHAREABLE' | 'CALENDAR_EVENT_LIMIT_REACHED' | 'CALENDAR_LAST_ONE' | 'CALENDAR_LAYER_FAILED' | 'CALENDAR_LAYER_READ_ONLY' | 'CALENDAR_LIMIT_REACHED' | 'CALENDAR_RANGE_TOO_WIDE' | 'CALENDAR_SHARED_NOT_DEFAULT' | 'CAPTURE_FAILED' | 'CAPTURE_UNAVAILABLE' | 'CONFLICT' | 'CONVERSATION_BUSY' | 'CONVERSATION_PART_MOVED' | 'DRAFT_NOT_PENDING' | 'EXTENSION_CHANGED' | 'EXTENSION_LIMIT' | 'EXTENSION_RUNTIME_MISSING' | 'FONT_NOT_SUITABLE' | 'FONT_SOURCE_UNAVAILABLE' | 'FORBIDDEN' | 'HOME_BOARD_FULL' | 'HOME_WIDGET_DATA_MISMATCH' | 'HOME_WIDGET_DATA_TOO_LARGE' | 'HOME_WIDGET_SOURCE_FAILED' | 'HOME_WIDGET_SOURCE_UNAVAILABLE' | 'HOME_WIDGET_TOOL_NOT_READ' | 'HOME_WIDGET_TOO_SLOW' | 'HTML_WIDGETS_NOT_ALLOWED' | 'IMAGE_GENERATION_NOT_ALLOWED' | 'INTERNAL' | 'INVITE_INVALID' | 'JOB_ALREADY_RUNNING' | 'JOB_INTERRUPTED' | 'JOB_LIMIT_REACHED' | 'LINK_LIMIT' | 'LINK_PROJECT_FILE' | 'LINK_SELF' | 'LINK_SOURCE_FAILED' | 'LOGIN_CHALLENGE_DENIED' | 'LOGIN_CHALLENGE_EXPIRED' | 'LOGIN_ORIGIN_REJECTED' | 'MCP_ADDRESS_REJECTED' | 'MCP_CHECK_FAILED' | 'MCP_CHECK_STALLED' | 'MCP_NOT_RUNNABLE' | 'MCP_OAUTH_FAILED' | 'MCP_ONLY_REMOTE_ALLOWED' | 'MCP_REGISTRY_UNAVAILABLE' | 'METHOD_NOT_ALLOWED' | 'MINI_APP_DISABLED' | 'MODULE_ACTION_FAILED' | 'MODULE_BUILD_CHANGED' | 'MODULE_CATALOG_UNAVAILABLE' | 'MODULE_DISABLED' | 'MODULE_GRANT_NOT_APPLICABLE' | 'MODULE_GRANT_REQUIRED' | 'MODULE_HAS_DEPENDENTS' | 'MODULE_INACTIVE' | 'MODULE_INCOMPATIBLE' | 'MODULE_INSTALL_FAILED' | 'MODULE_INSTALL_REQUEST_GONE' | 'MODULE_INSTALL_REQUEST_STALE' | 'MODULE_NETWORK_RATE_LIMITED' | 'MODULE_NOT_ALLOWED' | 'MODULE_PACKAGE_INVALID' | 'MODULE_PERMISSIONS_UNCONFIRMED' | 'MODULE_PROVIDER_ADDRESS' | 'MODULE_SIGNATURE_UNCONFIRMED' | 'MODULE_SWITCHED_OFF' | 'MODULE_TRUST_FIXED' | 'MODULE_TRUST_UNSENT' | 'NOT_FOUND' | 'PAGE_ACCESS_OUTDATED' | 'PAGE_NOT_HTML' | 'PAGE_STORAGE_FULL' | 'PAYLOAD_TOO_LARGE' | 'PROJECT_TAG_TAKEN' | 'RATE_LIMITED' | 'REAUTH_REQUIRED' | 'REGENERATE_NOT_ALLOWED' | 'REGISTRATION_CLOSED' | 'REMOTE_MCP_NOT_ALLOWED' | 'SERVICE_UNAVAILABLE' | 'SHARES_LIMIT_REACHED' | 'SHARE_ALREADY_GIVEN' | 'SHARE_OFFERS_PENDING_LIMIT' | 'SHARE_OFFER_RATE_LIMITED' | 'SHARE_READ_ONLY' | 'SHARE_UNAVAILABLE' | 'SHARE_WITH_SELF' | 'SHARING_NOT_ALLOWED' | 'SKILL_INVALID' | 'SKILL_NOT_UPDATABLE' | 'SKILL_SOURCE_UNAVAILABLE' | 'SKILL_TOO_LARGE' | 'STEP_UP_REQUIRED' | 'STREAM_LIMIT_REACHED' | 'TELEGRAM_BOT_OFF' | 'TELEGRAM_FILE_TOO_LARGE' | 'TELEGRAM_FILE_UNAVAILABLE' | 'TELEGRAM_MINIAPP_URL_INVALID' | 'TELEGRAM_TOKEN_REJECTED' | 'TELEGRAM_TOPICS_OFF' | 'TELEGRAM_UNREACHABLE' | 'TELEGRAM_WEBHOOK_NEEDS_HTTPS' | 'TOKEN_SCOPE_DENIED' | 'TOOL_CALL_NOT_PENDING' | 'TOOL_CALL_NOT_UNDOABLE' | 'TOO_MANY_ATTACHMENTS' | 'TOTP_ALREADY_ENABLED' | 'TOTP_CODE_INVALID' | 'TOTP_NOT_SET_UP' | 'TOTP_TOO_MANY_ATTEMPTS' | 'UNAUTHENTICATED' | 'UNSUPPORTED_MEDIA_TYPE' | 'VALIDATION_FAILED' | 'VIEW_ACTION_STALE' | 'VIEW_UNAVAILABLE' | 'VOICE_FORMAT_UNSUPPORTED' | 'VOICE_SYNTHESIS_UNSUPPORTED' | 'VOICE_TOO_LONG' | 'WEB_SEARCH_NOT_ALLOWED' | 'WEB_SEARCH_RATE_LIMITED' | 'WEB_SOURCE_NAME_TAKEN' | 'WEB_SOURCE_URL_REJECTED' | string;
    requestId?: string;
    params?: {
        [key: string]: string | number | boolean;
    };
    errors?: Array<FieldError>;
    texts?: ProblemTexts;
};

export type ProblemTexts = {
    ru: {
        title: string;
        explanation: string;
        action: string;
    };
    en: {
        title: string;
        explanation: string;
        action: string;
    };
};

export type Profile = {
    language: 'ru' | 'en';
    timezone: string;
};

export type ProfileInput = {
    language: 'ru' | 'en';
    timezone: string;
};

export type Project = {
    id: string;
    title: string;
    instruction: string;
    mode: 'hub' | 'memory' | 'clean';
    model: ModelChoice | null;
    pinned: boolean;
    memoryPath: string;
    tag: string;
    telegramTopic: boolean;
    chatCount: number;
    fileCount: number;
    updatedAt: Date;
};

export type ProjectDetail = {
    project: Project;
    files: Array<Artifact>;
    chats: Array<ConversationListItem>;
    memory: string | null;
    records: Array<ProjectRecord>;
    recordCount: number;
};

export type ProjectFilesBody = {
    artifactIds: Array<string>;
};

export type ProjectList = {
    projects: Array<Project>;
};

export type ProjectRecord = {
    module: string;
    id: string;
    title: string;
    path?: string;
};

export type PushDevice = {
    id: string;
    userAgent: string | null;
    current: boolean;
    createdAt: Date;
    lastSentAt: Date | null;
};

export type PushSaved = {
    id: string;
};

export type PushState = {
    publicKey: string;
    devices: Array<PushDevice>;
};

export type PushSubscription = {
    endpoint: string;
    keys: {
        p256dh: string;
        auth: string;
    };
};

export type QueueList = {
    queues: Array<{
        name: string;
        waiting: number;
        active: number;
        delayed: number;
        failed: number;
        completed: number;
        failures: Array<{
            id: string;
            name: string;
            reason: string;
            failedAt: Date | null;
        }>;
    }>;
};

export type ReceivedShare = {
    id: string;
    space: string;
    kind: string;
    resourceId: string;
    title: string | null;
    kindTitle: {
        ru: string;
        en: string;
    };
    level: 'read' | 'write';
    state: 'offered' | 'active';
    assistant: boolean;
    createdAt: Date;
    acceptedAt: Date | null;
    owner: SharePerson;
    inBrief: boolean;
    suspended: boolean;
};

export type ReceivedShares = {
    items: Array<ReceivedShare>;
};

export type RecordLinks = {
    items: Array<LinkedRecord>;
};

export type RecordRef = {
    type: string;
    id: string;
};

export type RegenerateBody = {
    model?: ModelChoiceInput;
    overLimit?: boolean;
};

export type Registration = {
    mode: 'closed' | 'invite';
    bot: boolean;
};

export type ReportPreview = {
    report: {
        schema: 1;
        instance: {
            id: string;
            version: string;
            install: string;
            os: string;
            arch: string;
            bun: string;
            cpus: number;
            ramGb: number;
            uptimeHours: number;
        };
        features: {
            channels: Array<string>;
            noAi: boolean;
            providerKinds: Array<string>;
            rolesFilled: Array<string>;
            jobs: number;
        };
        modules: {
            builtin: Array<{
                id: string;
                version: string;
            }>;
            official: Array<{
                id: string;
                version: string;
            }>;
            thirdParty: number;
        };
        volumes: {
            conversations: string;
            artifacts: string;
            notes: string;
            tasks: string;
            accounts: '1' | '2-5' | '6-20' | '21-100' | '100+';
        };
        interface: {
            language: string;
            theme: 'dark' | 'light' | null;
            channelShare: {
                [key: string]: number;
            };
        };
        errors: Array<{
            code: string;
            count: number;
        }>;
    };
    bytes: number;
};

export type RestoreArtifactVersionBody = {
    version: number;
};

export type ReviewModulePackage = {
    archiveBase64: string;
};

export type RightsProfile = {
    id: string;
    name: string;
    rights: AccountRights;
};

export type RightsProfileBody = {
    name: string;
    rights: AccountRightsInput;
};

export type RightsProfileList = {
    items: Array<RightsProfile>;
    standard: AccountRights;
};

export type RunList = {
    runs: Array<RunSummary>;
    nextCursor: string | null;
};

export type RunSummary = {
    id: string;
    conversationId: string;
    status: string;
    steps: number;
    toolCalls: number;
    errorCode: string | null;
    errorDetail: string | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    createdAt: Date;
};

export type RunUsage = {
    promptTokens: number;
    completionTokens: number;
    costUsd: number | null;
    costRub: number | null;
};

export type SaveModuleSettings = {
    values: {
        [key: string]: string | number | boolean | Array<string> | null;
    };
};

export type SearchAnswer = {
    status: 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
    answer: {
        text: string;
        links: Array<{
            ref: number;
            title: string;
            path: string;
            source: 'module' | 'chats' | 'projects' | 'artifacts' | 'calendar' | 'memory' | 'jobs';
        }>;
        costRub: number | null;
    } | null;
    error: {
        code: string;
        params?: {
            [key: string]: string | number | boolean;
        };
        detail?: string;
    } | null;
};

export type SearchAskAccepted = {
    id: string;
};

export type SearchAskBody = {
    question: string;
    overLimit?: boolean;
};

export type SearchAskStatus = {
    available: boolean;
    reason: 'disabled' | 'not_configured' | 'limit_day' | 'limit_period' | 'limit_shared' | null;
};

export type SearchResults = {
    groups: Array<{
        source: 'module' | 'chats' | 'projects' | 'artifacts' | 'calendar' | 'memory' | 'jobs';
        provider: string;
        module?: string;
        title: string;
        hits: Array<{
            id: string;
            title: string;
            snippet?: string;
            path?: string;
            ref?: {
                type: string;
                id: string;
            };
        }>;
    }>;
};

export type SearchSections = {
    sections: Array<{
        id: string;
        name: {
            ru: string;
            en: string;
        } | null;
        shared: boolean;
    }>;
};

export type SecurityStatus = {
    totpEnabled: boolean;
    recoveryCodesLeft: number;
    stepUpUntil: Date | null;
};

export type SendMessageBody = {
    text: string;
    channel?: 'web' | 'miniapp';
    attachmentIds?: Array<string>;
    screen?: string;
    overLimit?: boolean;
};

export type SentMessage = {
    messageId: string;
    runId: string;
    queued: boolean;
};

export type Session = {
    id: string;
    method: 'telegram' | 'miniapp';
    ip: string | null;
    userAgent: string | null;
    lastSeenAt: Date;
    expiresAt: Date;
    current: boolean;
};

export type SessionList = {
    sessions: Array<Session>;
};

export type SetAccountProfileBody = {
    fromTelegram: boolean;
    name: string | null;
};

export type SetAiRoleBody = {
    providerId: string;
    model: string;
    capabilityOverrides?: {
        vision?: boolean | null;
        search?: boolean | null;
        pdf?: boolean | null;
        audio?: boolean | null;
        tools?: boolean | null;
        reasoning?: boolean | null;
        contextTokens?: number | null;
    };
    fallbacks?: Array<{
        providerId: string;
        model: string;
    }>;
    thinking?: ThinkingLevel | null;
    dailyLimit?: number | null;
    prices?: {
        inputPerM?: number | null;
        cachedPerM?: number | null;
        outputPerM?: number | null;
        perMinute?: number | null;
        currency?: 'USD' | 'RUB';
    };
};

export type SetRegistrationBody = {
    mode: 'closed' | 'invite';
};

export type SetSearchSectionsBody = {
    hidden: Array<string>;
};

export type ShareAssistantBody = {
    assistant: boolean;
};

export type SharedCalendar = {
    grantId: string;
    id: string;
    name: string;
    color: string;
    level: 'read' | 'write';
    owner: {
        id: string;
        name: string;
    };
    inBrief: boolean;
};

export type SharedCalendarEvent = {
    id: string;
    calendarId: string;
    ownerName: string;
    level: 'read' | 'write';
    readOnly: boolean;
    title: string;
    notes: string;
    location: string;
    allDay: boolean;
    start: string;
    end: string;
    timeZone: string;
    rrule: string | null;
    busy: boolean;
    exceptions: Array<{
        originalLocal: string;
        kind: 'cancelled' | 'modified';
    }>;
};

export type SharedCalendarList = {
    calendars: Array<SharedCalendar>;
};

export type SharedCalendarOccurrence = {
    key: string;
    eventId: string;
    calendarId: string;
    title: string;
    notes: string;
    location: string;
    allDay: boolean;
    start: string;
    end: string;
    timeZone: string;
    startsAt: Date;
    endsAt: Date;
    recurring: boolean;
    recurrenceId: string | null;
    modified: boolean;
    busy: boolean;
    ownerName: string;
    level: 'read' | 'write';
    readOnly: boolean;
};

export type SharedCalendarOccurrenceList = {
    timeZone: string;
    events: Array<SharedCalendarOccurrence>;
};

export type SharedModel = {
    role: string;
    providerId: string;
    model: string;
};

export type SharedModelInput = {
    role: string;
    providerId: string;
    model: string;
};

export type ShareInBriefBody = {
    inBrief: boolean;
};

export type ShareLevelBody = {
    level: 'read' | 'write';
};

export type ShareNotifyOwnerBody = {
    notifyOwner: boolean;
};

export type SharePeople = {
    items: Array<SharePerson>;
};

export type SharePerson = {
    id: string;
    name: string;
    avatar: string | null;
};

export type SkillCatalog = {
    skills: Array<{
        catalog: 'anthropics' | 'huggingface' | 'vercel';
        repository: string;
        name: string;
        description: string;
    }>;
    unavailable: Array<'anthropics' | 'huggingface' | 'vercel'>;
};

export type SpendingLimit = {
    scope: 'module' | 'automation';
    key: string;
    dailyRub: number | null;
    periodRub: number | null;
};

export type SpendingLimitInput = {
    scope: 'module' | 'automation';
    key: string;
    dailyRub: number | null;
    periodRub: number | null;
};

export type StartedPart = {
    partId: string | null;
    started: boolean;
};

export type StepUpRequest = {
    code?: string;
    recoveryCode?: string;
};

export type StepUpResult = {
    until: Date;
};

export type SwitchMyModule = {
    on: boolean;
};

export type SystemInfo = {
    name: 'MosaicOne';
    version: string;
};

export type TelegramCheck = {
    ok: boolean;
    error: string | null;
    detail: string | null;
    webhook: {
        url: string;
        expected: string;
        matches: boolean;
        pendingUpdates: number;
        lastError: string | null;
        lastErrorAt: Date | null;
    } | null;
};

export type TelegramConnection = {
    botId: string | null;
    tokenSource: 'settings' | 'env' | 'none';
    tokenUnreadable: boolean;
    environmentToken: boolean;
    mode: TelegramMode;
    modeSource: 'settings' | 'env';
    /**
     * Polling runs or the webhook is set
     */
    receiving: boolean;
    webhookPossible: boolean;
    lastError: TelegramFault | null;
    miniApp: TelegramMiniApp;
    ownerTelegramId: string;
    commands: Array<{
        command: string;
        description: string;
    }>;
};

export type TelegramFault = {
    at: Date;
    /**
     * start, webhook, polling, update or menu
     */
    where: string;
    code: string;
    detail: string;
};

export type TelegramMiniApp = {
    enabled: boolean;
    /**
     * The owner's own address; null means the default one
     */
    url: string | null;
    defaultUrl: string;
    effectiveUrl: string;
    /**
     * Whether the bot offers web_app buttons right now
     */
    buttons: boolean;
    menuButton: boolean;
    menuLabel: string;
};

export type TelegramMiniAppCheck = {
    url: string;
    reachable: boolean;
    status: number | null;
    reason: 'not_https' | 'refused' | 'network' | null;
};

export type TelegramMiniAppChoice = {
    enabled: boolean;
    menuButton: boolean;
    menuLabel: string;
};

export type TelegramMiniAppUrl = {
    /**
     * null returns to the default address
     */
    url: string | null;
};

export type TelegramMode = 'webhook' | 'polling' | 'off';

export type TelegramModeChoice = {
    /**
     * null returns to TELEGRAM_MODE
     */
    mode: TelegramMode | null;
};

export type TelegramProfile = {
    identity: {
        username: string;
        name: string;
    } | null;
    /**
     * A data URL; the token never reaches the browser
     */
    avatar: string | null;
    error: string | null;
};

export type TelegramReach = {
    /**
     * Since when the bot cannot write to the owner; null while it can or while it is off
     */
    blockedSince: Date | null;
    /**
     * Named only while blocked, to open the chat
     */
    botUsername: string | null;
};

export type TelegramSettings = {
    widgets: boolean;
    usage: boolean;
};

export type TelegramSettingsChange = {
    widgets?: boolean;
    usage?: boolean;
};

export type TelegramStrangers = {
    items: Array<{
        telegramId: string;
        username: string | null;
        name: string;
        attempts: number;
        firstSeenAt: Date;
        lastSeenAt: Date;
    }>;
};

export type TelegramToken = {
    token: string;
};

export type Theme = {
    id: string;
    name: string;
    tokens: ThemeTokens;
    warnings: Array<ThemeWarning>;
};

export type ThemeInput = {
    name: string;
    tokens: ThemeTokensInput;
};

export type ThemeList = {
    builtIn: ThemeTokens;
    themes: Array<Theme>;
    packaged: Array<PackagedTheme>;
    activeId: string | null;
};

export type ThemeTokens = {
    dark: {
        bg: string;
        surface: string;
        surfaceWarm: string;
        fg: string;
        muted: string;
        meta: string;
        border: string;
        accent: string;
        accentOn: string;
        accentText: string;
        success: string;
        warn: string;
        danger: string;
        shadow: string;
        series?: Array<string>;
    };
    light: {
        bg: string;
        surface: string;
        surfaceWarm: string;
        fg: string;
        muted: string;
        meta: string;
        border: string;
        accent: string;
        accentOn: string;
        accentText: string;
        success: string;
        warn: string;
        danger: string;
        shadow: string;
        series?: Array<string>;
    };
    radius: {
        card: number;
        control: number;
        small: number;
    };
    shadows: {
        card: number;
        raised: number;
    };
    aurora: number;
    fonts?: {
        sans?: string;
        mono?: string;
    };
};

export type ThemeTokensInput = {
    dark: {
        bg: string;
        surface: string;
        surfaceWarm: string;
        fg: string;
        muted: string;
        meta: string;
        border: string;
        accent: string;
        accentOn: string;
        accentText: string;
        success: string;
        warn: string;
        danger: string;
        shadow: string;
        series?: Array<string>;
    };
    light: {
        bg: string;
        surface: string;
        surfaceWarm: string;
        fg: string;
        muted: string;
        meta: string;
        border: string;
        accent: string;
        accentOn: string;
        accentText: string;
        success: string;
        warn: string;
        danger: string;
        shadow: string;
        series?: Array<string>;
    };
    radius: {
        card: number;
        control: number;
        small: number;
    };
    shadows: {
        card: number;
        raised: number;
    };
    aurora: number;
    fonts?: {
        sans?: string;
        mono?: string;
    };
};

export type ThemeWarning = {
    mode: 'dark' | 'light';
    text: string;
    background: string;
    ratio: number;
};

export type ThinkingLevel = 'off' | 'on' | 'low' | 'medium' | 'high';

export type ToolActivity = {
    id: string;
    runId: string;
    name: string;
    kind: 'read' | 'write' | 'destructive' | 'plan' | 'ask';
    status: 'pending' | 'ok' | 'error' | 'declined' | 'expired' | 'undone';
    title: string;
    working: boolean;
    undoable: boolean;
    withoutCard: boolean;
    artifact: ArtifactRef | null;
    view: {
        [key: string]: unknown;
    } | null;
    card: {
        preview: {
            [key: string]: unknown;
        } | null;
        answer: string | null;
        decidedAt: Date | null;
    } | null;
    createdAt: Date;
};

export type ToolCall = {
    id: string;
    name: string;
    title: string;
    kind: 'read' | 'write' | 'destructive' | 'plan' | 'ask';
    status: 'pending' | 'ok' | 'error' | 'declined' | 'expired' | 'undone';
    preview: ToolPreview | null;
    reversible: boolean;
    undoUntil: Date | null;
    group: string | null;
};

export type ToolCallDecision = {
    id: string;
    name: string;
    title: string;
    kind: 'read' | 'write' | 'destructive' | 'plan' | 'ask';
    status: 'pending' | 'ok' | 'error' | 'declined' | 'expired' | 'undone';
    preview: ToolPreview | null;
    reversible: boolean;
    undoUntil: Date | null;
    group: string | null;
    continuationRunId: string | null;
};

export type ToolCallDecisionBody = {
    approve: boolean;
};

export type ToolPreview = {
    kind: 'summary';
    text: string;
} | {
    kind: 'properties';
    rows: Array<{
        label: string;
        value: string;
    }>;
} | {
    kind: 'plan';
    steps: Array<{
        text: string;
        action: 'read' | 'write' | 'delete';
        status: 'pending' | 'in_progress' | 'done' | 'skipped';
    }>;
} | {
    kind: 'question';
    question: string;
    options: Array<string>;
    multiple: boolean;
    allowCustom: boolean;
};

export type TotpCode = {
    code: string;
};

export type TotpEnabled = {
    recoveryCodes: Array<string>;
};

export type TotpSetup = {
    secret: string;
    otpauthUrl: string;
};

export type Tour = {
    seen: Array<string>;
    done: boolean;
};

export type TourFinish = {
    /**
     * The owner skipped what was left
     */
    skipped: boolean;
};

export type TourStepPassed = {
    step: string;
};

export type TranscribeBody = {
    contentBase64: string;
    mime?: string;
    fileName?: string;
};

export type Transcript = {
    text: string;
};

export type TrustModulePackage = {
    confirmUnsigned?: boolean;
};

export type TrustModuleResult = {
    id: string;
    moduleId: string;
    slug: string;
    name: {
        ru: string;
        en: string;
    };
    description: {
        ru: string;
        en: string;
    };
    version: string;
    author: string;
    license: string;
    tile: {
        color: string;
        icon: string;
    };
    trust: 'builtin' | 'trusted' | 'isolated';
    status: 'installed' | 'active' | 'disabled' | 'error';
    lastError: string | null;
    signature: 'signed' | 'unsigned' | 'invalid';
    publisherKey: string | null;
    official: boolean;
    permissions: Array<{
        id: 'network' | 'web' | 'secrets' | 'vault' | 'attachments' | 'oauth' | 'ai' | 'aiProvider' | 'scheduler' | 'artifacts' | 'notify' | 'notifyUrgent' | 'events' | 'modules' | 'telegramInbox' | 'memory' | 'calendar' | 'calendarWrite' | 'shares';
        items: Array<string>;
        elevated: boolean;
        limit: number | null;
    }>;
    grants: Array<{
        id: 'artifacts' | 'aiProvider' | 'attachments';
        hosts: Array<string>;
        grantedAt: Date | null;
    }>;
    configurable: boolean;
    dependencies: {
        [key: string]: string;
    };
    installedAt: Date;
    updatedAt: Date;
    confirmation: 'done' | 'telegram';
};

export type UpdateAiProviderBody = {
    name: string;
    apiKey?: string;
    baseUrl?: string;
    options?: {
        [key: string]: boolean;
    };
    params?: {
        [key: string]: string;
    };
    allowPrivateAddress?: boolean;
};

export type UpdateArtifactBody = {
    title?: string;
    tags?: Array<string>;
    pinned?: boolean;
};

export type UpdateCalendar = {
    name?: string;
    color?: 'amber' | 'rose' | 'orange' | 'lime' | 'emerald' | 'teal' | 'sky' | 'indigo' | 'violet' | 'slate';
    isDefault?: boolean;
};

export type UpdateCalendarEvent = {
    calendarId?: string;
    title?: string;
    notes?: string;
    location?: string;
    allDay?: boolean;
    start?: string;
    end?: string;
    timeZone?: string;
    rrule?: string | null;
    busy?: boolean;
    reminders?: Array<number>;
    ref?: {
        type: string;
        id: string;
    } | null;
    scope?: 'all' | 'this';
    occurrence?: string;
};

export type UpdateConversationBody = {
    title?: string | null;
    mode?: 'hub' | 'memory' | 'clean';
    model?: ModelChoiceInput | null;
    thinking?: ThinkingLevel | null;
    webSearch?: boolean;
    archived?: boolean;
    pinned?: boolean;
    projectId?: string | null;
};

export type UpdateJob = {
    title?: string;
    instruction?: string;
    rrule?: string;
    time?: string;
    timeZone?: string;
    skipHolidays?: boolean;
    modelRole?: 'chat' | 'fast';
    sources?: Array<string>;
    delivery?: 'main' | 'chat';
    format?: 'auto' | 'digest' | 'text' | 'file';
    runBudgetRub?: number | null;
    monthBudgetRub?: number | null;
    adjustments?: string;
    paused?: boolean;
    pausedUntil?: string | null;
};

export type UpdateProjectBody = {
    title?: string;
    instruction?: string;
    tag?: string;
    mode?: 'hub' | 'memory' | 'clean';
    model?: ModelChoiceInput | null;
    pinned?: boolean;
};

export type UpdateSharedCalendarEvent = {
    calendarId?: string;
    title?: string;
    notes?: string;
    location?: string;
    allDay?: boolean;
    start?: string;
    end?: string;
    timeZone?: string;
    rrule?: string | null;
    busy?: boolean;
    reminders?: Array<number>;
    ref?: {
        type: string;
        id: string;
    } | null;
    scope?: 'all' | 'this';
    occurrence?: string;
};

export type UpdateWebSourceBody = {
    title?: string;
    url?: string;
    enabled?: boolean;
};

export type UploadAttachmentBody = {
    fileName: string;
    mime?: string;
    contentBase64: string;
    conversationId?: string;
};

export type UsageBreakdown = {
    by: 'role' | 'model' | 'provider' | 'source';
    rows: Array<{
        key: string;
        rub: number;
        usd: number;
        billed: number;
        calls: number;
        tokens: number;
        unknown: number;
    }>;
};

export type UsageModuleCalls = {
    calls: Array<{
        id: string;
        createdAt: Date;
        automation: string | null;
        role: 'chat' | 'fast' | 'search' | 'vision' | 'voice' | 'image' | 'tts';
        model: string;
        tokens: number;
        rub: number;
        usd: number;
        billed: number;
        unknown: boolean;
    }>;
    older: boolean;
};

export type UsageSummary = {
    today: {
        rub: number;
        usd: number;
        billed: number;
        unknown: number;
    };
    period: {
        rub: number;
        usd: number;
        billed: number;
        unknown: number;
    };
    periodStart: Date;
    periodEnd: Date;
    forecastRub: number | null;
    forecastUsd: number | null;
    forecastBilled: number | null;
    units: Array<string>;
    exhaustedAt: Date | null;
    dailyLimitRub: number | null;
    periodLimitRub: number | null;
    exhausted: 'day' | 'period' | null;
    days: Array<{
        date: string;
        rub: number;
        usd: number;
        billed: number;
        unknown: number;
    }>;
};

export type UsageTarget = {
    key: string;
    title: string;
    moduleName: string | null;
    rub: number;
    usd: number;
    billed: number;
    calls: number;
    tokens: number;
    unknown: number;
    dailyLimitRub: number | null;
    periodLimitRub: number | null;
    todayRub: number;
    periodRub: number;
    exhausted: 'day' | 'period' | null;
    dailyTokens: number | null;
    tokensToday: number | null;
};

export type UsageTargets = {
    modules: Array<UsageTarget>;
    automations: Array<UsageTarget>;
};

export type UsageTop = {
    chats: Array<{
        id: string;
        title: string | null;
        rub: number;
        usd: number;
        billed: number;
        calls: number;
        unknown: number;
    }>;
    jobs: Array<{
        id: string;
        title: string | null;
        rub: number;
        usd: number;
        billed: number;
        calls: number;
        unknown: number;
    }>;
};

export type ViewActionBody = {
    action: {
        tool: string;
        input?: unknown;
    } | {
        open: string;
        params?: unknown;
    };
};

export type ViewActionResult = {
    outcome: 'done' | 'pending' | 'failed';
    toolCall: ToolCall;
};

export type VoiceReplies = {
    mode: 'never' | 'command' | 'voice' | 'always';
    voice: string;
    speed: number;
};

export type VoiceRepliesInput = {
    mode: 'never' | 'command' | 'voice' | 'always';
    voice: string;
    speed: number;
};

export type WebSource = {
    id: string;
    slug: string;
    title: string;
    url: string;
    enabled: boolean;
    createdAt: Date;
};

export type WebSourceList = {
    builtin: Array<BuiltinSource>;
    custom: Array<WebSource>;
};

export type Welcome = {
    step: number;
    steps: Array<string>;
    done: boolean;
};

export type WelcomeProgress = {
    step: number;
};

export type GetSystemInfoData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/system/info';
};

export type GetSystemInfoErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetSystemInfoError = GetSystemInfoErrors[keyof GetSystemInfoErrors];

export type GetSystemInfoResponses = {
    /**
     * Name and version of this instance
     */
    200: SystemInfo;
};

export type GetSystemInfoResponse = GetSystemInfoResponses[keyof GetSystemInfoResponses];

export type ListMyModulesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/modules/mine';
};

export type ListMyModulesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListMyModulesError = ListMyModulesErrors[keyof ListMyModulesErrors];

export type ListMyModulesResponses = {
    /**
     * Installed modules and what each is to this account
     */
    200: MyModuleList;
};

export type ListMyModulesResponse = ListMyModulesResponses[keyof ListMyModulesResponses];

export type SwitchMyModuleData = {
    body: SwitchMyModule;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/mine/{slug}';
};

export type SwitchMyModuleErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_NOT_ALLOWED
     */
    403: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * CONFLICT
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SwitchMyModuleError = SwitchMyModuleErrors[keyof SwitchMyModuleErrors];

export type SwitchMyModuleResponses = {
    /**
     * Switch a module on or off for this account alone
     */
    200: MyModuleList;
};

export type SwitchMyModuleResponse = SwitchMyModuleResponses[keyof SwitchMyModuleResponses];

export type ListModuleRegistryData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/modules/registry';
};

export type ListModuleRegistryErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListModuleRegistryError = ListModuleRegistryErrors[keyof ListModuleRegistryErrors];

export type ListModuleRegistryResponses = {
    /**
     * Active modules with their frontend entry points
     */
    200: ModuleRegistry;
};

export type ListModuleRegistryResponse = ListModuleRegistryResponses[keyof ListModuleRegistryResponses];

export type ListModuleCountersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/modules/counters';
};

export type ListModuleCountersErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListModuleCountersError = ListModuleCountersErrors[keyof ListModuleCountersErrors];

export type ListModuleCountersResponses = {
    /**
     * What waits for the owner in each module (overdue, unanswered), for the menu
     */
    200: ModuleCounters;
};

export type ListModuleCountersResponse = ListModuleCountersResponses[keyof ListModuleCountersResponses];

export type ListModulePackagesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/modules/packages';
};

export type ListModulePackagesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListModulePackagesError = ListModulePackagesErrors[keyof ListModulePackagesErrors];

export type ListModulePackagesResponses = {
    /**
     * Installed packages with trust level, signature, permissions, status and last error
     */
    200: ModulePackageList;
};

export type ListModulePackagesResponse = ListModulePackagesResponses[keyof ListModulePackagesResponses];

export type InstallModulePackageData = {
    body: InstallModulePackage;
    path?: never;
    query?: never;
    url: '/api/modules/packages';
};

export type InstallModulePackageErrors = {
    /**
     * MODULE_PACKAGE_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_BUILD_CHANGED, MODULE_GRANT_NOT_APPLICABLE, MODULE_HAS_DEPENDENTS, MODULE_INCOMPATIBLE, MODULE_PERMISSIONS_UNCONFIRMED, MODULE_SIGNATURE_UNCONFIRMED, MODULE_TRUST_FIXED
     */
    409: ProblemDetails;
    /**
     * MODULE_INSTALL_FAILED
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_TRUST_UNSENT
     */
    502: ProblemDetails;
};

export type InstallModulePackageError = InstallModulePackageErrors[keyof InstallModulePackageErrors];

export type InstallModulePackageResponses = {
    /**
     * Install a package from a .mosaicmod file, or update an installed one
     */
    201: ModulePackage;
};

export type InstallModulePackageResponse = InstallModulePackageResponses[keyof InstallModulePackageResponses];

export type ReviewModulePackageData = {
    body: ReviewModulePackage;
    path?: never;
    query?: never;
    url: '/api/modules/packages/review';
};

export type ReviewModulePackageErrors = {
    /**
     * MODULE_PACKAGE_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_BUILD_CHANGED, MODULE_GRANT_NOT_APPLICABLE, MODULE_HAS_DEPENDENTS, MODULE_INCOMPATIBLE, MODULE_PERMISSIONS_UNCONFIRMED, MODULE_SIGNATURE_UNCONFIRMED, MODULE_TRUST_FIXED
     */
    409: ProblemDetails;
    /**
     * MODULE_INSTALL_FAILED
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_TRUST_UNSENT
     */
    502: ProblemDetails;
};

export type ReviewModulePackageError = ReviewModulePackageErrors[keyof ReviewModulePackageErrors];

export type ReviewModulePackageResponses = {
    /**
     * What installing a package file would ask of the owner: rights against the installed version, signature and needed modules; nothing is installed
     */
    200: ModulePackageReview;
};

export type ReviewModulePackageResponse = ReviewModulePackageResponses[keyof ReviewModulePackageResponses];

export type EnableModulePackageData = {
    body?: never;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}/enable';
};

export type EnableModulePackageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type EnableModulePackageError = EnableModulePackageErrors[keyof EnableModulePackageErrors];

export type EnableModulePackageResponses = {
    /**
     * Switch a package on
     */
    200: ModulePackage;
};

export type EnableModulePackageResponse = EnableModulePackageResponses[keyof EnableModulePackageResponses];

export type DisableModulePackageData = {
    body?: never;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}/disable';
};

export type DisableModulePackageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DisableModulePackageError = DisableModulePackageErrors[keyof DisableModulePackageErrors];

export type DisableModulePackageResponses = {
    /**
     * Switch a package off; its data stays
     */
    200: ModulePackage;
};

export type DisableModulePackageResponse = DisableModulePackageResponses[keyof DisableModulePackageResponses];

export type TrustModulePackageData = {
    body: TrustModulePackage;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}/trust';
};

export type TrustModulePackageErrors = {
    /**
     * MODULE_PACKAGE_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_BUILD_CHANGED, MODULE_GRANT_NOT_APPLICABLE, MODULE_HAS_DEPENDENTS, MODULE_INCOMPATIBLE, MODULE_PERMISSIONS_UNCONFIRMED, MODULE_SIGNATURE_UNCONFIRMED, MODULE_TRUST_FIXED
     */
    409: ProblemDetails;
    /**
     * MODULE_INSTALL_FAILED
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_TRUST_UNSENT
     */
    502: ProblemDetails;
};

export type TrustModulePackageError = TrustModulePackageErrors[keyof TrustModulePackageErrors];

export type TrustModulePackageResponses = {
    /**
     * Promote an isolated package to trusted: its backend then runs inside the hub
     */
    200: TrustModuleResult;
};

export type TrustModulePackageResponse = TrustModulePackageResponses[keyof TrustModulePackageResponses];

export type RevokeModulePermissionData = {
    body?: never;
    path: {
        grant: 'artifacts' | 'aiProvider' | 'attachments';
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}/grants/{grant}';
};

export type RevokeModulePermissionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RevokeModulePermissionError = RevokeModulePermissionErrors[keyof RevokeModulePermissionErrors];

export type RevokeModulePermissionResponses = {
    /**
     * Take a right back from an isolated package; its very next call is refused
     */
    200: ModulePackage;
};

export type RevokeModulePermissionResponse = RevokeModulePermissionResponses[keyof RevokeModulePermissionResponses];

export type GrantModulePermissionData = {
    body?: never;
    path: {
        grant: 'artifacts' | 'aiProvider' | 'attachments';
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}/grants/{grant}';
};

export type GrantModulePermissionErrors = {
    /**
     * MODULE_PACKAGE_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_BUILD_CHANGED, MODULE_GRANT_NOT_APPLICABLE, MODULE_HAS_DEPENDENTS, MODULE_INCOMPATIBLE, MODULE_PERMISSIONS_UNCONFIRMED, MODULE_SIGNATURE_UNCONFIRMED, MODULE_TRUST_FIXED
     */
    409: ProblemDetails;
    /**
     * MODULE_INSTALL_FAILED
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_TRUST_UNSENT
     */
    502: ProblemDetails;
};

export type GrantModulePermissionError = GrantModulePermissionErrors[keyof GrantModulePermissionErrors];

export type GrantModulePermissionResponses = {
    /**
     * Allow an isolated package a right it declares: the artifact library or an AI provider
     */
    200: ModulePackage;
};

export type GrantModulePermissionResponse = GrantModulePermissionResponses[keyof GrantModulePermissionResponses];

export type RemoveModulePackageData = {
    body?: never;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}';
};

export type RemoveModulePackageErrors = {
    /**
     * MODULE_PACKAGE_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_BUILD_CHANGED, MODULE_GRANT_NOT_APPLICABLE, MODULE_HAS_DEPENDENTS, MODULE_INCOMPATIBLE, MODULE_PERMISSIONS_UNCONFIRMED, MODULE_SIGNATURE_UNCONFIRMED, MODULE_TRUST_FIXED
     */
    409: ProblemDetails;
    /**
     * MODULE_INSTALL_FAILED
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_TRUST_UNSENT
     */
    502: ProblemDetails;
};

export type RemoveModulePackageError = RemoveModulePackageErrors[keyof RemoveModulePackageErrors];

export type RemoveModulePackageResponses = {
    /**
     * Remove a package and its files; its data in schema mod_<slug> stays
     */
    204: void;
};

export type RemoveModulePackageResponse = RemoveModulePackageResponses[keyof RemoveModulePackageResponses];

export type RemoveModulePackageWithDataData = {
    body?: never;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}/data';
};

export type RemoveModulePackageWithDataErrors = {
    /**
     * MODULE_PACKAGE_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_BUILD_CHANGED, MODULE_GRANT_NOT_APPLICABLE, MODULE_HAS_DEPENDENTS, MODULE_INCOMPATIBLE, MODULE_PERMISSIONS_UNCONFIRMED, MODULE_SIGNATURE_UNCONFIRMED, MODULE_TRUST_FIXED
     */
    409: ProblemDetails;
    /**
     * MODULE_INSTALL_FAILED
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_TRUST_UNSENT
     */
    502: ProblemDetails;
};

export type RemoveModulePackageWithDataError = RemoveModulePackageWithDataErrors[keyof RemoveModulePackageWithDataErrors];

export type RemoveModulePackageWithDataResponses = {
    /**
     * Remove a package, its files and its data: the schema mod_<slug> is dropped
     */
    204: void;
};

export type RemoveModulePackageWithDataResponse = RemoveModulePackageWithDataResponses[keyof RemoveModulePackageWithDataResponses];

export type ListModuleSourcesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/studio/modules';
};

export type ListModuleSourcesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListModuleSourcesError = ListModuleSourcesErrors[keyof ListModuleSourcesErrors];

export type ListModuleSourcesResponses = {
    /**
     * Modules the agent wrote and built, with the rights each build asks for
     */
    200: ModuleSourceList;
};

export type ListModuleSourcesResponse = ListModuleSourcesResponses[keyof ListModuleSourcesResponses];

export type GetModuleSourceFilesData = {
    body?: never;
    path: {
        name: string;
    };
    query?: never;
    url: '/api/studio/modules/{name}/files';
};

export type GetModuleSourceFilesErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetModuleSourceFilesError = GetModuleSourceFilesErrors[keyof GetModuleSourceFilesErrors];

export type GetModuleSourceFilesResponses = {
    /**
     * The sources of a module the agent wrote, to be read before installing
     */
    200: ModuleSourceFiles;
};

export type GetModuleSourceFilesResponse = GetModuleSourceFilesResponses[keyof GetModuleSourceFilesResponses];

export type InstallModuleSourceData = {
    body: InstallModuleSource;
    path: {
        name: string;
    };
    query?: never;
    url: '/api/studio/modules/{name}/install';
};

export type InstallModuleSourceErrors = {
    /**
     * MODULE_PACKAGE_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_BUILD_CHANGED, MODULE_GRANT_NOT_APPLICABLE, MODULE_HAS_DEPENDENTS, MODULE_INCOMPATIBLE, MODULE_PERMISSIONS_UNCONFIRMED, MODULE_SIGNATURE_UNCONFIRMED, MODULE_TRUST_FIXED
     */
    409: ProblemDetails;
    /**
     * MODULE_INSTALL_FAILED
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_TRUST_UNSENT
     */
    502: ProblemDetails;
};

export type InstallModuleSourceError = InstallModuleSourceErrors[keyof InstallModuleSourceErrors];

export type InstallModuleSourceResponses = {
    /**
     * Install the build of a module the agent wrote; it always runs isolated
     */
    201: ModulePackage;
};

export type InstallModuleSourceResponse = InstallModuleSourceResponses[keyof InstallModuleSourceResponses];

export type DiscardModuleSourceData = {
    body?: never;
    path: {
        name: string;
    };
    query?: never;
    url: '/api/studio/modules/{name}';
};

export type DiscardModuleSourceErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DiscardModuleSourceError = DiscardModuleSourceErrors[keyof DiscardModuleSourceErrors];

export type DiscardModuleSourceResponses = {
    /**
     * Delete the sources and builds of a module the agent wrote; an installed one stays
     */
    204: void;
};

export type DiscardModuleSourceResponse = DiscardModuleSourceResponses[keyof DiscardModuleSourceResponses];

export type GetModuleSettingsData = {
    body?: never;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}/settings';
};

export type GetModuleSettingsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetModuleSettingsError = GetModuleSettingsErrors[keyof GetModuleSettingsErrors];

export type GetModuleSettingsResponses = {
    /**
     * The settings form of a module; secrets only say whether they are set
     */
    200: ModuleSettingsForm;
};

export type GetModuleSettingsResponse = GetModuleSettingsResponses[keyof GetModuleSettingsResponses];

export type SaveModuleSettingsData = {
    body: SaveModuleSettings;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/packages/{slug}/settings';
};

export type SaveModuleSettingsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SaveModuleSettingsError = SaveModuleSettingsErrors[keyof SaveModuleSettingsErrors];

export type SaveModuleSettingsResponses = {
    /**
     * Save settings and secrets of a module; nothing is written unless every value fits
     */
    200: ModuleSettingsForm;
};

export type SaveModuleSettingsResponse = SaveModuleSettingsResponses[keyof SaveModuleSettingsResponses];

export type ListNotificationsData = {
    body?: never;
    path?: never;
    query?: {
        limit?: number;
    };
    url: '/api/notifications';
};

export type ListNotificationsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListNotificationsError = ListNotificationsErrors[keyof ListNotificationsErrors];

export type ListNotificationsResponses = {
    /**
     * The newest notifications and how many are unread
     */
    200: NotificationList;
};

export type ListNotificationsResponse = ListNotificationsResponses[keyof ListNotificationsResponses];

export type GetNotificationSettingsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/notifications/settings';
};

export type GetNotificationSettingsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetNotificationSettingsError = GetNotificationSettingsErrors[keyof GetNotificationSettingsErrors];

export type GetNotificationSettingsResponses = {
    /**
     * Quiet hours and focus mode for Telegram messages
     */
    200: NotificationSettings;
};

export type GetNotificationSettingsResponse = GetNotificationSettingsResponses[keyof GetNotificationSettingsResponses];

export type SetNotificationSettingsData = {
    body: NotificationSettingsBody;
    path?: never;
    query?: never;
    url: '/api/notifications/settings';
};

export type SetNotificationSettingsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetNotificationSettingsError = SetNotificationSettingsErrors[keyof SetNotificationSettingsErrors];

export type SetNotificationSettingsResponses = {
    /**
     * Set the daily quiet window; critical messages still go through
     */
    200: NotificationSettings;
};

export type SetNotificationSettingsResponse = SetNotificationSettingsResponses[keyof SetNotificationSettingsResponses];

export type SetNotificationFocusData = {
    body: NotificationFocus;
    path?: never;
    query?: never;
    url: '/api/notifications/focus';
};

export type SetNotificationFocusErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetNotificationFocusError = SetNotificationFocusErrors[keyof SetNotificationFocusErrors];

export type SetNotificationFocusResponses = {
    /**
     * Hold Telegram messages back for a while, or end that early
     */
    200: NotificationSettings;
};

export type SetNotificationFocusResponse = SetNotificationFocusResponses[keyof SetNotificationFocusResponses];

export type MarkAllNotificationsReadData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/notifications/read-all';
};

export type MarkAllNotificationsReadErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type MarkAllNotificationsReadError = MarkAllNotificationsReadErrors[keyof MarkAllNotificationsReadErrors];

export type MarkAllNotificationsReadResponses = {
    /**
     * Mark every notification read
     */
    201: NotificationsMarked;
};

export type MarkAllNotificationsReadResponse = MarkAllNotificationsReadResponses[keyof MarkAllNotificationsReadResponses];

export type MarkNotificationReadData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/notifications/{id}/read';
};

export type MarkNotificationReadErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type MarkNotificationReadError = MarkNotificationReadErrors[keyof MarkNotificationReadErrors];

export type MarkNotificationReadResponses = {
    /**
     * Mark one notification read
     */
    201: NotificationsMarked;
};

export type MarkNotificationReadResponse = MarkNotificationReadResponses[keyof MarkNotificationReadResponses];

export type RemoveNotificationData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/notifications/{id}';
};

export type RemoveNotificationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RemoveNotificationError = RemoveNotificationErrors[keyof RemoveNotificationErrors];

export type RemoveNotificationResponses = {
    /**
     * Take a notification out of the list; one not yet sent to Telegram is not sent
     */
    200: NotificationsRemoved;
};

export type RemoveNotificationResponse = RemoveNotificationResponses[keyof RemoveNotificationResponses];

export type RunNotificationActionData = {
    body?: never;
    path: {
        index: number;
        id: string;
    };
    query?: never;
    url: '/api/notifications/{id}/actions/{index}';
};

export type RunNotificationActionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RunNotificationActionError = RunNotificationActionErrors[keyof RunNotificationActionErrors];

export type RunNotificationActionResponses = {
    /**
     * Press a button of a notification that runs a tool, under the write policy of the agent
     */
    200: NotificationActionResult;
};

export type RunNotificationActionResponse = RunNotificationActionResponses[keyof RunNotificationActionResponses];

export type ListAutomationsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/automations';
};

export type ListAutomationsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAutomationsError = ListAutomationsErrors[keyof ListAutomationsErrors];

export type ListAutomationsResponses = {
    /**
     * Jobs and repeating schedules that run on their own
     */
    200: AutomationList;
};

export type ListAutomationsResponse = ListAutomationsResponses[keyof ListAutomationsResponses];

export type UpdateAutomationData = {
    body: AutomationPatch;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/automations/{id}';
};

export type UpdateAutomationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateAutomationError = UpdateAutomationErrors[keyof UpdateAutomationErrors];

export type UpdateAutomationResponses = {
    /**
     * Pause or resume an automation, move the time of a daily job or skip public holidays
     */
    200: Automation;
};

export type UpdateAutomationResponse = UpdateAutomationResponses[keyof UpdateAutomationResponses];

export type RunModuleAutomationData = {
    body?: never;
    path: {
        key: string;
        slug: string;
    };
    query?: never;
    url: '/api/automations/module/{slug}/{key}/run';
};

export type RunModuleAutomationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RunModuleAutomationError = RunModuleAutomationErrors[keyof RunModuleAutomationErrors];

export type RunModuleAutomationResponses = {
    /**
     * Start an automation of a module now, whatever its schedule says
     */
    202: AutomationRun;
};

export type RunModuleAutomationResponse = RunModuleAutomationResponses[keyof RunModuleAutomationResponses];

export type SearchData = {
    body?: never;
    path?: never;
    query: {
        q: string;
        limit?: number;
    };
    url: '/api/search';
};

export type SearchErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SearchError = SearchErrors[keyof SearchErrors];

export type SearchResponses = {
    /**
     * Search the modules, chats, projects, artifacts, the calendar, memory files and jobs
     */
    200: SearchResults;
};

export type SearchResponse = SearchResponses[keyof SearchResponses];

export type ListAuditData = {
    body?: never;
    path?: never;
    query?: {
        category?: string;
        source?: 'web' | 'miniapp' | 'telegram' | 'agent' | 'automation' | 'module' | 'mcp' | 'api' | 'system';
        moduleId?: string;
        result?: 'success' | 'failed';
        q?: string;
        from?: Date;
        to?: Date;
        performer?: 'owner' | 'agent' | 'system';
        cursor?: string;
        limit?: number;
    };
    url: '/api/audit';
};

export type ListAuditErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAuditError = ListAuditErrors[keyof ListAuditErrors];

export type ListAuditResponses = {
    /**
     * Audit entries, newest first, with filters and a cursor
     */
    200: AuditList;
};

export type ListAuditResponse = ListAuditResponses[keyof ListAuditResponses];

export type ExportAuditData = {
    body: AuditExportRequest;
    path?: never;
    query?: never;
    url: '/api/audit/export';
};

export type ExportAuditErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ExportAuditError = ExportAuditErrors[keyof ExportAuditErrors];

export type ExportAuditResponses = {
    /**
     * The entries that match the filters as a CSV or JSON file
     */
    201: AuditExport;
};

export type ExportAuditResponse = ExportAuditResponses[keyof ExportAuditResponses];

export type ListAdminAuditData = {
    body?: never;
    path?: never;
    query?: {
        accountId?: string;
        cursor?: string;
        limit?: number;
    };
    url: '/api/audit/administrators';
};

export type ListAdminAuditErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAdminAuditError = ListAdminAuditErrors[keyof ListAdminAuditErrors];

export type ListAdminAuditResponses = {
    /**
     * What administrators did to accounts and to the hub: who, what, when and to whom, never content
     */
    200: AdminAuditList;
};

export type ListAdminAuditResponse = ListAdminAuditResponses[keyof ListAdminAuditResponses];

export type GetAuditStorageData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/audit/storage';
};

export type GetAuditStorageErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAuditStorageError = GetAuditStorageErrors[keyof GetAuditStorageErrors];

export type GetAuditStorageResponses = {
    /**
     * How long the audit log is kept and how much it holds
     */
    200: AuditStorage;
};

export type GetAuditStorageResponse = GetAuditStorageResponses[keyof GetAuditStorageResponses];

export type UpdateAuditStorageData = {
    body: AuditStorageUpdate;
    path?: never;
    query?: never;
    url: '/api/audit/storage';
};

export type UpdateAuditStorageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateAuditStorageError = UpdateAuditStorageErrors[keyof UpdateAuditStorageErrors];

export type UpdateAuditStorageResponses = {
    /**
     * Choose how long the audit log is kept; null goes back to the default of the server. Shortening it needs a fresh code while the second factor is on
     */
    200: AuditStorage;
};

export type UpdateAuditStorageResponse = UpdateAuditStorageResponses[keyof UpdateAuditStorageResponses];

export type GetAuditEntryData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/audit/{id}';
};

export type GetAuditEntryErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAuditEntryError = GetAuditEntryErrors[keyof GetAuditEntryErrors];

export type GetAuditEntryResponses = {
    /**
     * One audit entry
     */
    200: AuditEntry;
};

export type GetAuditEntryResponse = GetAuditEntryResponses[keyof GetAuditEntryResponses];

export type GetUsageSummaryData = {
    body?: never;
    path?: never;
    query?: {
        days?: number;
        unit?: string;
    };
    url: '/api/usage/summary';
};

export type GetUsageSummaryErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetUsageSummaryError = GetUsageSummaryErrors[keyof GetUsageSummaryErrors];

export type GetUsageSummaryResponses = {
    /**
     * Spending today and in the budget period, a forecast and a daily series
     */
    200: UsageSummary;
};

export type GetUsageSummaryResponse = GetUsageSummaryResponses[keyof GetUsageSummaryResponses];

export type GetUsageTopData = {
    body?: never;
    path?: never;
    query?: {
        days?: number;
        unit?: string;
    };
    url: '/api/usage/top';
};

export type GetUsageTopErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetUsageTopError = GetUsageTopErrors[keyof GetUsageTopErrors];

export type GetUsageTopResponses = {
    /**
     * The dearest chats and jobs of the last days
     */
    200: UsageTop;
};

export type GetUsageTopResponse = GetUsageTopResponses[keyof GetUsageTopResponses];

export type GetUsageBreakdownData = {
    body?: never;
    path?: never;
    query?: {
        days?: number;
        unit?: string;
        by?: 'role' | 'model' | 'provider' | 'source';
    };
    url: '/api/usage/breakdown';
};

export type GetUsageBreakdownErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetUsageBreakdownError = GetUsageBreakdownErrors[keyof GetUsageBreakdownErrors];

export type GetUsageBreakdownResponses = {
    /**
     * The spending of the last days cut by role, model, provider or source
     */
    200: UsageBreakdown;
};

export type GetUsageBreakdownResponse = GetUsageBreakdownResponses[keyof GetUsageBreakdownResponses];

export type GetUsageTargetsData = {
    body?: never;
    path?: never;
    query?: {
        days?: number;
        unit?: string;
    };
    url: '/api/usage/targets';
};

export type GetUsageTargetsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetUsageTargetsError = GetUsageTargetsErrors[keyof GetUsageTargetsErrors];

export type GetUsageTargetsResponses = {
    /**
     * What modules and automations spent in the last days and the limits of their own
     */
    200: UsageTargets;
};

export type GetUsageTargetsResponse = GetUsageTargetsResponses[keyof GetUsageTargetsResponses];

export type GetModuleCallsData = {
    body?: never;
    path: {
        slug: string;
    };
    query?: {
        days?: number;
        unit?: string;
    };
    url: '/api/usage/modules/{slug}/calls';
};

export type GetModuleCallsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetModuleCallsError = GetModuleCallsErrors[keyof GetModuleCallsErrors];

export type GetModuleCallsResponses = {
    /**
     * The latest model calls of one module
     */
    200: UsageModuleCalls;
};

export type GetModuleCallsResponse = GetModuleCallsResponses[keyof GetModuleCallsResponses];

export type SetSpendingLimitData = {
    body: SpendingLimitInput;
    path?: never;
    query?: never;
    url: '/api/usage/limits';
};

export type SetSpendingLimitErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetSpendingLimitError = SetSpendingLimitErrors[keyof SetSpendingLimitErrors];

export type SetSpendingLimitResponses = {
    /**
     * Set the limits of one module or automation in roubles; both empty removes them
     */
    200: SpendingLimit;
};

export type SetSpendingLimitResponse = SetSpendingLimitResponses[keyof SetSpendingLimitResponses];

export type GetBudgetData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/usage/budget';
};

export type GetBudgetErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetBudgetError = GetBudgetErrors[keyof GetBudgetErrors];

export type GetBudgetResponses = {
    /**
     * The spending limits
     */
    200: Budget;
};

export type GetBudgetResponse = GetBudgetResponses[keyof GetBudgetResponses];

export type SetBudgetData = {
    body: BudgetInput;
    path?: never;
    query?: never;
    url: '/api/usage/budget';
};

export type SetBudgetErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetBudgetError = SetBudgetErrors[keyof SetBudgetErrors];

export type SetBudgetResponses = {
    /**
     * Set the daily, period and per answer limits in roubles; null removes a limit
     */
    200: Budget;
};

export type SetBudgetResponse = SetBudgetResponses[keyof SetBudgetResponses];

export type ListAutomationRunsData = {
    body?: never;
    path?: never;
    query?: {
        status?: 'running' | 'completed' | 'failed' | 'skipped';
        cursor?: string;
        limit?: number;
    };
    url: '/api/logs/automations';
};

export type ListAutomationRunsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAutomationRunsError = ListAutomationRunsErrors[keyof ListAutomationRunsErrors];

export type ListAutomationRunsResponses = {
    /**
     * The journal of automations, the skipped runs with their reason, newest first
     */
    200: AutomationLogList;
};

export type ListAutomationRunsResponse = ListAutomationRunsResponses[keyof ListAutomationRunsResponses];

export type ListQueuesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/logs/queues';
};

export type ListQueuesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListQueuesError = ListQueuesErrors[keyof ListQueuesErrors];

export type ListQueuesResponses = {
    /**
     * Background queues with their counts and latest failures
     */
    200: QueueList;
};

export type ListQueuesResponse = ListQueuesResponses[keyof ListQueuesResponses];

export type ListLogsData = {
    body?: never;
    path?: never;
    query?: {
        level?: 'warn' | 'error';
        process?: string;
        moduleId?: string;
        q?: string;
        cursor?: string;
        limit?: number;
    };
    url: '/api/logs/errors';
};

export type ListLogsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListLogsError = ListLogsErrors[keyof ListLogsErrors];

export type ListLogsResponses = {
    /**
     * Warnings and errors of the api, the worker and modules, newest first
     */
    200: LogList;
};

export type ListLogsResponse = ListLogsResponses[keyof ListLogsResponses];

export type ListRunsData = {
    body?: never;
    path?: never;
    query?: {
        runId?: string;
        status?: 'queued' | 'running' | 'awaiting_confirmation' | 'completed' | 'failed' | 'stopped' | 'interrupted';
        cursor?: string;
        limit?: number;
    };
    url: '/api/logs/runs';
};

export type ListRunsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListRunsError = ListRunsErrors[keyof ListRunsErrors];

export type ListRunsResponses = {
    /**
     * Runs of the agent with their steps, tools, status and error
     */
    200: RunList;
};

export type ListRunsResponse = ListRunsResponses[keyof ListRunsResponses];

export type ListApiTokenSectionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/tokens/sections';
};

export type ListApiTokenSectionsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListApiTokenSectionsError = ListApiTokenSectionsErrors[keyof ListApiTokenSectionsErrors];

export type ListApiTokenSectionsResponses = {
    /**
     * The sections a token can be granted, their levels and what each needs
     */
    200: ApiTokenSectionList;
};

export type ListApiTokenSectionsResponse = ListApiTokenSectionsResponses[keyof ListApiTokenSectionsResponses];

export type ListApiTokensData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/tokens';
};

export type ListApiTokensErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListApiTokensError = ListApiTokensErrors[keyof ListApiTokensErrors];

export type ListApiTokensResponses = {
    /**
     * Active API tokens
     */
    200: ApiTokenList;
};

export type ListApiTokensResponse = ListApiTokensResponses[keyof ListApiTokensResponses];

export type CreateApiTokenData = {
    body: CreateApiToken;
    path?: never;
    query?: never;
    url: '/api/tokens';
};

export type CreateApiTokenErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateApiTokenError = CreateApiTokenErrors[keyof CreateApiTokenErrors];

export type CreateApiTokenResponses = {
    /**
     * Create a token; the secret is in this answer only
     */
    201: CreatedApiToken;
};

export type CreateApiTokenResponse = CreateApiTokenResponses[keyof CreateApiTokenResponses];

export type RevokeApiTokenData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/tokens/{id}';
};

export type RevokeApiTokenErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RevokeApiTokenError = RevokeApiTokenErrors[keyof RevokeApiTokenErrors];

export type RevokeApiTokenResponses = {
    /**
     * Revoke a token; it stops working at once
     */
    204: void;
};

export type RevokeApiTokenResponse = RevokeApiTokenResponses[keyof RevokeApiTokenResponses];

export type ListArtifactsData = {
    body?: never;
    path?: never;
    query?: {
        q?: string;
        kind?: 'document' | 'html' | 'code' | 'table' | 'diagram' | 'image' | 'audio' | 'pdf' | 'file';
        source?: 'owner' | 'agent' | 'job' | 'module';
        moduleId?: string;
        conversationId?: string;
        tag?: string;
        pinned?: 'true' | 'false';
        trashed?: 'true' | 'false';
        from?: Date;
        to?: Date;
        sort?: 'updated' | 'title' | 'size';
        limit?: number;
        offset?: number;
    };
    url: '/api/artifacts';
};

export type ListArtifactsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListArtifactsError = ListArtifactsErrors[keyof ListArtifactsErrors];

export type ListArtifactsResponses = {
    /**
     * The library, or the trash, with filters and search
     */
    200: ArtifactList;
};

export type ListArtifactsResponse = ListArtifactsResponses[keyof ListArtifactsResponses];

export type CreateArtifactData = {
    body: CreateArtifactBody;
    path?: never;
    query?: never;
    url: '/api/artifacts';
};

export type CreateArtifactErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * ARTIFACT_TOO_LARGE
     */
    413: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_REJECTED
     */
    502: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_UNAVAILABLE
     */
    503: ProblemDetails;
    /**
     * ARTIFACT_QUOTA_EXCEEDED
     */
    507: ProblemDetails;
};

export type CreateArtifactError = CreateArtifactErrors[keyof CreateArtifactErrors];

export type CreateArtifactResponses = {
    /**
     * Add a document or a file to the library
     */
    201: Artifact;
};

export type CreateArtifactResponse = CreateArtifactResponses[keyof CreateArtifactResponses];

export type GetArtifactUsageData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/artifacts/usage';
};

export type GetArtifactUsageErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetArtifactUsageError = GetArtifactUsageErrors[keyof GetArtifactUsageErrors];

export type GetArtifactUsageResponses = {
    /**
     * How much of the storage quota the artifacts use
     */
    200: ArtifactUsage;
};

export type GetArtifactUsageResponse = GetArtifactUsageResponses[keyof GetArtifactUsageResponses];

export type ListArtifactOriginsData = {
    body?: never;
    path?: never;
    query?: {
        trashed?: 'true' | 'false';
    };
    url: '/api/artifacts/origins';
};

export type ListArtifactOriginsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListArtifactOriginsError = ListArtifactOriginsErrors[keyof ListArtifactOriginsErrors];

export type ListArtifactOriginsResponses = {
    /**
     * The modules and chats the artifacts come from, for the filters
     */
    200: ArtifactOrigins;
};

export type ListArtifactOriginsResponse = ListArtifactOriginsResponses[keyof ListArtifactOriginsResponses];

export type DownloadArtifactArchiveData = {
    body?: never;
    path?: never;
    query: {
        ids: string;
    };
    url: '/api/artifacts/archive';
};

export type DownloadArtifactArchiveErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_REJECTED
     */
    502: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_UNAVAILABLE
     */
    503: ProblemDetails;
};

export type DownloadArtifactArchiveError = DownloadArtifactArchiveErrors[keyof DownloadArtifactArchiveErrors];

export type DownloadArtifactArchiveResponses = {
    /**
     * The latest versions of several artifacts as one zip
     */
    200: Blob | File;
};

export type DownloadArtifactArchiveResponse = DownloadArtifactArchiveResponses[keyof DownloadArtifactArchiveResponses];

export type BulkArtifactsData = {
    body: BulkArtifactsBody;
    path?: never;
    query?: never;
    url: '/api/artifacts/bulk';
};

export type BulkArtifactsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type BulkArtifactsError = BulkArtifactsErrors[keyof BulkArtifactsErrors];

export type BulkArtifactsResponses = {
    /**
     * Trash, restore, delete for good, pin or tag many artifacts
     */
    201: ArtifactsAffected;
};

export type BulkArtifactsResponse = BulkArtifactsResponses[keyof BulkArtifactsResponses];

export type EmptyArtifactTrashData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/artifacts/trash';
};

export type EmptyArtifactTrashErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type EmptyArtifactTrashError = EmptyArtifactTrashErrors[keyof EmptyArtifactTrashErrors];

export type EmptyArtifactTrashResponses = {
    /**
     * Delete everything in the trash for good
     */
    200: ArtifactsAffected;
};

export type EmptyArtifactTrashResponse = EmptyArtifactTrashResponses[keyof EmptyArtifactTrashResponses];

export type GetArtifactData = {
    body?: never;
    path: {
        id: string;
    };
    query?: {
        version?: number;
    };
    url: '/api/artifacts/{id}';
};

export type GetArtifactErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetArtifactError = GetArtifactErrors[keyof GetArtifactErrors];

export type GetArtifactResponses = {
    /**
     * One artifact with the text of a version (the latest by default)
     */
    200: ArtifactDetail;
};

export type GetArtifactResponse = GetArtifactResponses[keyof GetArtifactResponses];

export type UpdateArtifactData = {
    body: UpdateArtifactBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/artifacts/{id}';
};

export type UpdateArtifactErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateArtifactError = UpdateArtifactErrors[keyof UpdateArtifactErrors];

export type UpdateArtifactResponses = {
    /**
     * Rename, tag, pin or unpin an artifact
     */
    200: Artifact;
};

export type UpdateArtifactResponse = UpdateArtifactResponses[keyof UpdateArtifactResponses];

export type ListArtifactVersionsData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/artifacts/{id}/versions';
};

export type ListArtifactVersionsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListArtifactVersionsError = ListArtifactVersionsErrors[keyof ListArtifactVersionsErrors];

export type ListArtifactVersionsResponses = {
    /**
     * The history of an artifact, newest first
     */
    200: ArtifactVersionList;
};

export type ListArtifactVersionsResponse = ListArtifactVersionsResponses[keyof ListArtifactVersionsResponses];

export type AddArtifactVersionData = {
    body: NewArtifactVersionBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/artifacts/{id}/versions';
};

export type AddArtifactVersionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * ARTIFACT_TOO_LARGE
     */
    413: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_REJECTED
     */
    502: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_UNAVAILABLE
     */
    503: ProblemDetails;
    /**
     * ARTIFACT_QUOTA_EXCEEDED
     */
    507: ProblemDetails;
};

export type AddArtifactVersionError = AddArtifactVersionErrors[keyof AddArtifactVersionErrors];

export type AddArtifactVersionResponses = {
    /**
     * Save a new version of an artifact
     */
    201: Artifact;
};

export type AddArtifactVersionResponse = AddArtifactVersionResponses[keyof AddArtifactVersionResponses];

export type RestoreArtifactVersionData = {
    body: RestoreArtifactVersionBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/artifacts/{id}/restore-version';
};

export type RestoreArtifactVersionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_REJECTED
     */
    502: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_UNAVAILABLE
     */
    503: ProblemDetails;
    /**
     * ARTIFACT_QUOTA_EXCEEDED
     */
    507: ProblemDetails;
};

export type RestoreArtifactVersionError = RestoreArtifactVersionErrors[keyof RestoreArtifactVersionErrors];

export type RestoreArtifactVersionResponses = {
    /**
     * Go back to an earlier version; it becomes the newest one
     */
    200: Artifact;
};

export type RestoreArtifactVersionResponse = RestoreArtifactVersionResponses[keyof RestoreArtifactVersionResponses];

export type DownloadArtifactData = {
    body?: never;
    path: {
        id: string;
    };
    query?: {
        version?: number;
    };
    url: '/api/artifacts/{id}/download';
};

export type DownloadArtifactErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_REJECTED
     */
    502: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_UNAVAILABLE
     */
    503: ProblemDetails;
};

export type DownloadArtifactError = DownloadArtifactErrors[keyof DownloadArtifactErrors];

export type DownloadArtifactResponses = {
    /**
     * The file of a version in its original format
     */
    200: Blob | File;
};

export type DownloadArtifactResponse = DownloadArtifactResponses[keyof DownloadArtifactResponses];

export type ExportArtifactData = {
    body?: never;
    path: {
        id: string;
    };
    query: {
        version?: number;
        format: 'docx' | 'pdf';
    };
    url: '/api/artifacts/{id}/export';
};

export type ExportArtifactErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * ARTIFACT_NOT_DOCUMENT
     */
    409: ProblemDetails;
    /**
     * ARTIFACT_EXPORT_TOO_LARGE
     */
    413: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_REJECTED
     */
    502: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_UNAVAILABLE
     */
    503: ProblemDetails;
};

export type ExportArtifactError = ExportArtifactErrors[keyof ExportArtifactErrors];

export type ExportArtifactResponses = {
    /**
     * A Markdown document as a Word or PDF file
     */
    200: Blob | File;
};

export type ExportArtifactResponse = ExportArtifactResponses[keyof ExportArtifactResponses];

export type RequestDataExportData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/data/export';
};

export type RequestDataExportErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RequestDataExportError = RequestDataExportErrors[keyof RequestDataExportErrors];

export type RequestDataExportResponses = {
    /**
     * Queue an export of everything of the owner: chats and memory in Markdown, artifacts, module data in JSON
     */
    202: DataExport;
};

export type RequestDataExportResponse = RequestDataExportResponses[keyof RequestDataExportResponses];

export type ListDataExportsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/data/exports';
};

export type ListDataExportsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListDataExportsError = ListDataExportsErrors[keyof ListDataExportsErrors];

export type ListDataExportsResponses = {
    /**
     * The latest exports and whether each can still be downloaded
     */
    200: DataExportList;
};

export type ListDataExportsResponse = ListDataExportsResponses[keyof ListDataExportsResponses];

export type DownloadDataExportData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/data/exports/{id}/download';
};

export type DownloadDataExportErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_REJECTED
     */
    502: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_UNAVAILABLE
     */
    503: ProblemDetails;
};

export type DownloadDataExportError = DownloadDataExportErrors[keyof DownloadDataExportErrors];

export type DownloadDataExportResponses = {
    /**
     * The zip of a ready export, for 24 hours after it was built (needs a fresh code)
     */
    200: Blob | File;
};

export type DownloadDataExportResponse = DownloadDataExportResponses[keyof DownloadDataExportResponses];

export type DeleteDataData = {
    body: DeleteDataRequest;
    path?: never;
    query?: never;
    url: '/api/data/delete';
};

export type DeleteDataErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteDataError = DeleteDataErrors[keyof DeleteDataErrors];

export type DeleteDataResponses = {
    /**
     * Delete all data (module secrets included), one module's data or everything before a date; the account and provider settings stay
     */
    200: DataDeleted;
};

export type DeleteDataResponse = DeleteDataResponses[keyof DeleteDataResponses];

export type ExportSettingsArchiveData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/data/settings/export';
};

export type ExportSettingsArchiveErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ExportSettingsArchiveError = ExportSettingsArchiveErrors[keyof ExportSettingsArchiveErrors];

export type ExportSettingsArchiveResponses = {
    /**
     * Download instance and account settings encrypted with the instance key
     */
    200: Blob | File;
};

export type ExportSettingsArchiveResponse = ExportSettingsArchiveResponses[keyof ExportSettingsArchiveResponses];

export type ImportSettingsArchiveData = {
    body: ImportSettingsArchive;
    path?: never;
    query?: never;
    url: '/api/data/settings/import';
};

export type ImportSettingsArchiveErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ImportSettingsArchiveError = ImportSettingsArchiveErrors[keyof ImportSettingsArchiveErrors];

export type ImportSettingsArchiveResponses = {
    /**
     * Merge an encrypted settings archive and reseal its secrets under this instance key
     */
    200: ImportedSettings;
};

export type ImportSettingsArchiveResponse = ImportSettingsArchiveResponses[keyof ImportSettingsArchiveResponses];

export type ListMemoryFilesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/memory/files';
};

export type ListMemoryFilesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListMemoryFilesError = ListMemoryFilesErrors[keyof ListMemoryFilesErrors];

export type ListMemoryFilesResponses = {
    /**
     * The memory files with their first line
     */
    200: MemoryFileList;
};

export type ListMemoryFilesResponse = ListMemoryFilesResponses[keyof ListMemoryFilesResponses];

export type DeleteMemoryFileData = {
    body?: never;
    path?: never;
    query: {
        path: string;
    };
    url: '/api/memory/file';
};

export type DeleteMemoryFileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteMemoryFileError = DeleteMemoryFileErrors[keyof DeleteMemoryFileErrors];

export type DeleteMemoryFileResponses = {
    /**
     * Remove a file; its versions are kept
     */
    204: void;
};

export type DeleteMemoryFileResponse = DeleteMemoryFileResponses[keyof DeleteMemoryFileResponses];

export type GetMemoryFileData = {
    body?: never;
    path?: never;
    query: {
        path: string;
    };
    url: '/api/memory/file';
};

export type GetMemoryFileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetMemoryFileError = GetMemoryFileErrors[keyof GetMemoryFileErrors];

export type GetMemoryFileResponses = {
    /**
     * One memory file with its versions
     */
    200: MemoryFile;
};

export type GetMemoryFileResponse = GetMemoryFileResponses[keyof GetMemoryFileResponses];

export type WriteMemoryFileData = {
    body: MemoryWrite;
    path?: never;
    query?: never;
    url: '/api/memory/file';
};

export type WriteMemoryFileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type WriteMemoryFileError = WriteMemoryFileErrors[keyof WriteMemoryFileErrors];

export type WriteMemoryFileResponses = {
    /**
     * Create a file or replace its text; the old text stays as a version
     */
    200: MemoryFileInfo;
};

export type WriteMemoryFileResponse = WriteMemoryFileResponses[keyof WriteMemoryFileResponses];

export type GetMemoryChangeData = {
    body?: never;
    path: {
        toolCallId: string;
    };
    query?: never;
    url: '/api/memory/changes/{toolCallId}';
};

export type GetMemoryChangeErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetMemoryChangeError = GetMemoryChangeErrors[keyof GetMemoryChangeErrors];

export type GetMemoryChangeResponses = {
    /**
     * What one call of a memory tool changed or proposes, as two texts to compare
     */
    200: MemoryChange;
};

export type GetMemoryChangeResponse = GetMemoryChangeResponses[keyof GetMemoryChangeResponses];

export type RestoreMemoryVersionData = {
    body: MemoryRestore;
    path?: never;
    query?: never;
    url: '/api/memory/restore';
};

export type RestoreMemoryVersionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RestoreMemoryVersionError = RestoreMemoryVersionErrors[keyof RestoreMemoryVersionErrors];

export type RestoreMemoryVersionResponses = {
    /**
     * Put an earlier text of a file back, as a new version
     */
    200: MemoryFileInfo;
};

export type RestoreMemoryVersionResponse = RestoreMemoryVersionResponses[keyof RestoreMemoryVersionResponses];

export type GetOnboardingData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/onboarding';
};

export type GetOnboardingErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetOnboardingError = GetOnboardingErrors[keyof GetOnboardingErrors];

export type GetOnboardingResponses = {
    /**
     * Where the first-run wizard stands
     */
    200: Onboarding;
};

export type GetOnboardingResponse = GetOnboardingResponses[keyof GetOnboardingResponses];

export type SetOnboardingStepData = {
    body: OnboardingProgress;
    path?: never;
    query?: never;
    url: '/api/onboarding/progress';
};

export type SetOnboardingStepErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetOnboardingStepError = SetOnboardingStepErrors[keyof SetOnboardingStepErrors];

export type SetOnboardingStepResponses = {
    /**
     * Remember the step the wizard is on
     */
    200: Onboarding;
};

export type SetOnboardingStepResponse = SetOnboardingStepResponses[keyof SetOnboardingStepResponses];

export type CompleteOnboardingData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/onboarding/complete';
};

export type CompleteOnboardingErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CompleteOnboardingError = CompleteOnboardingErrors[keyof CompleteOnboardingErrors];

export type CompleteOnboardingResponses = {
    /**
     * Finish the wizard
     */
    200: Onboarding;
};

export type CompleteOnboardingResponse = CompleteOnboardingResponses[keyof CompleteOnboardingResponses];

export type RestartOnboardingData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/onboarding/restart';
};

export type RestartOnboardingErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RestartOnboardingError = RestartOnboardingErrors[keyof RestartOnboardingErrors];

export type RestartOnboardingResponses = {
    /**
     * Run the wizard again
     */
    200: Onboarding;
};

export type RestartOnboardingResponse = RestartOnboardingResponses[keyof RestartOnboardingResponses];

export type GetProfileData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/profile';
};

export type GetProfileErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetProfileError = GetProfileErrors[keyof GetProfileErrors];

export type GetProfileResponses = {
    /**
     * Language and time zone of the owner
     */
    200: Profile;
};

export type GetProfileResponse = GetProfileResponses[keyof GetProfileResponses];

export type SetProfileData = {
    body: ProfileInput;
    path?: never;
    query?: never;
    url: '/api/profile';
};

export type SetProfileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetProfileError = SetProfileErrors[keyof SetProfileErrors];

export type SetProfileResponses = {
    /**
     * Change the language and the time zone
     */
    200: Profile;
};

export type SetProfileResponse = SetProfileResponses[keyof SetProfileResponses];

export type GetPrivacyData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/privacy';
};

export type GetPrivacyErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetPrivacyError = GetPrivacyErrors[keyof GetPrivacyErrors];

export type GetPrivacyResponses = {
    /**
     * The statistics choice and when a report last went out
     */
    200: Privacy;
};

export type GetPrivacyResponse = GetPrivacyResponses[keyof GetPrivacyResponses];

export type SetPrivacyData = {
    body: PrivacyChoice;
    path?: never;
    query?: never;
    url: '/api/privacy';
};

export type SetPrivacyErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetPrivacyError = SetPrivacyErrors[keyof SetPrivacyErrors];

export type SetPrivacyResponses = {
    /**
     * Send anonymous statistics or send nothing
     */
    200: Privacy;
};

export type SetPrivacyResponse = SetPrivacyResponses[keyof SetPrivacyResponses];

export type SetPrivacyThemeData = {
    body: PrivacyTheme;
    path?: never;
    query?: never;
    url: '/api/privacy/theme';
};

export type SetPrivacyThemeErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetPrivacyThemeError = SetPrivacyThemeErrors[keyof SetPrivacyThemeErrors];

export type SetPrivacyThemeResponses = {
    /**
     * Tell which theme the browser shows; ignored unless statistics are on
     */
    200: Privacy;
};

export type SetPrivacyThemeResponse = SetPrivacyThemeResponses[keyof SetPrivacyThemeResponses];

export type GetTelegramSettingsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/settings';
};

export type GetTelegramSettingsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetTelegramSettingsError = GetTelegramSettingsErrors[keyof GetTelegramSettingsErrors];

export type GetTelegramSettingsResponses = {
    /**
     * How the bot answers this person: HTML widgets and the usage line
     */
    200: TelegramSettings;
};

export type GetTelegramSettingsResponse = GetTelegramSettingsResponses[keyof GetTelegramSettingsResponses];

export type SetTelegramSettingsData = {
    body: TelegramSettingsChange;
    path?: never;
    query?: never;
    url: '/api/telegram/settings';
};

export type SetTelegramSettingsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetTelegramSettingsError = SetTelegramSettingsErrors[keyof SetTelegramSettingsErrors];

export type SetTelegramSettingsResponses = {
    /**
     * Change how the bot answers; what is not named stays as it is
     */
    200: TelegramSettings;
};

export type SetTelegramSettingsResponse = SetTelegramSettingsResponses[keyof SetTelegramSettingsResponses];

export type PreviewReportData = {
    body?: never;
    path?: never;
    query?: {
        theme?: 'dark' | 'light';
    };
    url: '/api/privacy/preview';
};

export type PreviewReportErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type PreviewReportError = PreviewReportErrors[keyof PreviewReportErrors];

export type PreviewReportResponses = {
    /**
     * The exact report the next send would carry
     */
    200: ReportPreview;
};

export type PreviewReportResponse = PreviewReportResponses[keyof PreviewReportResponses];

export type GetWelcomeData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/welcome';
};

export type GetWelcomeErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetWelcomeError = GetWelcomeErrors[keyof GetWelcomeErrors];

export type GetWelcomeResponses = {
    /**
     * Where the personal first run stands
     */
    200: Welcome;
};

export type GetWelcomeResponse = GetWelcomeResponses[keyof GetWelcomeResponses];

export type SetWelcomeStepData = {
    body: WelcomeProgress;
    path?: never;
    query?: never;
    url: '/api/welcome/progress';
};

export type SetWelcomeStepErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetWelcomeStepError = SetWelcomeStepErrors[keyof SetWelcomeStepErrors];

export type SetWelcomeStepResponses = {
    /**
     * Remember the step the first run is on
     */
    200: Welcome;
};

export type SetWelcomeStepResponse = SetWelcomeStepResponses[keyof SetWelcomeStepResponses];

export type CompleteWelcomeData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/welcome/complete';
};

export type CompleteWelcomeErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CompleteWelcomeError = CompleteWelcomeErrors[keyof CompleteWelcomeErrors];

export type CompleteWelcomeResponses = {
    /**
     * Finish the personal first run
     */
    200: Welcome;
};

export type CompleteWelcomeResponse = CompleteWelcomeResponses[keyof CompleteWelcomeResponses];

export type GetTourData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/tour';
};

export type GetTourErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetTourError = GetTourErrors[keyof GetTourErrors];

export type GetTourResponses = {
    /**
     * Which steps of the tour the owner has passed
     */
    200: Tour;
};

export type GetTourResponse = GetTourResponses[keyof GetTourResponses];

export type PassTourStepData = {
    body: TourStepPassed;
    path?: never;
    query?: never;
    url: '/api/tour/steps';
};

export type PassTourStepErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type PassTourStepError = PassTourStepErrors[keyof PassTourStepErrors];

export type PassTourStepResponses = {
    /**
     * Remember that a step was shown or skipped
     */
    200: Tour;
};

export type PassTourStepResponse = PassTourStepResponses[keyof PassTourStepResponses];

export type FinishTourData = {
    body: TourFinish;
    path?: never;
    query?: never;
    url: '/api/tour/finish';
};

export type FinishTourErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type FinishTourError = FinishTourErrors[keyof FinishTourErrors];

export type FinishTourResponses = {
    /**
     * Close the tour for good, at its end or by skipping it
     */
    200: Tour;
};

export type FinishTourResponse = FinishTourResponses[keyof FinishTourResponses];

export type RestartTourData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/tour/restart';
};

export type RestartTourErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RestartTourError = RestartTourErrors[keyof RestartTourErrors];

export type RestartTourResponses = {
    /**
     * Take the tour again from the start
     */
    200: Tour;
};

export type RestartTourResponse = RestartTourResponses[keyof RestartTourResponses];

export type ListJobsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/jobs';
};

export type ListJobsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListJobsError = ListJobsErrors[keyof ListJobsErrors];

export type ListJobsResponses = {
    /**
     * Scheduled agent jobs with their next run and last result
     */
    200: JobList;
};

export type ListJobsResponse = ListJobsResponses[keyof ListJobsResponses];

export type CreateJobData = {
    body: CreateJob;
    path?: never;
    query?: never;
    url: '/api/jobs';
};

export type CreateJobErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateJobError = CreateJobErrors[keyof CreateJobErrors];

export type CreateJobResponses = {
    /**
     * Create a scheduled agent job
     */
    201: Job;
};

export type CreateJobResponse = CreateJobResponses[keyof CreateJobResponses];

export type DeleteJobData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/jobs/{id}';
};

export type DeleteJobErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteJobError = DeleteJobErrors[keyof DeleteJobErrors];

export type DeleteJobResponses = {
    /**
     * Delete a job with its journal; what it delivered stays in the chat
     */
    204: void;
};

export type DeleteJobResponse = DeleteJobResponses[keyof DeleteJobResponses];

export type GetJobData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/jobs/{id}';
};

export type GetJobErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetJobError = GetJobErrors[keyof GetJobErrors];

export type GetJobResponses = {
    /**
     * One scheduled agent job
     */
    200: Job;
};

export type GetJobResponse = GetJobResponses[keyof GetJobResponses];

export type UpdateJobData = {
    body: UpdateJob;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/jobs/{id}';
};

export type UpdateJobErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateJobError = UpdateJobErrors[keyof UpdateJobErrors];

export type UpdateJobResponses = {
    /**
     * Change a job, pause it or switch it on again
     */
    200: Job;
};

export type UpdateJobResponse = UpdateJobResponses[keyof UpdateJobResponses];

export type RunJobNowData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/jobs/{id}/run';
};

export type RunJobNowErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RunJobNowError = RunJobNowErrors[keyof RunJobNowErrors];

export type RunJobNowResponses = {
    /**
     * Queue a run now; the result arrives as a notification and a chat message
     */
    202: JobRun;
};

export type RunJobNowResponse = RunJobNowResponses[keyof RunJobNowResponses];

export type ListJobRunsData = {
    body?: never;
    path: {
        id: string;
    };
    query?: {
        limit?: number;
    };
    url: '/api/jobs/{id}/runs';
};

export type ListJobRunsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListJobRunsError = ListJobRunsErrors[keyof ListJobRunsErrors];

export type ListJobRunsResponses = {
    /**
     * The journal of a job: runs with status, cost and result, newest first
     */
    200: JobRunList;
};

export type ListJobRunsResponse = ListJobRunsResponses[keyof ListJobRunsResponses];

export type GetJobRunData = {
    body?: never;
    path: {
        runId: string;
        id: string;
    };
    query?: never;
    url: '/api/jobs/{id}/runs/{runId}';
};

export type GetJobRunErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetJobRunError = GetJobRunErrors[keyof GetJobRunErrors];

export type GetJobRunResponses = {
    /**
     * One run with the tools the agent called
     */
    200: JobRunDetail;
};

export type GetJobRunResponse = GetJobRunResponses[keyof GetJobRunResponses];

export type AddJobFeedbackData = {
    body: JobFeedback;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/jobs/{id}/feedback';
};

export type AddJobFeedbackErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AddJobFeedbackError = AddJobFeedbackErrors[keyof AddJobFeedbackErrors];

export type AddJobFeedbackResponses = {
    /**
     * "Not this" or "more like this": added to what the next run is told
     */
    201: Job;
};

export type AddJobFeedbackResponse = AddJobFeedbackResponses[keyof AddJobFeedbackResponses];

export type ListBackgroundTasksData = {
    body?: never;
    path?: never;
    query?: {
        conversationId?: string;
        finished?: 'true' | 'false';
    };
    url: '/api/background-tasks';
};

export type ListBackgroundTasksErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListBackgroundTasksError = ListBackgroundTasksErrors[keyof ListBackgroundTasksErrors];

export type ListBackgroundTasksResponses = {
    /**
     * Background tasks that are going on or ended in the last day, or the ended ones alone
     */
    200: BackgroundTaskList;
};

export type ListBackgroundTasksResponse = ListBackgroundTasksResponses[keyof ListBackgroundTasksResponses];

export type CreateBackgroundTaskData = {
    body: CreateBackgroundTask;
    path?: never;
    query?: never;
    url: '/api/background-tasks';
};

export type CreateBackgroundTaskErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateBackgroundTaskError = CreateBackgroundTaskErrors[keyof CreateBackgroundTaskErrors];

export type CreateBackgroundTaskResponses = {
    /**
     * Start a background task reporting into a conversation; the worker runs it
     */
    202: BackgroundTask;
};

export type CreateBackgroundTaskResponse = CreateBackgroundTaskResponses[keyof CreateBackgroundTaskResponses];

export type GetBackgroundTaskData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/background-tasks/{id}';
};

export type GetBackgroundTaskErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetBackgroundTaskError = GetBackgroundTaskErrors[keyof GetBackgroundTaskErrors];

export type GetBackgroundTaskResponses = {
    /**
     * One background task with its plan, notes and writes
     */
    200: BackgroundTaskDetail;
};

export type GetBackgroundTaskResponse = GetBackgroundTaskResponses[keyof GetBackgroundTaskResponses];

export type PauseBackgroundTaskData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/background-tasks/{id}/pause';
};

export type PauseBackgroundTaskErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type PauseBackgroundTaskError = PauseBackgroundTaskErrors[keyof PauseBackgroundTaskErrors];

export type PauseBackgroundTaskResponses = {
    /**
     * Pause a task; a run that is going is cut short
     */
    201: BackgroundTask;
};

export type PauseBackgroundTaskResponse = PauseBackgroundTaskResponses[keyof PauseBackgroundTaskResponses];

export type ResumeBackgroundTaskData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/background-tasks/{id}/resume';
};

export type ResumeBackgroundTaskErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ResumeBackgroundTaskError = ResumeBackgroundTaskErrors[keyof ResumeBackgroundTaskErrors];

export type ResumeBackgroundTaskResponses = {
    /**
     * Let a paused task go on; the time spent on pause is given back
     */
    201: BackgroundTask;
};

export type ResumeBackgroundTaskResponse = ResumeBackgroundTaskResponses[keyof ResumeBackgroundTaskResponses];

export type StopBackgroundTaskData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/background-tasks/{id}/stop';
};

export type StopBackgroundTaskErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type StopBackgroundTaskError = StopBackgroundTaskErrors[keyof StopBackgroundTaskErrors];

export type StopBackgroundTaskResponses = {
    /**
     * End a task for good; cards of writes it proposed stay for the owner
     */
    201: BackgroundTask;
};

export type StopBackgroundTaskResponse = StopBackgroundTaskResponses[keyof StopBackgroundTaskResponses];

export type SetBackgroundTaskLevelData = {
    body: BackgroundTaskLevel;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/background-tasks/{id}/confirmation';
};

export type SetBackgroundTaskLevelErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetBackgroundTaskLevelError = SetBackgroundTaskLevelErrors[keyof SetBackgroundTaskLevelErrors];

export type SetBackgroundTaskLevelResponses = {
    /**
     * Set how much the task writes without a card
     */
    200: BackgroundTask;
};

export type SetBackgroundTaskLevelResponse = SetBackgroundTaskLevelResponses[keyof SetBackgroundTaskLevelResponses];

export type ListJobTemplatesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/job-templates';
};

export type ListJobTemplatesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListJobTemplatesError = ListJobTemplatesErrors[keyof ListJobTemplatesErrors];

export type ListJobTemplatesResponses = {
    /**
     * The ready jobs the hub offers, in the owner's language
     */
    200: JobTemplateList;
};

export type ListJobTemplatesResponse = ListJobTemplatesResponses[keyof ListJobTemplatesResponses];

export type ListCalendarsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/calendar/calendars';
};

export type ListCalendarsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListCalendarsError = ListCalendarsErrors[keyof ListCalendarsErrors];

export type ListCalendarsResponses = {
    /**
     * The owner's calendars; the first call creates the default one
     */
    200: CalendarList;
};

export type ListCalendarsResponse = ListCalendarsResponses[keyof ListCalendarsResponses];

export type CreateCalendarData = {
    body: CreateCalendar;
    path?: never;
    query?: never;
    url: '/api/calendar/calendars';
};

export type CreateCalendarErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateCalendarError = CreateCalendarErrors[keyof CreateCalendarErrors];

export type CreateCalendarResponses = {
    /**
     * Create a calendar
     */
    201: Calendar;
};

export type CreateCalendarResponse = CreateCalendarResponses[keyof CreateCalendarResponses];

export type DeleteCalendarData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/calendar/calendars/{id}';
};

export type DeleteCalendarErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteCalendarError = DeleteCalendarErrors[keyof DeleteCalendarErrors];

export type DeleteCalendarResponses = {
    /**
     * Delete a calendar with its events; the last calendar stays
     */
    204: void;
};

export type DeleteCalendarResponse = DeleteCalendarResponses[keyof DeleteCalendarResponses];

export type UpdateCalendarData = {
    body: UpdateCalendar;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/calendar/calendars/{id}';
};

export type UpdateCalendarErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateCalendarError = UpdateCalendarErrors[keyof UpdateCalendarErrors];

export type UpdateCalendarResponses = {
    /**
     * Rename a calendar, change its colour or make it the default
     */
    200: Calendar;
};

export type UpdateCalendarResponse = UpdateCalendarResponses[keyof UpdateCalendarResponses];

export type ListCalendarEventsData = {
    body?: never;
    path?: never;
    query: {
        from: string;
        to: string;
        calendarIds?: string;
    };
    url: '/api/calendar/events';
};

export type ListCalendarEventsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListCalendarEventsError = ListCalendarEventsErrors[keyof ListCalendarEventsErrors];

export type ListCalendarEventsResponses = {
    /**
     * What is on the calendar in a period, repeats unrolled into occurrences
     */
    200: CalendarOccurrenceList;
};

export type ListCalendarEventsResponse = ListCalendarEventsResponses[keyof ListCalendarEventsResponses];

export type CreateCalendarEventData = {
    body: CreateCalendarEvent;
    path?: never;
    query?: never;
    url: '/api/calendar/events';
};

export type CreateCalendarEventErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateCalendarEventError = CreateCalendarEventErrors[keyof CreateCalendarEventErrors];

export type CreateCalendarEventResponses = {
    /**
     * Create an event, single or repeating, with reminders
     */
    201: CalendarEvent;
};

export type CreateCalendarEventResponse = CreateCalendarEventResponses[keyof CreateCalendarEventResponses];

export type DeleteCalendarEventData = {
    body?: never;
    path: {
        id: string;
    };
    query?: {
        scope?: 'all' | 'this';
        occurrence?: string;
    };
    url: '/api/calendar/events/{id}';
};

export type DeleteCalendarEventErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteCalendarEventError = DeleteCalendarEventErrors[keyof DeleteCalendarEventErrors];

export type DeleteCalendarEventResponses = {
    /**
     * Delete an event, or with scope `this` one occurrence of a repeating event
     */
    204: void;
};

export type DeleteCalendarEventResponse = DeleteCalendarEventResponses[keyof DeleteCalendarEventResponses];

export type GetCalendarEventData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/calendar/events/{id}';
};

export type GetCalendarEventErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetCalendarEventError = GetCalendarEventErrors[keyof GetCalendarEventErrors];

export type GetCalendarEventResponses = {
    /**
     * One event as stored, with the occurrences of its series that were changed
     */
    200: CalendarEvent;
};

export type GetCalendarEventResponse = GetCalendarEventResponses[keyof GetCalendarEventResponses];

export type UpdateCalendarEventData = {
    body: UpdateCalendarEvent;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/calendar/events/{id}';
};

export type UpdateCalendarEventErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateCalendarEventError = UpdateCalendarEventErrors[keyof UpdateCalendarEventErrors];

export type UpdateCalendarEventResponses = {
    /**
     * Change an event, or with scope `this` one occurrence of a repeating event
     */
    200: CalendarEvent;
};

export type UpdateCalendarEventResponse = UpdateCalendarEventResponses[keyof UpdateCalendarEventResponses];

export type GetCalendarSettingsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/calendar/settings';
};

export type GetCalendarSettingsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetCalendarSettingsError = GetCalendarSettingsErrors[keyof GetCalendarSettingsErrors];

export type GetCalendarSettingsResponses = {
    /**
     * How the owner wants the calendar to look; defaults until they change something
     */
    200: CalendarSettingsView;
};

export type GetCalendarSettingsResponse = GetCalendarSettingsResponses[keyof GetCalendarSettingsResponses];

export type UpdateCalendarSettingsData = {
    body: CalendarSettings;
    path?: never;
    query?: never;
    url: '/api/calendar/settings';
};

export type UpdateCalendarSettingsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateCalendarSettingsError = UpdateCalendarSettingsErrors[keyof UpdateCalendarSettingsErrors];

export type UpdateCalendarSettingsResponses = {
    /**
     * Save the view settings of the calendar
     */
    200: CalendarSettingsView;
};

export type UpdateCalendarSettingsResponse = UpdateCalendarSettingsResponses[keyof UpdateCalendarSettingsResponses];

export type ListCalendarLayersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/calendar/layers';
};

export type ListCalendarLayersErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListCalendarLayersError = ListCalendarLayersErrors[keyof ListCalendarLayersErrors];

export type ListCalendarLayersResponses = {
    /**
     * The layers of the active modules
     */
    200: CalendarLayerList;
};

export type ListCalendarLayersResponse = ListCalendarLayersResponses[keyof ListCalendarLayersResponses];

export type ListCalendarLayerItemsData = {
    body?: never;
    path?: never;
    query: {
        from: string;
        to: string;
        layers?: string;
    };
    url: '/api/calendar/layers/items';
};

export type ListCalendarLayerItemsErrors = {
    /**
     * CALENDAR_RANGE_TOO_WIDE, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListCalendarLayerItemsError = ListCalendarLayerItemsErrors[keyof ListCalendarLayerItemsErrors];

export type ListCalendarLayerItemsResponses = {
    /**
     * What the layers put on the calendar in a period
     */
    200: CalendarLayerItems;
};

export type ListCalendarLayerItemsResponse = ListCalendarLayerItemsResponses[keyof ListCalendarLayerItemsResponses];

export type ChangeCalendarLayerItemData = {
    body: CalendarLayerChange;
    path: {
        layer: string;
    };
    query?: never;
    url: '/api/calendar/layers/{layer}/changes';
};

export type ChangeCalendarLayerItemErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * CALENDAR_LAYER_READ_ONLY
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * CALENDAR_LAYER_FAILED
     */
    502: ProblemDetails;
};

export type ChangeCalendarLayerItemError = ChangeCalendarLayerItemErrors[keyof ChangeCalendarLayerItemErrors];

export type ChangeCalendarLayerItemResponses = {
    /**
     * Move or stretch an item of a layer; the module that owns it applies the change
     */
    204: void;
};

export type ChangeCalendarLayerItemResponse = ChangeCalendarLayerItemResponses[keyof ChangeCalendarLayerItemResponses];

export type CompleteCalendarLayerItemData = {
    body: CalendarLayerCompletion;
    path: {
        layer: string;
    };
    query?: never;
    url: '/api/calendar/layers/{layer}/completions';
};

export type CompleteCalendarLayerItemErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * CALENDAR_LAYER_READ_ONLY
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * CALENDAR_LAYER_FAILED
     */
    502: ProblemDetails;
};

export type CompleteCalendarLayerItemError = CompleteCalendarLayerItemErrors[keyof CompleteCalendarLayerItemErrors];

export type CompleteCalendarLayerItemResponses = {
    /**
     * Tick an item of a layer off, or take the tick back
     */
    204: void;
};

export type CompleteCalendarLayerItemResponse = CompleteCalendarLayerItemResponses[keyof CompleteCalendarLayerItemResponses];

export type ListSharedCalendarsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/calendar/shared';
};

export type ListSharedCalendarsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListSharedCalendarsError = ListSharedCalendarsErrors[keyof ListSharedCalendarsErrors];

export type ListSharedCalendarsResponses = {
    /**
     * The calendars other people shared with the account, each with its owner
     */
    200: SharedCalendarList;
};

export type ListSharedCalendarsResponse = ListSharedCalendarsResponses[keyof ListSharedCalendarsResponses];

export type ListSharedCalendarEventsData = {
    body?: never;
    path?: never;
    query: {
        from: string;
        to: string;
        calendarIds?: string;
    };
    url: '/api/calendar/shared/events';
};

export type ListSharedCalendarEventsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListSharedCalendarEventsError = ListSharedCalendarEventsErrors[keyof ListSharedCalendarEventsErrors];

export type ListSharedCalendarEventsResponses = {
    /**
     * What is on the shared calendars in a period, repeats unrolled into occurrences
     */
    200: SharedCalendarOccurrenceList;
};

export type ListSharedCalendarEventsResponse = ListSharedCalendarEventsResponses[keyof ListSharedCalendarEventsResponses];

export type DeleteSharedCalendarEventData = {
    body?: never;
    path: {
        id: string;
        calendarId: string;
    };
    query?: {
        scope?: 'all' | 'this';
        occurrence?: string;
    };
    url: '/api/calendar/shared/{calendarId}/events/{id}';
};

export type DeleteSharedCalendarEventErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * SHARE_READ_ONLY
     */
    403: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteSharedCalendarEventError = DeleteSharedCalendarEventErrors[keyof DeleteSharedCalendarEventErrors];

export type DeleteSharedCalendarEventResponses = {
    /**
     * Delete an event of a shared calendar that may be edited, or with scope `this` one occurrence
     */
    204: void;
};

export type DeleteSharedCalendarEventResponse = DeleteSharedCalendarEventResponses[keyof DeleteSharedCalendarEventResponses];

export type GetSharedCalendarEventData = {
    body?: never;
    path: {
        id: string;
        calendarId: string;
    };
    query?: never;
    url: '/api/calendar/shared/{calendarId}/events/{id}';
};

export type GetSharedCalendarEventErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetSharedCalendarEventError = GetSharedCalendarEventErrors[keyof GetSharedCalendarEventErrors];

export type GetSharedCalendarEventResponses = {
    /**
     * One event of a shared calendar as stored
     */
    200: SharedCalendarEvent;
};

export type GetSharedCalendarEventResponse = GetSharedCalendarEventResponses[keyof GetSharedCalendarEventResponses];

export type UpdateSharedCalendarEventData = {
    body: UpdateSharedCalendarEvent;
    path: {
        id: string;
        calendarId: string;
    };
    query?: never;
    url: '/api/calendar/shared/{calendarId}/events/{id}';
};

export type UpdateSharedCalendarEventErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * SHARE_READ_ONLY
     */
    403: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateSharedCalendarEventError = UpdateSharedCalendarEventErrors[keyof UpdateSharedCalendarEventErrors];

export type UpdateSharedCalendarEventResponses = {
    /**
     * Change an event of a shared calendar that may be edited, or with scope `this` one occurrence
     */
    200: SharedCalendarEvent;
};

export type UpdateSharedCalendarEventResponse = UpdateSharedCalendarEventResponses[keyof UpdateSharedCalendarEventResponses];

export type CreateSharedCalendarEventData = {
    body: CreateSharedCalendarEvent;
    path: {
        calendarId: string;
    };
    query?: never;
    url: '/api/calendar/shared/{calendarId}/events';
};

export type CreateSharedCalendarEventErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * SHARE_READ_ONLY
     */
    403: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateSharedCalendarEventError = CreateSharedCalendarEventErrors[keyof CreateSharedCalendarEventErrors];

export type CreateSharedCalendarEventResponses = {
    /**
     * Create an event in a shared calendar that may be edited; it lands in the calendar of its owner
     */
    201: SharedCalendarEvent;
};

export type CreateSharedCalendarEventResponse = CreateSharedCalendarEventResponses[keyof CreateSharedCalendarEventResponses];

export type ListHomeDraftsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/home/drafts';
};

export type ListHomeDraftsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListHomeDraftsError = ListHomeDraftsErrors[keyof ListHomeDraftsErrors];

export type ListHomeDraftsResponses = {
    /**
     * Drafts, plans and questions of the agent that wait for the owner, newest first
     */
    200: HomeDrafts;
};

export type ListHomeDraftsResponse = ListHomeDraftsResponses[keyof ListHomeDraftsResponses];

export type GetHomeLayoutData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/home/layout';
};

export type GetHomeLayoutErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetHomeLayoutError = GetHomeLayoutErrors[keyof GetHomeLayoutErrors];

export type GetHomeLayoutResponses = {
    /**
     * The widgets of the main screen on a wide screen and on a phone
     */
    200: HomeBoard;
};

export type GetHomeLayoutResponse = GetHomeLayoutResponses[keyof GetHomeLayoutResponses];

export type UpdateHomeLayoutData = {
    body: HomeChangeInput;
    path?: never;
    query?: never;
    url: '/api/home/layout';
};

export type UpdateHomeLayoutErrors = {
    /**
     * HOME_WIDGET_TOOL_NOT_READ, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateHomeLayoutError = UpdateHomeLayoutErrors[keyof UpdateHomeLayoutErrors];

export type UpdateHomeLayoutResponses = {
    /**
     * Change the main screen: a layout, its reset to the default, or the owner's own widgets
     */
    200: HomeBoard;
};

export type UpdateHomeLayoutResponse = UpdateHomeLayoutResponses[keyof UpdateHomeLayoutResponses];

export type PinHomeWidgetData = {
    body: HomePinBody;
    path?: never;
    query?: never;
    url: '/api/home/widgets';
};

export type PinHomeWidgetErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * HOME_BOARD_FULL, VIEW_UNAVAILABLE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type PinHomeWidgetError = PinHomeWidgetErrors[keyof PinHomeWidgetErrors];

export type PinHomeWidgetResponses = {
    /**
     * Keep a view a chat showed on the main screen as the owner's own widget
     */
    200: HomePinned;
};

export type PinHomeWidgetResponse = PinHomeWidgetResponses[keyof PinHomeWidgetResponses];

export type UpdateHomeWidgetData = {
    body: HomeWidgetEdit;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/home/widgets/{id}';
};

export type UpdateHomeWidgetErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * AI_REFUSED_IN_WIDGET, VIEW_UNAVAILABLE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * HOME_WIDGET_TOO_SLOW
     */
    504: ProblemDetails;
};

export type UpdateHomeWidgetError = UpdateHomeWidgetErrors[keyof UpdateHomeWidgetErrors];

export type UpdateHomeWidgetResponses = {
    /**
     * Rename a widget of the owner's own, set the parameters of a view or the refresh
     */
    200: HomeEdited;
};

export type UpdateHomeWidgetResponse = UpdateHomeWidgetResponses[keyof UpdateHomeWidgetResponses];

export type ReadHomeWidgetData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/home/widgets/{id}/data';
};

export type ReadHomeWidgetErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ReadHomeWidgetError = ReadHomeWidgetErrors[keyof ReadHomeWidgetErrors];

export type ReadHomeWidgetResponses = {
    /**
     * The data of an assembled widget, computed from its read tools, no model takes part
     */
    200: HomeWidgetData;
};

export type ReadHomeWidgetResponse = ReadHomeWidgetResponses[keyof ReadHomeWidgetResponses];

export type RenderHomeWidgetData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/home/widgets/{id}/view';
};

export type RenderHomeWidgetErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * AI_REFUSED_IN_WIDGET, VIEW_UNAVAILABLE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * HOME_WIDGET_TOO_SLOW
     */
    504: ProblemDetails;
};

export type RenderHomeWidgetError = RenderHomeWidgetErrors[keyof RenderHomeWidgetErrors];

export type RenderHomeWidgetResponses = {
    /**
     * Draw one of the owner's own widgets with fresh data, no model takes part
     */
    200: HomeWidgetNode;
};

export type RenderHomeWidgetResponse = RenderHomeWidgetResponses[keyof RenderHomeWidgetResponses];

export type PinHomePageData = {
    body: HomePinPageBody;
    path?: never;
    query?: never;
    url: '/api/home/pages';
};

export type PinHomePageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * HOME_BOARD_FULL, PAGE_NOT_HTML
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type PinHomePageError = PinHomePageErrors[keyof PinHomePageErrors];

export type PinHomePageResponses = {
    /**
     * Keep an HTML artifact on the main screen as a widget, without any access to data
     */
    200: HomePinned;
};

export type PinHomePageResponse = PinHomePageResponses[keyof PinHomePageResponses];

export type GetHomePageData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/home/pages/{id}';
};

export type GetHomePageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetHomePageError = GetHomePageErrors[keyof GetHomePageErrors];

export type GetHomePageResponses = {
    /**
     * An HTML widget: the latest page, the data it asks for and whether it is allowed
     */
    200: HomePageStatus;
};

export type GetHomePageResponse = GetHomePageResponses[keyof GetHomePageResponses];

export type RevokeHomePageData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/home/pages/{id}/access';
};

export type RevokeHomePageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RevokeHomePageError = RevokeHomePageErrors[keyof RevokeHomePageErrors];

export type RevokeHomePageResponses = {
    /**
     * Take the access to data away from an HTML widget
     */
    200: HomePageStatus;
};

export type RevokeHomePageResponse = RevokeHomePageResponses[keyof RevokeHomePageResponses];

export type AllowHomePageData = {
    body: HomePageAllowBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/home/pages/{id}/access';
};

export type AllowHomePageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * HOME_WIDGET_SOURCE_UNAVAILABLE, PAGE_ACCESS_OUTDATED
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AllowHomePageError = AllowHomePageErrors[keyof AllowHomePageErrors];

export type AllowHomePageResponses = {
    /**
     * The owner lets the shown version of a page read the listed data
     */
    200: HomePageStatus;
};

export type AllowHomePageResponse = AllowHomePageResponses[keyof AllowHomePageResponses];

export type ReadHomePageDataData = {
    body?: never;
    path: {
        id: string;
    };
    query: {
        versionId: string;
    };
    url: '/api/home/pages/{id}/data';
};

export type ReadHomePageDataErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * PAGE_ACCESS_OUTDATED
     */
    409: ProblemDetails;
    /**
     * RATE_LIMITED
     */
    429: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ReadHomePageDataError = ReadHomePageDataErrors[keyof ReadHomePageDataErrors];

export type ReadHomePageDataResponses = {
    /**
     * The answers of the declared read tools, for the allowed version of a page only
     */
    200: HomePageData;
};

export type ReadHomePageDataResponse = ReadHomePageDataResponses[keyof ReadHomePageDataResponses];

export type ClearPageStorageData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/artifacts/{id}/storage';
};

export type ClearPageStorageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ClearPageStorageError = ClearPageStorageErrors[keyof ClearPageStorageErrors];

export type ClearPageStorageResponses = {
    /**
     * Forget everything an HTML page keeps, in the trash or not
     */
    200: PageStorageCleared;
};

export type ClearPageStorageResponse = ClearPageStorageResponses[keyof ClearPageStorageResponses];

export type ReadPageStorageData = {
    body?: never;
    path: {
        id: string;
    };
    query?: {
        versionId?: string;
    };
    url: '/api/artifacts/{id}/storage';
};

export type ReadPageStorageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * PAGE_ACCESS_OUTDATED
     */
    409: ProblemDetails;
    /**
     * RATE_LIMITED
     */
    429: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ReadPageStorageError = ReadPageStorageErrors[keyof ReadPageStorageErrors];

export type ReadPageStorageResponses = {
    /**
     * Everything an HTML page keeps
     */
    200: PageStorage;
};

export type ReadPageStorageResponse = ReadPageStorageResponses[keyof ReadPageStorageResponses];

export type RemovePageStorageData = {
    body?: never;
    path: {
        key: string;
        id: string;
    };
    query?: {
        versionId?: string;
    };
    url: '/api/artifacts/{id}/storage/{key}';
};

export type RemovePageStorageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * PAGE_ACCESS_OUTDATED
     */
    409: ProblemDetails;
    /**
     * RATE_LIMITED
     */
    429: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RemovePageStorageError = RemovePageStorageErrors[keyof RemovePageStorageErrors];

export type RemovePageStorageResponses = {
    /**
     * Forget one value of an HTML page
     */
    200: PageStorageDone;
};

export type RemovePageStorageResponse = RemovePageStorageResponses[keyof RemovePageStorageResponses];

export type WritePageStorageData = {
    body: PageStorageValueBody;
    path: {
        key: string;
        id: string;
    };
    query?: {
        versionId?: string;
    };
    url: '/api/artifacts/{id}/storage/{key}';
};

export type WritePageStorageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * PAGE_ACCESS_OUTDATED, PAGE_STORAGE_FULL
     */
    409: ProblemDetails;
    /**
     * RATE_LIMITED
     */
    429: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type WritePageStorageError = WritePageStorageErrors[keyof WritePageStorageErrors];

export type WritePageStorageResponses = {
    /**
     * Save one value of an HTML page
     */
    200: PageStorageDone;
};

export type WritePageStorageResponse = WritePageStorageResponses[keyof WritePageStorageResponses];

export type ListThemesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/themes';
};

export type ListThemesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListThemesError = ListThemesErrors[keyof ListThemesErrors];

export type ListThemesResponses = {
    /**
     * The owner's themes, the built-in one and which of them is on
     */
    200: ThemeList;
};

export type ListThemesResponse = ListThemesResponses[keyof ListThemesResponses];

export type CreateThemeData = {
    body: ThemeInput;
    path?: never;
    query?: never;
    url: '/api/themes';
};

export type CreateThemeErrors = {
    /**
     * BAD_REQUEST, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * FONT_NOT_SUITABLE
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateThemeError = CreateThemeErrors[keyof CreateThemeErrors];

export type CreateThemeResponses = {
    /**
     * Add a theme: a copy of another one or an imported file
     */
    201: Theme;
};

export type CreateThemeResponse = CreateThemeResponses[keyof CreateThemeResponses];

export type GetActiveThemeStyleData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/themes/active';
};

export type GetActiveThemeStyleErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetActiveThemeStyleError = GetActiveThemeStyleErrors[keyof GetActiveThemeStyleErrors];

export type GetActiveThemeStyleResponses = {
    /**
     * The stylesheet of the theme that is on, empty for the built-in one
     */
    200: ActiveThemeStyle;
};

export type GetActiveThemeStyleResponse = GetActiveThemeStyleResponses[keyof GetActiveThemeStyleResponses];

export type ActivateThemeData = {
    body: ActiveThemeInputInput;
    path?: never;
    query?: never;
    url: '/api/themes/active';
};

export type ActivateThemeErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * FONT_SOURCE_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type ActivateThemeError = ActivateThemeErrors[keyof ActivateThemeErrors];

export type ActivateThemeResponses = {
    /**
     * Put a theme on, or go back to the built-in one with null
     */
    200: ActiveThemeStyle;
};

export type ActivateThemeResponse = ActivateThemeResponses[keyof ActivateThemeResponses];

export type DeleteThemeData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/themes/{id}';
};

export type DeleteThemeErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteThemeError = DeleteThemeErrors[keyof DeleteThemeErrors];

export type DeleteThemeResponses = {
    /**
     * Remove a theme; if it was on, the built-in one comes back
     */
    200: ActiveThemeInput;
};

export type DeleteThemeResponse = DeleteThemeResponses[keyof DeleteThemeResponses];

export type UpdateThemeData = {
    body: ThemeInput;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/themes/{id}';
};

export type UpdateThemeErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateThemeError = UpdateThemeErrors[keyof UpdateThemeErrors];

export type UpdateThemeResponses = {
    /**
     * Change the name or the tokens of a theme
     */
    200: Theme;
};

export type UpdateThemeResponse = UpdateThemeResponses[keyof UpdateThemeResponses];

export type SearchFontsData = {
    body?: never;
    path?: never;
    query?: {
        query?: string;
    };
    url: '/api/themes/fonts';
};

export type SearchFontsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * FONT_SOURCE_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type SearchFontsError = SearchFontsErrors[keyof SearchFontsErrors];

export type SearchFontsResponses = {
    /**
     * Families of Google Fonts that have Cyrillic, by a part of the name
     */
    200: FontList;
};

export type SearchFontsResponse = SearchFontsResponses[keyof SearchFontsResponses];

export type GetFontFileData = {
    body?: never;
    path: {
        file: string;
        slug: string;
    };
    query?: never;
    url: '/api/themes/fonts/{slug}/{file}';
};

export type GetFontFileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetFontFileError = GetFontFileErrors[keyof GetFontFileErrors];

export type GetFontFileResponses = {
    /**
     * One file of a font the hub has downloaded
     */
    200: Blob | File;
};

export type GetFontFileResponse = GetFontFileResponses[keyof GetFontFileResponses];

export type GetChatTextData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/appearance/chat-text';
};

export type GetChatTextErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetChatTextError = GetChatTextErrors[keyof GetChatTextErrors];

export type GetChatTextResponses = {
    /**
     * The size of the text of chats
     */
    200: ChatText;
};

export type GetChatTextResponse = GetChatTextResponses[keyof GetChatTextResponses];

export type SetChatTextData = {
    body: ChatTextInput;
    path?: never;
    query?: never;
    url: '/api/appearance/chat-text';
};

export type SetChatTextErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetChatTextError = SetChatTextErrors[keyof SetChatTextErrors];

export type SetChatTextResponses = {
    /**
     * Change the size of the text of chats
     */
    200: ChatText;
};

export type SetChatTextResponse = SetChatTextResponses[keyof SetChatTextResponses];

export type GetMobileNavigationData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/appearance/mobile-navigation';
};

export type GetMobileNavigationErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetMobileNavigationError = GetMobileNavigationErrors[keyof GetMobileNavigationErrors];

export type GetMobileNavigationResponses = {
    /**
     * The account's ordered tabs for the phone and Mini App, or the defaults
     */
    200: MobileNavigation;
};

export type GetMobileNavigationResponse = GetMobileNavigationResponses[keyof GetMobileNavigationResponses];

export type SetMobileNavigationData = {
    body: MobileNavigationInput;
    path?: never;
    query?: never;
    url: '/api/appearance/mobile-navigation';
};

export type SetMobileNavigationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetMobileNavigationError = SetMobileNavigationErrors[keyof SetMobileNavigationErrors];

export type SetMobileNavigationResponses = {
    /**
     * Set up to five mobile tabs in display order and choose whether to show labels and where the Mini App opens
     */
    200: MobileNavigation;
};

export type SetMobileNavigationResponse = SetMobileNavigationResponses[keyof SetMobileNavigationResponses];

export type ListModuleDraftsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/drafts';
};

export type ListModuleDraftsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListModuleDraftsError = ListModuleDraftsErrors[keyof ListModuleDraftsErrors];

export type ListModuleDraftsResponses = {
    /**
     * Drafts and confirmations of modules that wait for the owner, newest first
     */
    200: ModuleDraftList;
};

export type ListModuleDraftsResponse = ListModuleDraftsResponses[keyof ListModuleDraftsResponses];

export type CreateModuleDraftData = {
    body: ModuleDraftCreate;
    path?: never;
    query?: never;
    url: '/api/drafts';
};

export type CreateModuleDraftErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateModuleDraftError = CreateModuleDraftErrors[keyof CreateModuleDraftErrors];

export type CreateModuleDraftResponses = {
    /**
     * Propose a record of a module's entity; nothing is written until it is saved
     */
    201: ModuleDraft;
};

export type CreateModuleDraftResponse = CreateModuleDraftResponses[keyof CreateModuleDraftResponses];

export type UpdateModuleDraftData = {
    body: ModuleDraftUpdate;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/drafts/{id}';
};

export type UpdateModuleDraftErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * DRAFT_NOT_PENDING, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateModuleDraftError = UpdateModuleDraftErrors[keyof UpdateModuleDraftErrors];

export type UpdateModuleDraftResponses = {
    /**
     * Change what a draft holds before it is saved
     */
    200: ModuleDraft;
};

export type UpdateModuleDraftResponse = UpdateModuleDraftResponses[keyof UpdateModuleDraftResponses];

export type DecideModuleDraftData = {
    body: ModuleDraftDecision;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/drafts/{id}/decision';
};

export type DecideModuleDraftErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * DRAFT_NOT_PENDING, MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DecideModuleDraftError = DecideModuleDraftErrors[keyof DecideModuleDraftErrors];

export type DecideModuleDraftResponses = {
    /**
     * Save a draft or confirm a write, or decline it
     */
    200: ModuleDraft;
};

export type DecideModuleDraftResponse = DecideModuleDraftResponses[keyof DecideModuleDraftResponses];

export type UndoModuleDraftData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/drafts/{id}/undo';
};

export type UndoModuleDraftErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_ACTION_FAILED, MODULE_INACTIVE, TOOL_CALL_NOT_UNDOABLE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UndoModuleDraftError = UndoModuleDraftErrors[keyof UndoModuleDraftErrors];

export type UndoModuleDraftResponses = {
    /**
     * Undo a reversible write of a module screen inside its ten-minute window
     */
    200: ModuleDraft;
};

export type UndoModuleDraftResponse = UndoModuleDraftResponses[keyof UndoModuleDraftResponses];

export type RunModuleActionData = {
    body: ModuleAction;
    path?: never;
    query?: never;
    url: '/api/module-actions';
};

export type RunModuleActionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RunModuleActionError = RunModuleActionErrors[keyof RunModuleActionErrors];

export type RunModuleActionResponses = {
    /**
     * Press a button of a module's screen, under the write policy of the agent
     */
    200: ModuleActionResult;
};

export type RunModuleActionResponse = RunModuleActionResponses[keyof RunModuleActionResponses];

export type ListModuleCommandsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/module-commands';
};

export type ListModuleCommandsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListModuleCommandsError = ListModuleCommandsErrors[keyof ListModuleCommandsErrors];

export type ListModuleCommandsResponses = {
    /**
     * The commands of the modules the account sees
     */
    200: ModuleCommandList;
};

export type ListModuleCommandsResponse = ListModuleCommandsResponses[keyof ListModuleCommandsResponses];

export type RunModuleCommandData = {
    body: ModuleCommandRun;
    path?: never;
    query?: never;
    url: '/api/module-commands';
};

export type RunModuleCommandErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * FORBIDDEN, MODULE_NOT_ALLOWED, MODULE_SWITCHED_OFF
     */
    403: ProblemDetails;
    /**
     * MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RunModuleCommandError = RunModuleCommandErrors[keyof RunModuleCommandErrors];

export type RunModuleCommandResponses = {
    /**
     * Run a command of a module, under the write policy of the agent
     */
    200: ModuleCommandResult;
};

export type RunModuleCommandResponse = RunModuleCommandResponses[keyof RunModuleCommandResponses];

export type GetModuleMessagesData = {
    body?: never;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/module-ui/{slug}/messages';
};

export type GetModuleMessagesErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetModuleMessagesError = GetModuleMessagesErrors[keyof GetModuleMessagesErrors];

export type GetModuleMessagesResponses = {
    /**
     * The strings of a module in the owner's language
     */
    200: ModuleMessages;
};

export type GetModuleMessagesResponse = GetModuleMessagesResponses[keyof GetModuleMessagesResponses];

export type RenderModuleViewData = {
    body: ModuleViewRequest;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/module-ui/{slug}/views';
};

export type RenderModuleViewErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * MODULE_ACTION_FAILED
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RenderModuleViewError = RenderModuleViewErrors[keyof RenderModuleViewErrors];

export type RenderModuleViewResponses = {
    /**
     * Draw a view of a module as a UI schema
     */
    200: ModuleView;
};

export type RenderModuleViewResponse = RenderModuleViewResponses[keyof RenderModuleViewResponses];

export type ListRecordLinksData = {
    body?: never;
    path?: never;
    query: {
        type: string;
        id: string;
    };
    url: '/api/links';
};

export type ListRecordLinksErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListRecordLinksError = ListRecordLinksErrors[keyof ListRecordLinksErrors];

export type ListRecordLinksResponses = {
    /**
     * What is linked to a record
     */
    200: RecordLinks;
};

export type ListRecordLinksResponse = ListRecordLinksResponses[keyof ListRecordLinksResponses];

export type CreateRecordLinkData = {
    body: CreateLinkBody;
    path?: never;
    query?: never;
    url: '/api/links';
};

export type CreateRecordLinkErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateRecordLinkError = CreateRecordLinkErrors[keyof CreateRecordLinkErrors];

export type CreateRecordLinkResponses = {
    /**
     * Link two records; linking them again returns the same link
     */
    201: CreatedLink;
};

export type CreateRecordLinkResponse = CreateRecordLinkResponses[keyof CreateRecordLinkResponses];

export type FindLinkCandidatesData = {
    body?: never;
    path?: never;
    query: {
        type: string;
        id: string;
        query?: string;
        limit?: number;
    };
    url: '/api/links/candidates';
};

export type FindLinkCandidatesErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type FindLinkCandidatesError = FindLinkCandidatesErrors[keyof FindLinkCandidatesErrors];

export type FindLinkCandidatesResponses = {
    /**
     * Records that may still be linked to a record, by words or the newest ones
     */
    200: LinkCandidates;
};

export type FindLinkCandidatesResponse = FindLinkCandidatesResponses[keyof FindLinkCandidatesResponses];

export type DeleteRecordLinkData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/links/{id}';
};

export type DeleteRecordLinkErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteRecordLinkError = DeleteRecordLinkErrors[keyof DeleteRecordLinkErrors];

export type DeleteRecordLinkResponses = {
    /**
     * Remove a link; both records stay
     */
    204: void;
};

export type DeleteRecordLinkResponse = DeleteRecordLinkResponses[keyof DeleteRecordLinkResponses];

export type ListExtensionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/extensions';
};

export type ListExtensionsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListExtensionsError = ListExtensionsErrors[keyof ListExtensionsErrors];

export type ListExtensionsResponses = {
    /**
     * The installed skills and the connected MCP servers with their tools
     */
    200: ExtensionList;
};

export type ListExtensionsResponse = ListExtensionsResponses[keyof ListExtensionsResponses];

export type SearchSkillCatalogData = {
    body?: never;
    path?: never;
    query?: {
        q?: string;
        cursor?: string;
    };
    url: '/api/extensions/catalog';
};

export type SearchSkillCatalogErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * SKILL_SOURCE_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type SearchSkillCatalogError = SearchSkillCatalogErrors[keyof SearchSkillCatalogErrors];

export type SearchSkillCatalogResponses = {
    /**
     * Skills of the known catalogs that mention the words of the query
     */
    200: SkillCatalog;
};

export type SearchSkillCatalogResponse = SearchSkillCatalogResponses[keyof SearchSkillCatalogResponses];

export type SearchMcpRegistryData = {
    body?: never;
    path?: never;
    query?: {
        q?: string;
        cursor?: string;
    };
    url: '/api/extensions/registry';
};

export type SearchMcpRegistryErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MCP_REGISTRY_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type SearchMcpRegistryError = SearchMcpRegistryErrors[keyof SearchMcpRegistryErrors];

export type SearchMcpRegistryResponses = {
    /**
     * Active latest servers of the official MCP Registry whose name matches the query
     */
    200: McpRegistryPage;
};

export type SearchMcpRegistryResponse = SearchMcpRegistryResponses[keyof SearchMcpRegistryResponses];

export type ListExtensionCallsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/extensions/journal';
};

export type ListExtensionCallsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListExtensionCallsError = ListExtensionCallsErrors[keyof ListExtensionCallsErrors];

export type ListExtensionCallsResponses = {
    /**
     * The latest calls the agent made to extensions, newest first
     */
    200: ExtensionJournal;
};

export type ListExtensionCallsResponse = ListExtensionCallsResponses[keyof ListExtensionCallsResponses];

export type InstallSkillData = {
    body: InstallSkillRequest;
    path?: never;
    query?: never;
    url: '/api/extensions/skills';
};

export type InstallSkillErrors = {
    /**
     * SKILL_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * EXTENSION_LIMIT
     */
    409: ProblemDetails;
    /**
     * SKILL_TOO_LARGE
     */
    413: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * SKILL_SOURCE_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type InstallSkillError = InstallSkillErrors[keyof InstallSkillErrors];

export type InstallSkillResponses = {
    /**
     * Install a skill from the catalog, by address or from a file; the same name is replaced
     */
    201: AgentSkill;
};

export type InstallSkillResponse = InstallSkillResponses[keyof InstallSkillResponses];

export type RemoveSkillData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/extensions/skills/{id}';
};

export type RemoveSkillErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RemoveSkillError = RemoveSkillErrors[keyof RemoveSkillErrors];

export type RemoveSkillResponses = {
    /**
     * Delete a skill with its files and keys
     */
    204: void;
};

export type RemoveSkillResponse = RemoveSkillResponses[keyof RemoveSkillResponses];

export type ChangeSkillData = {
    body: ChangeSkillRequest;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/extensions/skills/{id}';
};

export type ChangeSkillErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ChangeSkillError = ChangeSkillErrors[keyof ChangeSkillErrors];

export type ChangeSkillResponses = {
    /**
     * Switch a skill on or off and fill in its keys
     */
    200: AgentSkill;
};

export type ChangeSkillResponse = ChangeSkillResponses[keyof ChangeSkillResponses];

export type UpdateSkillData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/extensions/skills/{id}/update';
};

export type UpdateSkillErrors = {
    /**
     * SKILL_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * SKILL_NOT_UPDATABLE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * SKILL_SOURCE_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type UpdateSkillError = UpdateSkillErrors[keyof UpdateSkillErrors];

export type UpdateSkillResponses = {
    /**
     * Download a skill again from where it came from
     */
    200: AgentSkill;
};

export type UpdateSkillResponse = UpdateSkillResponses[keyof UpdateSkillResponses];

export type AddMcpServerData = {
    body: AddMcpServerRequest;
    path?: never;
    query?: never;
    url: '/api/extensions/servers';
};

export type AddMcpServerErrors = {
    /**
     * MCP_ADDRESS_REJECTED, MCP_NOT_RUNNABLE, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * EXTENSION_LIMIT, EXTENSION_RUNTIME_MISSING
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MCP_REGISTRY_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type AddMcpServerError = AddMcpServerErrors[keyof AddMcpServerErrors];

export type AddMcpServerResponses = {
    /**
     * Add an MCP server and queue its first check; answers at once with its id, the outcome appears in the list
     */
    202: McpServer;
};

export type AddMcpServerResponse = AddMcpServerResponses[keyof AddMcpServerResponses];

export type RemoveMcpServerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/extensions/servers/{id}';
};

export type RemoveMcpServerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RemoveMcpServerError = RemoveMcpServerErrors[keyof RemoveMcpServerErrors];

export type RemoveMcpServerResponses = {
    /**
     * Disconnect a server and forget its keys
     */
    204: void;
};

export type RemoveMcpServerResponse = RemoveMcpServerResponses[keyof RemoveMcpServerResponses];

export type ChangeMcpServerData = {
    body: ChangeMcpServerRequest;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/extensions/servers/{id}';
};

export type ChangeMcpServerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * EXTENSION_RUNTIME_MISSING
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ChangeMcpServerError = ChangeMcpServerErrors[keyof ChangeMcpServerErrors];

export type ChangeMcpServerResponses = {
    /**
     * Switch a server on or off, choose whether writes ask first, fill in its keys
     */
    200: McpServer;
};

export type ChangeMcpServerResponse = ChangeMcpServerResponses[keyof ChangeMcpServerResponses];

export type CheckMcpServerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/extensions/servers/{id}/check';
};

export type CheckMcpServerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * EXTENSION_RUNTIME_MISSING
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CheckMcpServerError = CheckMcpServerErrors[keyof CheckMcpServerErrors];

export type CheckMcpServerResponses = {
    /**
     * Queue a new connection to a server; its status and tools change when the check ends
     */
    202: McpServer;
};

export type CheckMcpServerResponse = CheckMcpServerResponses[keyof CheckMcpServerResponses];

export type UpdateMcpServerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/extensions/servers/{id}/update';
};

export type UpdateMcpServerErrors = {
    /**
     * MCP_ADDRESS_REJECTED, MCP_NOT_RUNNABLE, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * EXTENSION_RUNTIME_MISSING
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MCP_REGISTRY_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type UpdateMcpServerError = UpdateMcpServerErrors[keyof UpdateMcpServerErrors];

export type UpdateMcpServerResponses = {
    /**
     * Take the latest version of a server from the registry, keeping its keys, and queue its check
     */
    202: McpServer;
};

export type UpdateMcpServerResponse = UpdateMcpServerResponses[keyof UpdateMcpServerResponses];

export type AuthorizeMcpServerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/extensions/servers/{id}/authorize';
};

export type AuthorizeMcpServerErrors = {
    /**
     * BAD_REQUEST, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MCP_OAUTH_FAILED
     */
    502: ProblemDetails;
};

export type AuthorizeMcpServerError = AuthorizeMcpServerErrors[keyof AuthorizeMcpServerErrors];

export type AuthorizeMcpServerResponses = {
    /**
     * Start the sign-in of a remote server through its OAuth
     */
    200: McpAuthorization;
};

export type AuthorizeMcpServerResponse = AuthorizeMcpServerResponses[keyof AuthorizeMcpServerResponses];

export type CompleteMcpAuthorizationData = {
    body?: never;
    path?: never;
    query?: {
        state?: string;
        code?: string;
    };
    url: '/api/extensions/oauth/callback';
};

export type CompleteMcpAuthorizationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CompleteMcpAuthorizationError = CompleteMcpAuthorizationErrors[keyof CompleteMcpAuthorizationErrors];

export type ListOwnMcpServersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/mcp/servers';
};

export type ListOwnMcpServersErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListOwnMcpServersError = ListOwnMcpServersErrors[keyof ListOwnMcpServersErrors];

export type ListOwnMcpServersResponses = {
    /**
     * The MCP servers of this account, and whether it may connect them
     */
    200: OwnMcpServerList;
};

export type ListOwnMcpServersResponse = ListOwnMcpServersResponses[keyof ListOwnMcpServersResponses];

export type AddOwnMcpServerData = {
    body: AddMcpServerRequest;
    path?: never;
    query?: never;
    url: '/api/mcp/servers';
};

export type AddOwnMcpServerErrors = {
    /**
     * MCP_ADDRESS_REJECTED, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MCP_ONLY_REMOTE_ALLOWED
     */
    403: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * EXTENSION_LIMIT
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MCP_REGISTRY_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type AddOwnMcpServerError = AddOwnMcpServerErrors[keyof AddOwnMcpServerErrors];

export type AddOwnMcpServerResponses = {
    /**
     * Add a remote MCP server of one's own and queue its first check
     */
    202: McpServer;
};

export type AddOwnMcpServerResponse = AddOwnMcpServerResponses[keyof AddOwnMcpServerResponses];

export type SearchOwnMcpRegistryData = {
    body?: never;
    path?: never;
    query?: {
        q?: string;
        cursor?: string;
    };
    url: '/api/mcp/registry';
};

export type SearchOwnMcpRegistryErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MCP_REGISTRY_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type SearchOwnMcpRegistryError = SearchOwnMcpRegistryErrors[keyof SearchOwnMcpRegistryErrors];

export type SearchOwnMcpRegistryResponses = {
    /**
     * Servers of the official MCP Registry, for an account that may connect them
     */
    200: McpRegistryPage;
};

export type SearchOwnMcpRegistryResponse = SearchOwnMcpRegistryResponses[keyof SearchOwnMcpRegistryResponses];

export type RemoveOwnMcpServerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/mcp/servers/{id}';
};

export type RemoveOwnMcpServerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RemoveOwnMcpServerError = RemoveOwnMcpServerErrors[keyof RemoveOwnMcpServerErrors];

export type RemoveOwnMcpServerResponses = {
    /**
     * Disconnect a server and forget its keys
     */
    204: void;
};

export type RemoveOwnMcpServerResponse = RemoveOwnMcpServerResponses[keyof RemoveOwnMcpServerResponses];

export type ChangeOwnMcpServerData = {
    body: ChangeMcpServerRequest;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/mcp/servers/{id}';
};

export type ChangeOwnMcpServerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ChangeOwnMcpServerError = ChangeOwnMcpServerErrors[keyof ChangeOwnMcpServerErrors];

export type ChangeOwnMcpServerResponses = {
    /**
     * Switch a server on or off, choose whether writes ask first, fill in its keys
     */
    200: McpServer;
};

export type ChangeOwnMcpServerResponse = ChangeOwnMcpServerResponses[keyof ChangeOwnMcpServerResponses];

export type CheckOwnMcpServerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/mcp/servers/{id}/check';
};

export type CheckOwnMcpServerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CheckOwnMcpServerError = CheckOwnMcpServerErrors[keyof CheckOwnMcpServerErrors];

export type CheckOwnMcpServerResponses = {
    /**
     * Queue a new connection to a server
     */
    202: McpServer;
};

export type CheckOwnMcpServerResponse = CheckOwnMcpServerResponses[keyof CheckOwnMcpServerResponses];

export type UpdateOwnMcpServerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/mcp/servers/{id}/update';
};

export type UpdateOwnMcpServerErrors = {
    /**
     * MCP_ADDRESS_REJECTED, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MCP_ONLY_REMOTE_ALLOWED
     */
    403: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MCP_REGISTRY_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type UpdateOwnMcpServerError = UpdateOwnMcpServerErrors[keyof UpdateOwnMcpServerErrors];

export type UpdateOwnMcpServerResponses = {
    /**
     * Take the latest version of a server from the registry and queue its check
     */
    202: McpServer;
};

export type UpdateOwnMcpServerResponse = UpdateOwnMcpServerResponses[keyof UpdateOwnMcpServerResponses];

export type AuthorizeOwnMcpServerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/mcp/servers/{id}/authorize';
};

export type AuthorizeOwnMcpServerErrors = {
    /**
     * BAD_REQUEST, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MCP_OAUTH_FAILED
     */
    502: ProblemDetails;
};

export type AuthorizeOwnMcpServerError = AuthorizeOwnMcpServerErrors[keyof AuthorizeOwnMcpServerErrors];

export type AuthorizeOwnMcpServerResponses = {
    /**
     * Start the sign-in of a remote server through its OAuth
     */
    200: McpAuthorization;
};

export type AuthorizeOwnMcpServerResponse = AuthorizeOwnMcpServerResponses[keyof AuthorizeOwnMcpServerResponses];

export type CompleteOwnMcpAuthorizationData = {
    body?: never;
    path?: never;
    query?: {
        state?: string;
        code?: string;
    };
    url: '/api/mcp/oauth/callback';
};

export type CompleteOwnMcpAuthorizationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CompleteOwnMcpAuthorizationError = CompleteOwnMcpAuthorizationErrors[keyof CompleteOwnMcpAuthorizationErrors];

export type ListAccountsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/accounts';
};

export type ListAccountsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAccountsError = ListAccountsErrors[keyof ListAccountsErrors];

export type ListAccountsResponses = {
    /**
     * Every account with its spending, amounts and error codes, never its content
     */
    200: ManagedAccountList;
};

export type ListAccountsResponse = ListAccountsResponses[keyof ListAccountsResponses];

export type GetRegistrationData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/accounts/registration';
};

export type GetRegistrationErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetRegistrationError = GetRegistrationErrors[keyof GetRegistrationErrors];

export type GetRegistrationResponses = {
    /**
     * Who may make an account
     */
    200: Registration;
};

export type GetRegistrationResponse = GetRegistrationResponses[keyof GetRegistrationResponses];

export type SetRegistrationData = {
    body: SetRegistrationBody;
    path?: never;
    query?: never;
    url: '/api/accounts/registration';
};

export type SetRegistrationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetRegistrationError = SetRegistrationErrors[keyof SetRegistrationErrors];

export type SetRegistrationResponses = {
    /**
     * Close registration or open it to invitations
     */
    200: Registration;
};

export type SetRegistrationResponse = SetRegistrationResponses[keyof SetRegistrationResponses];

export type ListInvitesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/accounts/invites';
};

export type ListInvitesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListInvitesError = ListInvitesErrors[keyof ListInvitesErrors];

export type ListInvitesResponses = {
    /**
     * The latest invitations
     */
    200: InviteList;
};

export type ListInvitesResponse = ListInvitesResponses[keyof ListInvitesResponses];

export type CreateInviteData = {
    body: CreateInviteBody;
    path?: never;
    query?: never;
    url: '/api/accounts/invites';
};

export type CreateInviteErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateInviteError = CreateInviteErrors[keyof CreateInviteErrors];

export type CreateInviteResponses = {
    /**
     * Make an invitation; its links are in this answer only
     */
    201: CreatedInvite;
};

export type CreateInviteResponse = CreateInviteResponses[keyof CreateInviteResponses];

export type RevokeInviteData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/accounts/invites/{id}';
};

export type RevokeInviteErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RevokeInviteError = RevokeInviteErrors[keyof RevokeInviteErrors];

export type RevokeInviteResponses = {
    /**
     * Stop an invitation from bringing anybody else
     */
    204: void;
};

export type RevokeInviteResponse = RevokeInviteResponses[keyof RevokeInviteResponses];

export type BlockAccountData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/accounts/{id}/block';
};

export type BlockAccountErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type BlockAccountError = BlockAccountErrors[keyof BlockAccountErrors];

export type BlockAccountResponses = {
    /**
     * Take away every way in and stop what runs; the data stays
     */
    200: ManagedAccount;
};

export type BlockAccountResponse = BlockAccountResponses[keyof BlockAccountResponses];

export type UnblockAccountData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/accounts/{id}/unblock';
};

export type UnblockAccountErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UnblockAccountError = UnblockAccountErrors[keyof UnblockAccountErrors];

export type UnblockAccountResponses = {
    /**
     * Let a blocked account sign in again
     */
    200: ManagedAccount;
};

export type UnblockAccountResponse = UnblockAccountResponses[keyof UnblockAccountResponses];

export type GetAccountProfileData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/account/profile';
};

export type GetAccountProfileErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAccountProfileError = GetAccountProfileErrors[keyof GetAccountProfileErrors];

export type GetAccountProfileResponses = {
    /**
     * The name, handle and picture of the account and whether Telegram supplies them
     */
    200: AccountProfile;
};

export type GetAccountProfileResponse = GetAccountProfileResponses[keyof GetAccountProfileResponses];

export type SetAccountProfileData = {
    body: SetAccountProfileBody;
    path?: never;
    query?: never;
    url: '/api/account/profile';
};

export type SetAccountProfileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetAccountProfileError = SetAccountProfileErrors[keyof SetAccountProfileErrors];

export type SetAccountProfileResponses = {
    /**
     * Choose the name and whether Telegram supplies the profile
     */
    200: AccountProfile;
};

export type SetAccountProfileResponse = SetAccountProfileResponses[keyof SetAccountProfileResponses];

export type GetAvatarData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/avatars/{userId}';
};

export type GetAvatarErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAvatarError = GetAvatarErrors[keyof GetAvatarErrors];

export type GetAvatarResponses = {
    /**
     * The small picture of an account, for its owner, an administrator and people who share with it
     */
    200: Blob | File;
};

export type GetAvatarResponse = GetAvatarResponses[keyof GetAvatarResponses];

export type DeleteOwnAccountData = {
    body: DeleteOwnAccountRequest;
    path?: never;
    query?: never;
    url: '/api/account/delete';
};

export type DeleteOwnAccountErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * ACCOUNT_IS_LAST_ADMINISTRATOR
     */
    409: ProblemDetails;
    /**
     * ACCOUNT_DELETE_CONFIRMATION
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteOwnAccountError = DeleteOwnAccountErrors[keyof DeleteOwnAccountErrors];

export type DeleteOwnAccountResponses = {
    /**
     * Delete this account with its data, files, schedules, grants and sign-ins at once; nothing of it is left but a line without content
     */
    200: DeletedAccount;
};

export type DeleteOwnAccountResponse = DeleteOwnAccountResponses[keyof DeleteOwnAccountResponses];

export type DeleteAccountData = {
    body: DeleteAccountRequest;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/accounts/{id}/delete';
};

export type DeleteAccountErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * ACCOUNT_ADMINISTRATOR_KEPT, ACCOUNT_IS_LAST_ADMINISTRATOR
     */
    409: ProblemDetails;
    /**
     * ACCOUNT_DELETE_CONFIRMATION
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteAccountError = DeleteAccountErrors[keyof DeleteAccountErrors];

export type DeleteAccountResponses = {
    /**
     * Delete another account with its data, files, schedules, grants and sign-ins; nothing of it is left but a line without content
     */
    200: DeletedAccount;
};

export type DeleteAccountResponse = DeleteAccountResponses[keyof DeleteAccountResponses];

export type ListRightsProfilesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/accounts/profiles';
};

export type ListRightsProfilesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListRightsProfilesError = ListRightsProfilesErrors[keyof ListRightsProfilesErrors];

export type ListRightsProfilesResponses = {
    /**
     * The named sets of rights an invitation can be made with
     */
    200: RightsProfileList;
};

export type ListRightsProfilesResponse = ListRightsProfilesResponses[keyof ListRightsProfilesResponses];

export type CreateRightsProfileData = {
    body: RightsProfileBody;
    path?: never;
    query?: never;
    url: '/api/accounts/profiles';
};

export type CreateRightsProfileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateRightsProfileError = CreateRightsProfileErrors[keyof CreateRightsProfileErrors];

export type CreateRightsProfileResponses = {
    /**
     * Keep a set of rights under a name
     */
    201: RightsProfile;
};

export type CreateRightsProfileResponse = CreateRightsProfileResponses[keyof CreateRightsProfileResponses];

export type DeleteRightsProfileData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/accounts/profiles/{id}';
};

export type DeleteRightsProfileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteRightsProfileError = DeleteRightsProfileErrors[keyof DeleteRightsProfileErrors];

export type DeleteRightsProfileResponses = {
    /**
     * Forget a profile
     */
    204: void;
};

export type DeleteRightsProfileResponse = DeleteRightsProfileResponses[keyof DeleteRightsProfileResponses];

export type UpdateRightsProfileData = {
    body: RightsProfileBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/accounts/profiles/{id}';
};

export type UpdateRightsProfileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateRightsProfileError = UpdateRightsProfileErrors[keyof UpdateRightsProfileErrors];

export type UpdateRightsProfileResponses = {
    /**
     * Change a profile; accounts and invitations made with it keep what they have
     */
    200: RightsProfile;
};

export type UpdateRightsProfileResponse = UpdateRightsProfileResponses[keyof UpdateRightsProfileResponses];

export type SetAccountRightsData = {
    body: AccountRightsBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/accounts/{id}/rights';
};

export type SetAccountRightsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetAccountRightsError = SetAccountRightsErrors[keyof SetAccountRightsErrors];

export type SetAccountRightsResponses = {
    /**
     * Say what an account may do; it holds from its next request on
     */
    204: void;
};

export type SetAccountRightsResponse = SetAccountRightsResponses[keyof SetAccountRightsResponses];

export type GetMyRightsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/account/rights';
};

export type GetMyRightsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetMyRightsError = GetMyRightsErrors[keyof GetMyRightsErrors];

export type GetMyRightsResponses = {
    /**
     * What the account that asks may do
     */
    200: MyRights;
};

export type GetMyRightsResponse = GetMyRightsResponses[keyof GetMyRightsResponses];

export type ListSharePeopleData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/sharing/people';
};

export type ListSharePeopleErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListSharePeopleError = ListSharePeopleErrors[keyof ListSharePeopleErrors];

export type ListSharePeopleResponses = {
    /**
     * The accounts of the hub by name, whom something can be offered to
     */
    200: SharePeople;
};

export type ListSharePeopleResponse = ListSharePeopleResponses[keyof ListSharePeopleResponses];

export type ListSharesGivenData = {
    body?: never;
    path?: never;
    query?: {
        space?: string;
        kind?: string;
        resourceId?: string;
    };
    url: '/api/sharing/given';
};

export type ListSharesGivenErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListSharesGivenError = ListSharesGivenErrors[keyof ListSharesGivenErrors];

export type ListSharesGivenResponses = {
    /**
     * What the account has offered or opened to others
     */
    200: GivenShares;
};

export type ListSharesGivenResponse = ListSharesGivenResponses[keyof ListSharesGivenResponses];

export type ListSharesReceivedData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/sharing/received';
};

export type ListSharesReceivedErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListSharesReceivedError = ListSharesReceivedErrors[keyof ListSharesReceivedErrors];

export type ListSharesReceivedResponses = {
    /**
     * What others offered or opened to the account
     */
    200: ReceivedShares;
};

export type ListSharesReceivedResponse = ListSharesReceivedResponses[keyof ListSharesReceivedResponses];

export type ListMutedShareSendersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/sharing/muted';
};

export type ListMutedShareSendersErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListMutedShareSendersError = ListMutedShareSendersErrors[keyof ListMutedShareSendersErrors];

export type ListMutedShareSendersResponses = {
    /**
     * The people whose offers of sharing the account does not receive
     */
    200: MutedShareSenders;
};

export type ListMutedShareSendersResponse = ListMutedShareSendersResponses[keyof ListMutedShareSendersResponses];

export type UnmuteShareSenderData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/muted/{id}';
};

export type UnmuteShareSenderErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UnmuteShareSenderError = UnmuteShareSenderErrors[keyof UnmuteShareSenderErrors];

export type UnmuteShareSenderResponses = {
    /**
     * Receive offers from a person again
     */
    204: void;
};

export type UnmuteShareSenderResponse = UnmuteShareSenderResponses[keyof UnmuteShareSenderResponses];

export type MuteShareSenderData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/muted/{id}';
};

export type MuteShareSenderErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type MuteShareSenderError = MuteShareSenderErrors[keyof MuteShareSenderErrors];

export type MuteShareSenderResponses = {
    /**
     * Stop receiving offers from a person; offers that wait from them are taken away
     */
    204: void;
};

export type MuteShareSenderResponse = MuteShareSenderResponses[keyof MuteShareSenderResponses];

export type OfferShareData = {
    body: OfferShareBody;
    path?: never;
    query?: never;
    url: '/api/sharing/offers';
};

export type OfferShareErrors = {
    /**
     * SHARE_WITH_SELF, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * SHARES_LIMIT_REACHED, SHARE_ALREADY_GIVEN, SHARE_OFFERS_PENDING_LIMIT
     */
    409: ProblemDetails;
    /**
     * SHARE_OFFER_RATE_LIMITED
     */
    429: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type OfferShareError = OfferShareErrors[keyof OfferShareErrors];

export type OfferShareResponses = {
    /**
     * Offer a thing of the account to another one for reading; it shows nothing until accepted
     */
    201: OfferedShare;
};

export type OfferShareResponse = OfferShareResponses[keyof OfferShareResponses];

export type AcceptShareData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/{id}/accept';
};

export type AcceptShareErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * SHARE_UNAVAILABLE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AcceptShareError = AcceptShareErrors[keyof AcceptShareErrors];

export type AcceptShareResponses = {
    /**
     * Accept an offer, so that what it names shows in the account
     */
    204: void;
};

export type AcceptShareResponse = AcceptShareResponses[keyof AcceptShareResponses];

export type DeclineShareData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/{id}/decline';
};

export type DeclineShareErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeclineShareError = DeclineShareErrors[keyof DeclineShareErrors];

export type DeclineShareResponses = {
    /**
     * Turn an offer down
     */
    204: void;
};

export type DeclineShareResponse = DeclineShareResponses[keyof DeclineShareResponses];

export type LeaveShareData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/{id}/leave';
};

export type LeaveShareErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type LeaveShareError = LeaveShareErrors[keyof LeaveShareErrors];

export type LeaveShareResponses = {
    /**
     * Give up access that was given to the account
     */
    204: void;
};

export type LeaveShareResponse = LeaveShareResponses[keyof LeaveShareResponses];

export type SetShareAssistantData = {
    body: ShareAssistantBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/{id}/assistant';
};

export type SetShareAssistantErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetShareAssistantError = SetShareAssistantErrors[keyof SetShareAssistantErrors];

export type SetShareAssistantResponses = {
    /**
     * Let the assistant of the recipient read what was shared, or not
     */
    204: void;
};

export type SetShareAssistantResponse = SetShareAssistantResponses[keyof SetShareAssistantResponses];

export type SetShareInBriefData = {
    body: ShareInBriefBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/{id}/in-brief';
};

export type SetShareInBriefErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetShareInBriefError = SetShareInBriefErrors[keyof SetShareInBriefErrors];

export type SetShareInBriefResponses = {
    /**
     * Count what was shared in the calendar and the free time of the recipient, or not
     */
    204: void;
};

export type SetShareInBriefResponse = SetShareInBriefResponses[keyof SetShareInBriefResponses];

export type SetShareLevelData = {
    body: ShareLevelBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/{id}/level';
};

export type SetShareLevelErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetShareLevelError = SetShareLevelErrors[keyof SetShareLevelErrors];

export type SetShareLevelResponses = {
    /**
     * Let the recipient only read what was shared, or also change what lies inside
     */
    204: void;
};

export type SetShareLevelResponse = SetShareLevelResponses[keyof SetShareLevelResponses];

export type SetShareNotifyOwnerData = {
    body: ShareNotifyOwnerBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/{id}/notify';
};

export type SetShareNotifyOwnerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetShareNotifyOwnerError = SetShareNotifyOwnerErrors[keyof SetShareNotifyOwnerErrors];

export type SetShareNotifyOwnerResponses = {
    /**
     * Hear of the changes an editor makes inside what was shared, or not
     */
    204: void;
};

export type SetShareNotifyOwnerResponse = SetShareNotifyOwnerResponses[keyof SetShareNotifyOwnerResponses];

export type RevokeShareData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/sharing/{id}';
};

export type RevokeShareErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RevokeShareError = RevokeShareErrors[keyof RevokeShareErrors];

export type RevokeShareResponses = {
    /**
     * Take access back or withdraw an offer
     */
    204: void;
};

export type RevokeShareResponse = RevokeShareResponses[keyof RevokeShareResponses];

export type ListModuleInstallRequestsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/modules/install-requests';
};

export type ListModuleInstallRequestsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListModuleInstallRequestsError = ListModuleInstallRequestsErrors[keyof ListModuleInstallRequestsErrors];

export type ListModuleInstallRequestsResponses = {
    /**
     * Installs and updates waiting for the administrator's yes, each with every right it asks for
     */
    200: ModuleInstallRequestList;
};

export type ListModuleInstallRequestsResponse = ListModuleInstallRequestsResponses[keyof ListModuleInstallRequestsResponses];

export type ApproveModuleInstallRequestData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/modules/install-requests/{id}/approve';
};

export type ApproveModuleInstallRequestErrors = {
    /**
     * MODULE_PACKAGE_INVALID, VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_BUILD_CHANGED, MODULE_GRANT_NOT_APPLICABLE, MODULE_HAS_DEPENDENTS, MODULE_INCOMPATIBLE, MODULE_INSTALL_REQUEST_GONE, MODULE_INSTALL_REQUEST_STALE, MODULE_PERMISSIONS_UNCONFIRMED, MODULE_SIGNATURE_UNCONFIRMED, MODULE_TRUST_FIXED
     */
    409: ProblemDetails;
    /**
     * MODULE_INSTALL_FAILED
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_TRUST_UNSENT
     */
    502: ProblemDetails;
};

export type ApproveModuleInstallRequestError = ApproveModuleInstallRequestErrors[keyof ApproveModuleInstallRequestErrors];

export type ApproveModuleInstallRequestResponses = {
    /**
     * Install a waiting package: the same yes as the one in Telegram, behind a fresh second factor
     */
    200: ModulePackage;
};

export type ApproveModuleInstallRequestResponse = ApproveModuleInstallRequestResponses[keyof ApproveModuleInstallRequestResponses];

export type DeclineModuleInstallRequestData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/modules/install-requests/{id}/decline';
};

export type DeclineModuleInstallRequestErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * MODULE_INSTALL_REQUEST_GONE, MODULE_INSTALL_REQUEST_STALE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeclineModuleInstallRequestError = DeclineModuleInstallRequestErrors[keyof DeclineModuleInstallRequestErrors];

export type DeclineModuleInstallRequestResponses = {
    /**
     * Refuse a waiting package; its file is dropped and nothing is installed
     */
    204: void;
};

export type DeclineModuleInstallRequestResponse = DeclineModuleInstallRequestResponses[keyof DeclineModuleInstallRequestResponses];

export type CreateLoginChallengeData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/challenges';
};

export type CreateLoginChallengeErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateLoginChallengeError = CreateLoginChallengeErrors[keyof CreateLoginChallengeErrors];

export type CreateLoginChallengeResponses = {
    /**
     * Ask to sign in; the request is confirmed by its code typed to the bot
     */
    201: LoginChallenge;
};

export type CreateLoginChallengeResponse = CreateLoginChallengeResponses[keyof CreateLoginChallengeResponses];

export type PollLoginChallengeData = {
    body: PollLoginChallengeBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/auth/challenges/{id}/poll';
};

export type PollLoginChallengeErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type PollLoginChallengeError = PollLoginChallengeErrors[keyof PollLoginChallengeErrors];

export type PollLoginChallengeResponses = {
    /**
     * Check whether the request was confirmed; the first poll after that sets the session cookie
     */
    200: LoginChallengeStatus;
};

export type PollLoginChallengeResponse = PollLoginChallengeResponses[keyof PollLoginChallengeResponses];

export type SignInFromMiniAppData = {
    body: MiniAppSignInBody;
    path?: never;
    query?: never;
    url: '/api/auth/telegram-app';
};

export type SignInFromMiniAppErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SignInFromMiniAppError = SignInFromMiniAppErrors[keyof SignInFromMiniAppErrors];

export type SignInFromMiniAppResponses = {
    /**
     * Sign in from the Telegram Mini App with signed initData
     */
    204: void;
};

export type SignInFromMiniAppResponse = SignInFromMiniAppResponses[keyof SignInFromMiniAppResponses];

export type GetCurrentSessionData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/session';
};

export type GetCurrentSessionErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetCurrentSessionError = GetCurrentSessionErrors[keyof GetCurrentSessionErrors];

export type GetCurrentSessionResponses = {
    /**
     * Who is signed in
     */
    200: CurrentSession;
};

export type GetCurrentSessionResponse = GetCurrentSessionResponses[keyof GetCurrentSessionResponses];

export type GetAccountData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/account';
};

export type GetAccountErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAccountError = GetAccountErrors[keyof GetAccountErrors];

export type GetAccountResponses = {
    /**
     * The signed-in account and the ways to sign in
     */
    200: Account;
};

export type GetAccountResponse = GetAccountResponses[keyof GetAccountResponses];

export type LogoutData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/logout';
};

export type LogoutErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type LogoutError = LogoutErrors[keyof LogoutErrors];

export type LogoutResponses = {
    /**
     * End the current session
     */
    204: void;
};

export type LogoutResponse = LogoutResponses[keyof LogoutResponses];

export type ListSessionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/sessions';
};

export type ListSessionsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListSessionsError = ListSessionsErrors[keyof ListSessionsErrors];

export type ListSessionsResponses = {
    /**
     * Active sessions of the owner
     */
    200: SessionList;
};

export type ListSessionsResponse = ListSessionsResponses[keyof ListSessionsResponses];

export type EndOtherSessionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/sessions/end-others';
};

export type EndOtherSessionsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type EndOtherSessionsError = EndOtherSessionsErrors[keyof EndOtherSessionsErrors];

export type EndOtherSessionsResponses = {
    /**
     * End every session except the current one
     */
    200: EndedSessions;
};

export type EndOtherSessionsResponse = EndOtherSessionsResponses[keyof EndOtherSessionsResponses];

export type EndSessionData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/auth/sessions/{id}';
};

export type EndSessionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type EndSessionError = EndSessionErrors[keyof EndSessionErrors];

export type EndSessionResponses = {
    /**
     * End one session
     */
    204: void;
};

export type EndSessionResponse = EndSessionResponses[keyof EndSessionResponses];

export type RevealEncryptionKeyData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/security/encryption-key';
};

export type RevealEncryptionKeyErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RevealEncryptionKeyError = RevealEncryptionKeyErrors[keyof RevealEncryptionKeyErrors];

export type RevealEncryptionKeyResponses = {
    /**
     * The key that seals provider keys and other secrets, to be saved outside the backups (needs a fresh code)
     */
    200: EncryptionKey;
};

export type RevealEncryptionKeyResponse = RevealEncryptionKeyResponses[keyof RevealEncryptionKeyResponses];

export type GetSecurityStatusData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/security/status';
};

export type GetSecurityStatusErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetSecurityStatusError = GetSecurityStatusErrors[keyof GetSecurityStatusErrors];

export type GetSecurityStatusResponses = {
    /**
     * Whether the second factor is on and whether dangerous actions are open now
     */
    200: SecurityStatus;
};

export type GetSecurityStatusResponse = GetSecurityStatusResponses[keyof GetSecurityStatusResponses];

export type StartTotpSetupData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/security/totp/setup';
};

export type StartTotpSetupErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type StartTotpSetupError = StartTotpSetupErrors[keyof StartTotpSetupErrors];

export type StartTotpSetupResponses = {
    /**
     * A new TOTP secret to scan; it counts only after a code confirms it
     */
    200: TotpSetup;
};

export type StartTotpSetupResponse = StartTotpSetupResponses[keyof StartTotpSetupResponses];

export type EnableTotpData = {
    body: TotpCode;
    path?: never;
    query?: never;
    url: '/api/security/totp/enable';
};

export type EnableTotpErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type EnableTotpError = EnableTotpErrors[keyof EnableTotpErrors];

export type EnableTotpResponses = {
    /**
     * Turn the second factor on with a code; returns the recovery codes once
     */
    200: TotpEnabled;
};

export type EnableTotpResponse = EnableTotpResponses[keyof EnableTotpResponses];

export type StepUpData = {
    body: StepUpRequest;
    path?: never;
    query?: never;
    url: '/api/security/step-up';
};

export type StepUpErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type StepUpError = StepUpErrors[keyof StepUpErrors];

export type StepUpResponses = {
    /**
     * Open dangerous actions for ten minutes with a code or a recovery code
     */
    200: StepUpResult;
};

export type StepUpResponse = StepUpResponses[keyof StepUpResponses];

export type DisableTotpData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/security/totp';
};

export type DisableTotpErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DisableTotpError = DisableTotpErrors[keyof DisableTotpErrors];

export type DisableTotpResponses = {
    /**
     * Turn the second factor off (needs a fresh code)
     */
    204: void;
};

export type DisableTotpResponse = DisableTotpResponses[keyof DisableTotpResponses];

export type RegenerateRecoveryCodesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/security/recovery-codes';
};

export type RegenerateRecoveryCodesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RegenerateRecoveryCodesError = RegenerateRecoveryCodesErrors[keyof RegenerateRecoveryCodesErrors];

export type RegenerateRecoveryCodesResponses = {
    /**
     * Replace the recovery codes with new ones, shown once
     */
    200: TotpEnabled;
};

export type RegenerateRecoveryCodesResponse = RegenerateRecoveryCodesResponses[keyof RegenerateRecoveryCodesResponses];

export type SearchConversationsData = {
    body?: never;
    path?: never;
    query?: {
        q?: string;
    };
    url: '/api/conversations/search';
};

export type SearchConversationsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SearchConversationsError = SearchConversationsErrors[keyof SearchConversationsErrors];

export type SearchConversationsResponses = {
    /**
     * Chats whose title or messages hold the words
     */
    200: ChatSearch;
};

export type SearchConversationsResponse = SearchConversationsResponses[keyof SearchConversationsResponses];

export type ExportConversationData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/export';
};

export type ExportConversationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ExportConversationError = ExportConversationErrors[keyof ExportConversationErrors];

export type ExportConversationResponses = {
    /**
     * A chat as a Markdown file
     */
    200: ChatExport;
};

export type ExportConversationResponse = ExportConversationResponses[keyof ExportConversationResponses];

export type GetConversationContextData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/context';
};

export type GetConversationContextErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetConversationContextError = GetConversationContextErrors[keyof GetConversationContextErrors];

export type GetConversationContextResponses = {
    /**
     * How full the context is and what the next message would cost
     */
    200: ChatContext;
};

export type GetConversationContextResponse = GetConversationContextResponses[keyof GetConversationContextResponses];

export type ListPendingToolCallsData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/pending';
};

export type ListPendingToolCallsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListPendingToolCallsError = ListPendingToolCallsErrors[keyof ListPendingToolCallsErrors];

export type ListPendingToolCallsResponses = {
    /**
     * Cards still waiting for the owner in a conversation
     */
    200: PendingToolCalls;
};

export type ListPendingToolCallsResponse = ListPendingToolCallsResponses[keyof ListPendingToolCallsResponses];

export type DismissConversationPlanData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/plan';
};

export type DismissConversationPlanErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DismissConversationPlanError = DismissConversationPlanErrors[keyof DismissConversationPlanErrors];

export type DismissConversationPlanResponses = {
    /**
     * Put away the plan of a conversation
     */
    204: void;
};

export type DismissConversationPlanResponse = DismissConversationPlanResponses[keyof DismissConversationPlanResponses];

export type GetConversationPlanData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/plan';
};

export type GetConversationPlanErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetConversationPlanError = GetConversationPlanErrors[keyof GetConversationPlanErrors];

export type GetConversationPlanResponses = {
    /**
     * The plan of the task in progress, if any
     */
    200: ConversationPlan;
};

export type GetConversationPlanResponse = GetConversationPlanResponses[keyof GetConversationPlanResponses];

export type ListConversationsData = {
    body?: never;
    path?: never;
    query?: {
        archived?: 'true' | 'false';
    };
    url: '/api/conversations';
};

export type ListConversationsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListConversationsError = ListConversationsErrors[keyof ListConversationsErrors];

export type ListConversationsResponses = {
    /**
     * Chats of the owner, newest activity first
     */
    200: ConversationList;
};

export type ListConversationsResponse = ListConversationsResponses[keyof ListConversationsResponses];

export type CreateConversationData = {
    body: CreateConversationBody;
    path?: never;
    query?: never;
    url: '/api/conversations';
};

export type CreateConversationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateConversationError = CreateConversationErrors[keyof CreateConversationErrors];

export type CreateConversationResponses = {
    /**
     * Start a new chat
     */
    201: Conversation;
};

export type CreateConversationResponse = CreateConversationResponses[keyof CreateConversationResponses];

export type UpdateConversationData = {
    body: UpdateConversationBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}';
};

export type UpdateConversationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateConversationError = UpdateConversationErrors[keyof UpdateConversationErrors];

export type UpdateConversationResponses = {
    /**
     * Rename, pin, change the mode of, move between projects, archive or restore a chat
     */
    200: Conversation;
};

export type UpdateConversationResponse = UpdateConversationResponses[keyof UpdateConversationResponses];

export type SetConversationConfirmationData = {
    body: ConfirmationBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/confirmation';
};

export type SetConversationConfirmationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetConversationConfirmationError = SetConversationConfirmationErrors[keyof SetConversationConfirmationErrors];

export type SetConversationConfirmationResponses = {
    /**
     * Choose how much the agent asks before it writes in a conversation
     */
    200: Conversation;
};

export type SetConversationConfirmationResponse = SetConversationConfirmationResponses[keyof SetConversationConfirmationResponses];

export type GetConfirmationSettingsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/confirmation-settings';
};

export type GetConfirmationSettingsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetConfirmationSettingsError = GetConfirmationSettingsErrors[keyof GetConfirmationSettingsErrors];

export type GetConfirmationSettingsResponses = {
    /**
     * When the agent asks: before any write, before every plan
     */
    200: ConfirmationSettings;
};

export type GetConfirmationSettingsResponse = GetConfirmationSettingsResponses[keyof GetConfirmationSettingsResponses];

export type SetConfirmationSettingsData = {
    body: ConfirmationSettingsBody;
    path?: never;
    query?: never;
    url: '/api/confirmation-settings';
};

export type SetConfirmationSettingsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetConfirmationSettingsError = SetConfirmationSettingsErrors[keyof SetConfirmationSettingsErrors];

export type SetConfirmationSettingsResponses = {
    /**
     * Change when the agent asks: before any write, before every plan
     */
    200: ConfirmationSettings;
};

export type SetConfirmationSettingsResponse = SetConfirmationSettingsResponses[keyof SetConfirmationSettingsResponses];

export type GetMainConversationData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/conversations/main';
};

export type GetMainConversationErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetMainConversationError = GetMainConversationErrors[keyof GetMainConversationErrors];

export type GetMainConversationResponses = {
    /**
     * The main conversation of the owner
     */
    200: MainConversation;
};

export type GetMainConversationResponse = GetMainConversationResponses[keyof GetMainConversationResponses];

export type GetConversationPartSettingsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/conversations/main/settings';
};

export type GetConversationPartSettingsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetConversationPartSettingsError = GetConversationPartSettingsErrors[keyof GetConversationPartSettingsErrors];

export type GetConversationPartSettingsResponses = {
    /**
     * When the main conversation starts a new part by itself
     */
    200: ConversationPartSettings;
};

export type GetConversationPartSettingsResponse = GetConversationPartSettingsResponses[keyof GetConversationPartSettingsResponses];

export type SetConversationPartSettingsData = {
    body: ConversationPartSettingsInput;
    path?: never;
    query?: never;
    url: '/api/conversations/main/settings';
};

export type SetConversationPartSettingsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetConversationPartSettingsError = SetConversationPartSettingsErrors[keyof SetConversationPartSettingsErrors];

export type SetConversationPartSettingsResponses = {
    /**
     * Change or switch off the silence that starts a new part
     */
    200: ConversationPartSettings;
};

export type SetConversationPartSettingsResponse = SetConversationPartSettingsResponses[keyof SetConversationPartSettingsResponses];

export type StartConversationPartData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/parts';
};

export type StartConversationPartErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * CONVERSATION_BUSY
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type StartConversationPartError = StartConversationPartErrors[keyof StartConversationPartErrors];

export type StartConversationPartResponses = {
    /**
     * Start a new part of the main conversation: the next answer gets no earlier history
     */
    201: StartedPart;
};

export type StartConversationPartResponse = StartConversationPartResponses[keyof StartConversationPartResponses];

export type ContinueConversationPartData = {
    body: ContinuePartBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/parts/continue';
};

export type ContinueConversationPartErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * CONVERSATION_BUSY
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ContinueConversationPartError = ContinueConversationPartErrors[keyof ContinueConversationPartErrors];

export type ContinueConversationPartResponses = {
    /**
     * Go on with the part of the main conversation a message belongs to
     */
    201: ContinuedPart;
};

export type ContinueConversationPartResponse = ContinueConversationPartResponses[keyof ContinueConversationPartResponses];

export type RejoinConversationPartData = {
    body?: never;
    path: {
        partId: string;
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/parts/{partId}/rejoin';
};

export type RejoinConversationPartErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * CONVERSATION_PART_MOVED
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RejoinConversationPartError = RejoinConversationPartErrors[keyof RejoinConversationPartErrors];

export type RejoinConversationPartResponses = {
    /**
     * Join the current part with the one before it
     */
    204: void;
};

export type RejoinConversationPartResponse = RejoinConversationPartResponses[keyof RejoinConversationPartResponses];

export type ListMessagesData = {
    body?: never;
    path: {
        id: string;
    };
    query?: {
        around?: string;
        limit?: number;
    };
    url: '/api/conversations/{id}/messages';
};

export type ListMessagesErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListMessagesError = ListMessagesErrors[keyof ListMessagesErrors];

export type ListMessagesResponses = {
    /**
     * The newest messages of a conversation or those around one of them, oldest first
     */
    200: MessageList;
};

export type ListMessagesResponse = ListMessagesResponses[keyof ListMessagesResponses];

export type SendMessageData = {
    body: SendMessageBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/messages';
};

export type SendMessageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * AI_BUDGET_CONFIRM_REQUIRED
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SendMessageError = SendMessageErrors[keyof SendMessageErrors];

export type SendMessageResponses = {
    /**
     * Send a message; the answer is a run that streams over SSE
     */
    202: SentMessage;
};

export type SendMessageResponse = SendMessageResponses[keyof SendMessageResponses];

export type MarkConversationReadData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/read';
};

export type MarkConversationReadErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type MarkConversationReadError = MarkConversationReadErrors[keyof MarkConversationReadErrors];

export type MarkConversationReadResponses = {
    /**
     * The owner has seen the conversation: it is no longer unread
     */
    204: void;
};

export type MarkConversationReadResponse = MarkConversationReadResponses[keyof MarkConversationReadResponses];

export type RegenerateAnswerData = {
    body: RegenerateBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/conversations/{id}/regenerate';
};

export type RegenerateAnswerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * AI_BUDGET_CONFIRM_REQUIRED, REGENERATE_NOT_ALLOWED
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RegenerateAnswerError = RegenerateAnswerErrors[keyof RegenerateAnswerErrors];

export type RegenerateAnswerResponses = {
    /**
     * Answer the last message again (the old answer stays as variant 1), or try a failed run once more
     */
    202: SentMessage;
};

export type RegenerateAnswerResponse = RegenerateAnswerResponses[keyof RegenerateAnswerResponses];

export type GetRunData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/runs/{id}';
};

export type GetRunErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetRunError = GetRunErrors[keyof GetRunErrors];

export type GetRunResponses = {
    /**
     * State of a run and its tool calls
     */
    200: AgentRun;
};

export type GetRunResponse = GetRunResponses[keyof GetRunResponses];

export type StopRunData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/runs/{id}/stop';
};

export type StopRunErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type StopRunError = StopRunErrors[keyof StopRunErrors];

export type StopRunResponses = {
    /**
     * Stop a run; what already arrived is kept
     */
    204: void;
};

export type StopRunResponse = StopRunResponses[keyof StopRunResponses];

export type DecideToolCallData = {
    body: ToolCallDecisionBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/tool-calls/{id}/decision';
};

export type DecideToolCallErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DecideToolCallError = DecideToolCallErrors[keyof DecideToolCallErrors];

export type DecideToolCallResponses = {
    /**
     * Confirm or decline a write, approve or decline a plan, or skip a question
     */
    200: ToolCallDecision;
};

export type DecideToolCallResponse = DecideToolCallResponses[keyof DecideToolCallResponses];

export type AnswerQuestionData = {
    body: AnswerQuestionBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/tool-calls/{id}/answer';
};

export type AnswerQuestionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AnswerQuestionError = AnswerQuestionErrors[keyof AnswerQuestionErrors];

export type AnswerQuestionResponses = {
    /**
     * Answer a question of the agent with one of its options, or free text when it allowed that
     */
    200: ToolCallDecision;
};

export type AnswerQuestionResponse = AnswerQuestionResponses[keyof AnswerQuestionResponses];

export type RunViewActionData = {
    body: ViewActionBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/tool-calls/{id}/view-action';
};

export type RunViewActionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * VIEW_ACTION_STALE, VIEW_UNAVAILABLE
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RunViewActionError = RunViewActionErrors[keyof RunViewActionErrors];

export type RunViewActionResponses = {
    /**
     * Press a button of the view a call showed, under the write policy of the agent
     */
    200: ViewActionResult;
};

export type RunViewActionResponse = RunViewActionResponses[keyof RunViewActionResponses];

export type UndoToolCallData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/tool-calls/{id}/undo';
};

export type UndoToolCallErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UndoToolCallError = UndoToolCallErrors[keyof UndoToolCallErrors];

export type UndoToolCallResponses = {
    /**
     * Undo a reversible write inside its ten-minute window
     */
    200: ToolCall;
};

export type UndoToolCallResponse = UndoToolCallResponses[keyof UndoToolCallResponses];

export type ListProjectsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/projects';
};

export type ListProjectsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListProjectsError = ListProjectsErrors[keyof ListProjectsErrors];

export type ListProjectsResponses = {
    /**
     * Projects of chats, pinned first
     */
    200: ProjectList;
};

export type ListProjectsResponse = ListProjectsResponses[keyof ListProjectsResponses];

export type CreateProjectData = {
    body: CreateProjectBody;
    path?: never;
    query?: never;
    url: '/api/projects';
};

export type CreateProjectErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateProjectError = CreateProjectErrors[keyof CreateProjectErrors];

export type CreateProjectResponses = {
    /**
     * Start a project
     */
    201: Project;
};

export type CreateProjectResponse = CreateProjectResponses[keyof CreateProjectResponses];

export type DeleteProjectData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/projects/{id}';
};

export type DeleteProjectErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteProjectError = DeleteProjectErrors[keyof DeleteProjectErrors];

export type DeleteProjectResponses = {
    /**
     * Delete a project; its chats, artifacts and memory file stay
     */
    204: void;
};

export type DeleteProjectResponse = DeleteProjectResponses[keyof DeleteProjectResponses];

export type GetProjectData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/projects/{id}';
};

export type GetProjectErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetProjectError = GetProjectErrors[keyof GetProjectErrors];

export type GetProjectResponses = {
    /**
     * A project with its files, chats and memory file
     */
    200: ProjectDetail;
};

export type GetProjectResponse = GetProjectResponses[keyof GetProjectResponses];

export type UpdateProjectData = {
    body: UpdateProjectBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/projects/{id}';
};

export type UpdateProjectErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateProjectError = UpdateProjectErrors[keyof UpdateProjectErrors];

export type UpdateProjectResponses = {
    /**
     * Rename or pin a project, change its instruction, tag, mode or model
     */
    200: Project;
};

export type UpdateProjectResponse = UpdateProjectResponses[keyof UpdateProjectResponses];

export type RestoreProjectData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/projects/{id}/restore';
};

export type RestoreProjectErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RestoreProjectError = RestoreProjectErrors[keyof RestoreProjectErrors];

export type RestoreProjectResponses = {
    /**
     * Bring a deleted project back with its chats
     */
    200: Project;
};

export type RestoreProjectResponse = RestoreProjectResponses[keyof RestoreProjectResponses];

export type UnlinkProjectTopicData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/projects/{id}/topic';
};

export type UnlinkProjectTopicErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UnlinkProjectTopicError = UnlinkProjectTopicErrors[keyof UnlinkProjectTopicErrors];

export type UnlinkProjectTopicResponses = {
    /**
     * Unlink the Telegram topic from the project; the topic itself stays
     */
    204: void;
};

export type UnlinkProjectTopicResponse = UnlinkProjectTopicResponses[keyof UnlinkProjectTopicResponses];

export type OpenProjectTopicData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/projects/{id}/topic';
};

export type OpenProjectTopicErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type OpenProjectTopicError = OpenProjectTopicErrors[keyof OpenProjectTopicErrors];

export type OpenProjectTopicResponses = {
    /**
     * Create a topic for the project in the private chat with the Telegram bot
     */
    200: Project;
};

export type OpenProjectTopicResponse = OpenProjectTopicResponses[keyof OpenProjectTopicResponses];

export type AddProjectFilesData = {
    body: ProjectFilesBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/projects/{id}/files';
};

export type AddProjectFilesErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AddProjectFilesError = AddProjectFilesErrors[keyof AddProjectFilesErrors];

export type AddProjectFilesResponses = {
    /**
     * Attach artifacts to the knowledge base of a project
     */
    200: Project;
};

export type AddProjectFilesResponse = AddProjectFilesResponses[keyof AddProjectFilesResponses];

export type RemoveProjectFileData = {
    body?: never;
    path: {
        artifactId: string;
        id: string;
    };
    query?: never;
    url: '/api/projects/{id}/files/{artifactId}';
};

export type RemoveProjectFileErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RemoveProjectFileError = RemoveProjectFileErrors[keyof RemoveProjectFileErrors];

export type RemoveProjectFileResponses = {
    /**
     * Detach an artifact from a project; it stays in the library
     */
    204: void;
};

export type RemoveProjectFileResponse = RemoveProjectFileResponses[keyof RemoveProjectFileResponses];

export type GetAiStatusData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/ai/status';
};

export type GetAiStatusErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAiStatusError = GetAiStatusErrors[keyof GetAiStatusErrors];

export type GetAiStatusResponses = {
    /**
     * Whether a message would get an answer, and why not
     */
    200: AiStatus;
};

export type GetAiStatusResponse = GetAiStatusResponses[keyof GetAiStatusResponses];

export type SetAiEnabledData = {
    body: AiSwitchBody;
    path?: never;
    query?: never;
    url: '/api/ai/status';
};

export type SetAiEnabledErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetAiEnabledError = SetAiEnabledErrors[keyof SetAiEnabledErrors];

export type SetAiEnabledResponses = {
    /**
     * The main switch of AI; the hub keeps working without a model
     */
    200: AiStatus;
};

export type SetAiEnabledResponse = SetAiEnabledResponses[keyof SetAiEnabledResponses];

export type DeleteAiProviderData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/ai/providers/{id}';
};

export type DeleteAiProviderErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteAiProviderError = DeleteAiProviderErrors[keyof DeleteAiProviderErrors];

export type DeleteAiProviderResponses = {
    /**
     * Disconnect a provider and the roles it served
     */
    204: void;
};

export type DeleteAiProviderResponse = DeleteAiProviderResponses[keyof DeleteAiProviderResponses];

export type SetAiProviderLimitsData = {
    body: AiProviderLimitsBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/ai/providers/{id}';
};

export type SetAiProviderLimitsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetAiProviderLimitsError = SetAiProviderLimitsErrors[keyof SetAiProviderLimitsErrors];

export type SetAiProviderLimitsResponses = {
    /**
     * How much a connection may ask at once
     */
    200: AiProvider;
};

export type SetAiProviderLimitsResponse = SetAiProviderLimitsResponses[keyof SetAiProviderLimitsResponses];

export type UpdateAiProviderData = {
    body: UpdateAiProviderBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/ai/providers/{id}';
};

export type UpdateAiProviderErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateAiProviderError = UpdateAiProviderErrors[keyof UpdateAiProviderErrors];

export type UpdateAiProviderResponses = {
    /**
     * Change a connection; a new key or address the provider refuses is not saved
     */
    200: AiProvider;
};

export type UpdateAiProviderResponse = UpdateAiProviderResponses[keyof UpdateAiProviderResponses];

export type ListAiProviderKindsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/ai/provider-kinds';
};

export type ListAiProviderKindsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAiProviderKindsError = ListAiProviderKindsErrors[keyof ListAiProviderKindsErrors];

export type ListAiProviderKindsResponses = {
    /**
     * Provider kinds this hub can connect: the core ones and those modules add
     */
    200: AiProviderKindList;
};

export type ListAiProviderKindsResponse = ListAiProviderKindsResponses[keyof ListAiProviderKindsResponses];

export type ListAiBalancesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/ai/balances';
};

export type ListAiBalancesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAiBalancesError = ListAiBalancesErrors[keyof ListAiBalancesErrors];

export type ListAiBalancesResponses = {
    /**
     * What is left at the providers that report a balance
     */
    200: AiBalanceList;
};

export type ListAiBalancesResponse = ListAiBalancesResponses[keyof ListAiBalancesResponses];

export type ListAiProvidersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/ai/providers';
};

export type ListAiProvidersErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAiProvidersError = ListAiProvidersErrors[keyof ListAiProvidersErrors];

export type ListAiProvidersResponses = {
    /**
     * Connected AI providers; keys never leave the server
     */
    200: AiProviderList;
};

export type ListAiProvidersResponse = ListAiProvidersResponses[keyof ListAiProvidersResponses];

export type CreateAiProviderData = {
    body: CreateAiProviderBody;
    path?: never;
    query?: never;
    url: '/api/ai/providers';
};

export type CreateAiProviderErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateAiProviderError = CreateAiProviderErrors[keyof CreateAiProviderErrors];

export type CreateAiProviderResponses = {
    /**
     * Connect an AI provider
     */
    201: AiProvider;
};

export type CreateAiProviderResponse = CreateAiProviderResponses[keyof CreateAiProviderResponses];

export type ListAiModelsData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/ai/providers/{id}/models';
};

export type ListAiModelsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAiModelsError = ListAiModelsErrors[keyof ListAiModelsErrors];

export type ListAiModelsResponses = {
    /**
     * Models of a provider with the capabilities it reports
     */
    200: AiModelList;
};

export type ListAiModelsResponse = ListAiModelsResponses[keyof ListAiModelsResponses];

export type RefreshAiModelsData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/ai/providers/{id}/models/refresh';
};

export type RefreshAiModelsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RefreshAiModelsError = RefreshAiModelsErrors[keyof RefreshAiModelsErrors];

export type RefreshAiModelsResponses = {
    /**
     * Ask the provider for its models again; a failure keeps the stored list
     */
    201: AiModelList;
};

export type RefreshAiModelsResponse = RefreshAiModelsResponses[keyof RefreshAiModelsResponses];

export type GetAiSharedData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/ai/shared';
};

export type GetAiSharedErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAiSharedError = GetAiSharedErrors[keyof GetAiSharedErrors];

export type GetAiSharedResponses = {
    /**
     * The models of the administrator offered to this account, its monthly cap and spending
     */
    200: AiShared;
};

export type GetAiSharedResponse = GetAiSharedResponses[keyof GetAiSharedResponses];

export type ListAiRolesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/ai/roles';
};

export type ListAiRolesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAiRolesError = ListAiRolesErrors[keyof ListAiRolesErrors];

export type ListAiRolesResponses = {
    /**
     * Which model answers for each role
     */
    200: AiRoleList;
};

export type ListAiRolesResponse = ListAiRolesResponses[keyof ListAiRolesResponses];

export type SetAiRoleData = {
    body: SetAiRoleBody;
    path: {
        role: 'chat' | 'fast' | 'search' | 'vision' | 'voice' | 'image' | 'tts';
    };
    query?: never;
    url: '/api/ai/roles/{role}';
};

export type SetAiRoleErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetAiRoleError = SetAiRoleErrors[keyof SetAiRoleErrors];

export type SetAiRoleResponses = {
    /**
     * Choose the model of a role; capability switches by hand win over detection
     */
    200: AiRole;
};

export type SetAiRoleResponse = SetAiRoleResponses[keyof SetAiRoleResponses];

export type GetVoiceRepliesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/voice/replies';
};

export type GetVoiceRepliesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetVoiceRepliesError = GetVoiceRepliesErrors[keyof GetVoiceRepliesErrors];

export type GetVoiceRepliesResponses = {
    /**
     * When the bot answers aloud, in which voice and how fast
     */
    200: VoiceReplies;
};

export type GetVoiceRepliesResponse = GetVoiceRepliesResponses[keyof GetVoiceRepliesResponses];

export type SetVoiceRepliesData = {
    body: VoiceRepliesInput;
    path?: never;
    query?: never;
    url: '/api/voice/replies';
};

export type SetVoiceRepliesErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetVoiceRepliesError = SetVoiceRepliesErrors[keyof SetVoiceRepliesErrors];

export type SetVoiceRepliesResponses = {
    /**
     * Change the voice answers; they need a model on the `tts` role
     */
    200: VoiceReplies;
};

export type SetVoiceRepliesResponse = SetVoiceRepliesResponses[keyof SetVoiceRepliesResponses];

export type UploadAttachmentData = {
    body: UploadAttachmentBody;
    path?: never;
    query?: never;
    url: '/api/attachments';
};

export type UploadAttachmentErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * ATTACHMENT_TOO_LARGE
     */
    413: ProblemDetails;
    /**
     * ATTACHMENT_TYPE_NOT_ALLOWED
     */
    415: ProblemDetails;
    /**
     * ATTACHMENT_UNREADABLE
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_REJECTED
     */
    502: ProblemDetails;
    /**
     * ARTIFACT_STORAGE_UNAVAILABLE
     */
    503: ProblemDetails;
    /**
     * ARTIFACT_QUOTA_EXCEEDED
     */
    507: ProblemDetails;
};

export type UploadAttachmentError = UploadAttachmentErrors[keyof UploadAttachmentErrors];

export type UploadAttachmentResponses = {
    /**
     * Upload a file for a message; send its id with the message
     */
    201: Attachment;
};

export type UploadAttachmentResponse = UploadAttachmentResponses[keyof UploadAttachmentResponses];

export type TranscribeVoiceData = {
    body: TranscribeBody;
    path?: never;
    query?: never;
    url: '/api/voice/transcribe';
};

export type TranscribeVoiceErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * AI_NOT_CONFIGURED
     */
    409: ProblemDetails;
    /**
     * ATTACHMENT_TOO_LARGE, VOICE_TOO_LONG
     */
    413: ProblemDetails;
    /**
     * VOICE_FORMAT_UNSUPPORTED
     */
    415: ProblemDetails;
    /**
     * ATTACHMENT_UNREADABLE
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type TranscribeVoiceError = TranscribeVoiceErrors[keyof TranscribeVoiceErrors];

export type TranscribeVoiceResponses = {
    /**
     * Turn a recording into text; the recording is not kept
     */
    201: Transcript;
};

export type TranscribeVoiceResponse = TranscribeVoiceResponses[keyof TranscribeVoiceResponses];

export type ListWebSourcesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/web/sources';
};

export type ListWebSourcesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListWebSourcesError = ListWebSourcesErrors[keyof ListWebSourcesErrors];

export type ListWebSourcesResponses = {
    /**
     * The built-in sources of web search and the owner's own feeds
     */
    200: WebSourceList;
};

export type ListWebSourcesResponse = ListWebSourcesResponses[keyof ListWebSourcesResponses];

export type CreateWebSourceData = {
    body: CreateWebSourceBody;
    path?: never;
    query?: never;
    url: '/api/web/sources';
};

export type CreateWebSourceErrors = {
    /**
     * VALIDATION_FAILED, WEB_SOURCE_URL_REJECTED
     */
    400: ProblemDetails;
    /**
     * WEB_SOURCE_NAME_TAKEN
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CreateWebSourceError = CreateWebSourceErrors[keyof CreateWebSourceErrors];

export type CreateWebSourceResponses = {
    /**
     * Add an RSS or Atom feed the agent can read by name
     */
    201: WebSource;
};

export type CreateWebSourceResponse = CreateWebSourceResponses[keyof CreateWebSourceResponses];

export type DeleteWebSourceData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/web/sources/{id}';
};

export type DeleteWebSourceErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DeleteWebSourceError = DeleteWebSourceErrors[keyof DeleteWebSourceErrors];

export type DeleteWebSourceResponses = {
    /**
     * Remove an own feed
     */
    204: void;
};

export type DeleteWebSourceResponse = DeleteWebSourceResponses[keyof DeleteWebSourceResponses];

export type UpdateWebSourceData = {
    body: UpdateWebSourceBody;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/web/sources/{id}';
};

export type UpdateWebSourceErrors = {
    /**
     * VALIDATION_FAILED, WEB_SOURCE_URL_REJECTED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type UpdateWebSourceError = UpdateWebSourceErrors[keyof UpdateWebSourceErrors];

export type UpdateWebSourceResponses = {
    /**
     * Rename, re-address, switch off or on an own feed
     */
    200: WebSource;
};

export type UpdateWebSourceResponse = UpdateWebSourceResponses[keyof UpdateWebSourceResponses];

export type GetAboutData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/about';
};

export type GetAboutErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAboutError = GetAboutErrors[keyof GetAboutErrors];

export type GetAboutResponses = {
    /**
     * The version of the hub, the published ones and whether one of them is newer
     */
    200: AboutHub;
};

export type GetAboutResponse = GetAboutResponses[keyof GetAboutResponses];

export type CheckHubUpdateData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/about/check';
};

export type CheckHubUpdateErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CheckHubUpdateError = CheckHubUpdateErrors[keyof CheckHubUpdateErrors];

export type CheckHubUpdateResponses = {
    /**
     * Ask for a newer version of the hub now
     */
    200: AboutHub;
};

export type CheckHubUpdateResponse = CheckHubUpdateResponses[keyof CheckHubUpdateResponses];

export type GetModuleCatalogData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/modules/catalog';
};

export type GetModuleCatalogErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetModuleCatalogError = GetModuleCatalogErrors[keyof GetModuleCatalogErrors];

export type GetModuleCatalogResponses = {
    /**
     * Packages of the catalog against what is installed; read again when older than six hours
     */
    200: ModuleCatalog;
};

export type GetModuleCatalogResponse = GetModuleCatalogResponses[keyof GetModuleCatalogResponses];

export type CheckModuleCatalogData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/modules/catalog/check';
};

export type CheckModuleCatalogErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CheckModuleCatalogError = CheckModuleCatalogErrors[keyof CheckModuleCatalogErrors];

export type CheckModuleCatalogResponses = {
    /**
     * Read the catalog again now
     */
    200: ModuleCatalog;
};

export type CheckModuleCatalogResponse = CheckModuleCatalogResponses[keyof CheckModuleCatalogResponses];

export type DownloadCatalogPackageData = {
    body?: never;
    path: {
        slug: string;
    };
    query?: never;
    url: '/api/modules/catalog/{slug}/package';
};

export type DownloadCatalogPackageErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
    /**
     * MODULE_CATALOG_UNAVAILABLE
     */
    502: ProblemDetails;
};

export type DownloadCatalogPackageError = DownloadCatalogPackageErrors[keyof DownloadCatalogPackageErrors];

export type DownloadCatalogPackageResponses = {
    /**
     * The package file of a module of the catalog, checked against its sum in the index
     */
    200: CatalogPackage;
};

export type DownloadCatalogPackageResponse = DownloadCatalogPackageResponses[keyof DownloadCatalogPackageResponses];

export type GetUpdatesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/updates';
};

export type GetUpdatesErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetUpdatesError = GetUpdatesErrors[keyof GetUpdatesErrors];

export type GetUpdatesResponses = {
    /**
     * Whether the hub or its packages have newer versions
     */
    200: AvailableUpdates;
};

export type GetUpdatesResponse = GetUpdatesResponses[keyof GetUpdatesResponses];

export type GetSearchAskStatusData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/search/ask';
};

export type GetSearchAskStatusErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetSearchAskStatusError = GetSearchAskStatusErrors[keyof GetSearchAskStatusErrors];

export type GetSearchAskStatusResponses = {
    /**
     * Whether a question to the search would be answered, and why not
     */
    200: SearchAskStatus;
};

export type GetSearchAskStatusResponse = GetSearchAskStatusResponses[keyof GetSearchAskStatusResponses];

export type AskSearchData = {
    body: SearchAskBody;
    path?: never;
    query?: never;
    url: '/api/search/ask';
};

export type AskSearchErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * AI_BUDGET_CONFIRM_REQUIRED
     */
    409: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AskSearchError = AskSearchErrors[keyof AskSearchErrors];

export type AskSearchResponses = {
    /**
     * Ask the search a question; a model that can only read answers it in the worker
     */
    202: SearchAskAccepted;
};

export type AskSearchResponse = AskSearchResponses[keyof AskSearchResponses];

export type CancelSearchQuestionData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/search/ask/{id}';
};

export type CancelSearchQuestionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CancelSearchQuestionError = CancelSearchQuestionErrors[keyof CancelSearchQuestionErrors];

export type CancelSearchQuestionResponses = {
    /**
     * Take back a question that is not answered yet
     */
    204: void;
};

export type CancelSearchQuestionResponse = CancelSearchQuestionResponses[keyof CancelSearchQuestionResponses];

export type GetSearchAnswerData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/search/ask/{id}';
};

export type GetSearchAnswerErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetSearchAnswerError = GetSearchAnswerErrors[keyof GetSearchAnswerErrors];

export type GetSearchAnswerResponses = {
    /**
     * The answer to a question, kept for a quarter of an hour
     */
    200: SearchAnswer;
};

export type GetSearchAnswerResponse = GetSearchAnswerResponses[keyof GetSearchAnswerResponses];

export type ListSearchSectionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/search/sections';
};

export type ListSearchSectionsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListSearchSectionsError = ListSearchSectionsErrors[keyof ListSearchSectionsErrors];

export type ListSearchSectionsResponses = {
    /**
     * The sections a question looks through and which are kept from the model
     */
    200: SearchSections;
};

export type ListSearchSectionsResponse = ListSearchSectionsResponses[keyof ListSearchSectionsResponses];

export type SetSearchSectionsData = {
    body: SetSearchSectionsBody;
    path?: never;
    query?: never;
    url: '/api/search/sections';
};

export type SetSearchSectionsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetSearchSectionsError = SetSearchSectionsErrors[keyof SetSearchSectionsErrors];

export type SetSearchSectionsResponses = {
    /**
     * Keep sections of the hub from the model of a question
     */
    200: SearchSections;
};

export type SetSearchSectionsResponse = SetSearchSectionsResponses[keyof SetSearchSectionsResponses];

export type ListAsksData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/asks';
};

export type ListAsksErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListAsksError = ListAsksErrors[keyof ListAsksErrors];

export type ListAsksResponses = {
    /**
     * The questions of the agent that still wait for the owner
     */
    200: AskList;
};

export type ListAsksResponse = ListAsksResponses[keyof ListAsksResponses];

export type GetAskSettingsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/asks/settings';
};

export type GetAskSettingsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAskSettingsError = GetAskSettingsErrors[keyof GetAskSettingsErrors];

export type GetAskSettingsResponses = {
    /**
     * What the agent may ask by itself and how often
     */
    200: AskSettings;
};

export type GetAskSettingsResponse = GetAskSettingsResponses[keyof GetAskSettingsResponses];

export type SetAskSettingsData = {
    body: AskSettingsBody;
    path?: never;
    query?: never;
    url: '/api/asks/settings';
};

export type SetAskSettingsErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetAskSettingsError = SetAskSettingsErrors[keyof SetAskSettingsErrors];

export type SetAskSettingsResponses = {
    /**
     * Change the switches, the daily cap and the evening talk
     */
    200: AskSettings;
};

export type SetAskSettingsResponse = SetAskSettingsResponses[keyof SetAskSettingsResponses];

export type GetAskData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/asks/{id}';
};

export type GetAskErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetAskError = GetAskErrors[keyof GetAskErrors];

export type GetAskResponses = {
    /**
     * One question, such as while its answer is being sorted
     */
    200: Ask;
};

export type GetAskResponse = GetAskResponses[keyof GetAskResponses];

export type DecideAskData = {
    body: AskDecision;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/asks/{id}/decision';
};

export type DecideAskErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * ASK_INTAKE_UNAVAILABLE, ASK_NOT_WAITING, MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * ASK_ANSWER_INVALID
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DecideAskError = DecideAskErrors[keyof DecideAskErrors];

export type DecideAskResponses = {
    /**
     * Yes, no or never offer this again
     */
    200: AskResult;
};

export type DecideAskResponse = DecideAskResponses[keyof DecideAskResponses];

export type AnswerAskValueData = {
    body: AskValue;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/asks/{id}/value';
};

export type AnswerAskValueErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * ASK_INTAKE_UNAVAILABLE, ASK_NOT_WAITING, MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * ASK_ANSWER_INVALID
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AnswerAskValueError = AnswerAskValueErrors[keyof AnswerAskValueErrors];

export type AnswerAskValueResponses = {
    /**
     * Answer a question about a missing field; the record gets it
     */
    200: AskResult;
};

export type AnswerAskValueResponse = AnswerAskValueResponses[keyof AnswerAskValueResponses];

export type RecordAskFormData = {
    body: AskRecord;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/asks/{id}/record';
};

export type RecordAskFormErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * ASK_INTAKE_UNAVAILABLE, ASK_NOT_WAITING, MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * ASK_ANSWER_INVALID
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RecordAskFormError = RecordAskFormErrors[keyof RecordAskFormErrors];

export type RecordAskFormResponses = {
    /**
     * Record what a form of the question holds; no model is involved
     */
    200: AskResult;
};

export type RecordAskFormResponse = RecordAskFormResponses[keyof RecordAskFormResponses];

export type AnswerAskData = {
    body: AskAnswer;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/asks/{id}/answer';
};

export type AnswerAskErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * AI_BUDGET_SPENT
     */
    402: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * AI_DISABLED, AI_NOT_CONFIGURED, ASK_INTAKE_UNAVAILABLE, ASK_NOT_WAITING, MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * ASK_ANSWER_INVALID
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AnswerAskError = AnswerAskErrors[keyof AnswerAskErrors];

export type AnswerAskResponses = {
    /**
     * Answer in words; a model sorts the answer into a card in the background
     */
    202: Ask;
};

export type AnswerAskResponse = AnswerAskResponses[keyof AnswerAskResponses];

export type ConfirmAskCardData = {
    body: AskConfirm;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/asks/{id}/confirm';
};

export type ConfirmAskCardErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * ASK_INTAKE_UNAVAILABLE, ASK_NOT_WAITING, MODULE_ACTION_FAILED, MODULE_INACTIVE
     */
    409: ProblemDetails;
    /**
     * ASK_ANSWER_INVALID
     */
    422: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ConfirmAskCardError = ConfirmAskCardErrors[keyof ConfirmAskCardErrors];

export type ConfirmAskCardResponses = {
    /**
     * Write the items of the card as edited; the ones left out are dropped
     */
    200: AskResult;
};

export type ConfirmAskCardResponse = ConfirmAskCardResponses[keyof ConfirmAskCardResponses];

export type GetPushStateData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/push';
};

export type GetPushStateErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetPushStateError = GetPushStateErrors[keyof GetPushStateErrors];

export type GetPushStateResponses = {
    /**
     * The key to subscribe with and the browsers that did
     */
    200: PushState;
};

export type GetPushStateResponse = GetPushStateResponses[keyof GetPushStateResponses];

export type SubscribePushData = {
    body: PushSubscription;
    path?: never;
    query?: never;
    url: '/api/push/subscriptions';
};

export type SubscribePushErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SubscribePushError = SubscribePushErrors[keyof SubscribePushErrors];

export type SubscribePushResponses = {
    /**
     * Send critical notifications to this browser
     */
    200: PushSaved;
};

export type SubscribePushResponse = SubscribePushResponses[keyof SubscribePushResponses];

export type RemovePushSubscriptionData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/push/subscriptions/{id}';
};

export type RemovePushSubscriptionErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * NOT_FOUND
     */
    404: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type RemovePushSubscriptionError = RemovePushSubscriptionErrors[keyof RemovePushSubscriptionErrors];

export type RemovePushSubscriptionResponses = {
    /**
     * Stop sending to a browser
     */
    204: void;
};

export type RemovePushSubscriptionResponse = RemovePushSubscriptionResponses[keyof RemovePushSubscriptionResponses];

export type GetTelegramConnectionData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/connection';
};

export type GetTelegramConnectionErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetTelegramConnectionError = GetTelegramConnectionErrors[keyof GetTelegramConnectionErrors];

export type GetTelegramConnectionResponses = {
    /**
     * How the bot and the Mini App are set up; never the token
     */
    200: TelegramConnection;
};

export type GetTelegramConnectionResponse = GetTelegramConnectionResponses[keyof GetTelegramConnectionResponses];

export type GetTelegramReachData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/reach';
};

export type GetTelegramReachErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetTelegramReachError = GetTelegramReachErrors[keyof GetTelegramReachErrors];

export type GetTelegramReachResponses = {
    /**
     * Whether the owner has the bot blocked
     */
    200: TelegramReach;
};

export type GetTelegramReachResponse = GetTelegramReachResponses[keyof GetTelegramReachResponses];

export type GetTelegramProfileData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/profile';
};

export type GetTelegramProfileErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetTelegramProfileError = GetTelegramProfileErrors[keyof GetTelegramProfileErrors];

export type GetTelegramProfileResponses = {
    /**
     * The name and the picture of the bot, asked from Telegram
     */
    200: TelegramProfile;
};

export type GetTelegramProfileResponse = GetTelegramProfileResponses[keyof GetTelegramProfileResponses];

export type CheckTelegramData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/check';
};

export type CheckTelegramErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CheckTelegramError = CheckTelegramErrors[keyof CheckTelegramErrors];

export type CheckTelegramResponses = {
    /**
     * Ask Telegram whether the bot and its webhook work
     */
    201: TelegramCheck;
};

export type CheckTelegramResponse = CheckTelegramResponses[keyof CheckTelegramResponses];

export type DropTelegramTokenData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/token';
};

export type DropTelegramTokenErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type DropTelegramTokenError = DropTelegramTokenErrors[keyof DropTelegramTokenErrors];

export type DropTelegramTokenResponses = {
    /**
     * Forget the stored token and fall back to the environment
     */
    200: TelegramConnection;
};

export type DropTelegramTokenResponse = DropTelegramTokenResponses[keyof DropTelegramTokenResponses];

export type SetTelegramTokenData = {
    body: TelegramToken;
    path?: never;
    query?: never;
    url: '/api/telegram/token';
};

export type SetTelegramTokenErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetTelegramTokenError = SetTelegramTokenErrors[keyof SetTelegramTokenErrors];

export type SetTelegramTokenResponses = {
    /**
     * Replace the bot token; it is checked with Telegram, sealed and applied without a restart
     */
    200: TelegramConnection;
};

export type SetTelegramTokenResponse = SetTelegramTokenResponses[keyof SetTelegramTokenResponses];

export type SetTelegramModeData = {
    body: TelegramModeChoice;
    path?: never;
    query?: never;
    url: '/api/telegram/mode';
};

export type SetTelegramModeErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetTelegramModeError = SetTelegramModeErrors[keyof SetTelegramModeErrors];

export type SetTelegramModeResponses = {
    /**
     * Webhook, polling or off
     */
    200: TelegramConnection;
};

export type SetTelegramModeResponse = SetTelegramModeResponses[keyof SetTelegramModeResponses];

export type ReconnectTelegramData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/reconnect';
};

export type ReconnectTelegramErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ReconnectTelegramError = ReconnectTelegramErrors[keyof ReconnectTelegramErrors];

export type ReconnectTelegramResponses = {
    /**
     * Start the bot again with the stored settings
     */
    201: TelegramConnection;
};

export type ReconnectTelegramResponse = ReconnectTelegramResponses[keyof ReconnectTelegramResponses];

export type SetTelegramMiniAppData = {
    body: TelegramMiniAppChoice;
    path?: never;
    query?: never;
    url: '/api/telegram/mini-app';
};

export type SetTelegramMiniAppErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetTelegramMiniAppError = SetTelegramMiniAppErrors[keyof SetTelegramMiniAppErrors];

export type SetTelegramMiniAppResponses = {
    /**
     * Switch the Mini App and its menu button; switching off ends the sessions it opened
     */
    200: TelegramConnection;
};

export type SetTelegramMiniAppResponse = SetTelegramMiniAppResponses[keyof SetTelegramMiniAppResponses];

export type SetTelegramMiniAppUrlData = {
    body: TelegramMiniAppUrl;
    path?: never;
    query?: never;
    url: '/api/telegram/mini-app/url';
};

export type SetTelegramMiniAppUrlErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SetTelegramMiniAppUrlError = SetTelegramMiniAppUrlErrors[keyof SetTelegramMiniAppUrlErrors];

export type SetTelegramMiniAppUrlResponses = {
    /**
     * Change the address the Mini App opens; it is a place the owner signs in from
     */
    200: TelegramConnection;
};

export type SetTelegramMiniAppUrlResponse = SetTelegramMiniAppUrlResponses[keyof SetTelegramMiniAppUrlResponses];

export type CheckTelegramMiniAppData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/mini-app/check';
};

export type CheckTelegramMiniAppErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CheckTelegramMiniAppError = CheckTelegramMiniAppErrors[keyof CheckTelegramMiniAppErrors];

export type CheckTelegramMiniAppResponses = {
    /**
     * Whether the address of the Mini App answers
     */
    201: TelegramMiniAppCheck;
};

export type CheckTelegramMiniAppResponse = CheckTelegramMiniAppResponses[keyof CheckTelegramMiniAppResponses];

export type ClearTelegramStrangersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/strangers';
};

export type ClearTelegramStrangersErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ClearTelegramStrangersError = ClearTelegramStrangersErrors[keyof ClearTelegramStrangersErrors];

export type ClearTelegramStrangersResponses = {
    /**
     * Forget the list of strangers
     */
    200: TelegramStrangers;
};

export type ClearTelegramStrangersResponse = ClearTelegramStrangersResponses[keyof ClearTelegramStrangersResponses];

export type ListTelegramStrangersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/telegram/strangers';
};

export type ListTelegramStrangersErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type ListTelegramStrangersError = ListTelegramStrangersErrors[keyof ListTelegramStrangersErrors];

export type ListTelegramStrangersResponses = {
    /**
     * People other than the owner who wrote to the bot; never what they wrote
     */
    200: TelegramStrangers;
};

export type ListTelegramStrangersResponse = ListTelegramStrangersResponses[keyof ListTelegramStrangersResponses];

export type GetCaptureOptionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/capture';
};

export type GetCaptureOptionsErrors = {
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type GetCaptureOptionsError = GetCaptureOptionsErrors[keyof GetCaptureOptionsErrors];

export type GetCaptureOptionsResponses = {
    /**
     * What can be saved without a model
     */
    200: CaptureOptions;
};

export type GetCaptureOptionsResponse = GetCaptureOptionsResponses[keyof GetCaptureOptionsResponses];

export type SaveCaptureData = {
    body: Capture;
    path?: never;
    query?: never;
    url: '/api/capture';
};

export type SaveCaptureErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type SaveCaptureError = SaveCaptureErrors[keyof SaveCaptureErrors];

export type SaveCaptureResponses = {
    /**
     * Save a text as a note, a task or a reminder; a reminder without a date asks for one
     */
    201: CaptureResult;
};

export type SaveCaptureResponse = SaveCaptureResponses[keyof SaveCaptureResponses];

export type CheckInvitationData = {
    body: InvitationBody;
    path?: never;
    query?: never;
    url: '/api/auth/invitation';
};

export type CheckInvitationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type CheckInvitationError = CheckInvitationErrors[keyof CheckInvitationErrors];

export type CheckInvitationResponses = {
    /**
     * Whether the invitation the Mini App was opened with still works
     */
    200: InvitationCheck;
};

export type CheckInvitationResponse = CheckInvitationResponses[keyof CheckInvitationResponses];

export type AcceptInvitationData = {
    body: InvitationBody;
    path?: never;
    query?: never;
    url: '/api/auth/invitation/accept';
};

export type AcceptInvitationErrors = {
    /**
     * VALIDATION_FAILED
     */
    400: ProblemDetails;
    /**
     * INTERNAL
     */
    500: ProblemDetails;
};

export type AcceptInvitationError = AcceptInvitationErrors[keyof AcceptInvitationErrors];

export type AcceptInvitationResponses = {
    /**
     * Make an account with the invitation and sign in
     */
    204: void;
};

export type AcceptInvitationResponse = AcceptInvitationResponses[keyof AcceptInvitationResponses];
