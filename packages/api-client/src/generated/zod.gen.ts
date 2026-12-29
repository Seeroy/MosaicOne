// @ts-nocheck

import * as z from 'zod';

export const zSchema0 = z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.lazy((): any => zSchema0)),
    z.record(z.string(), z.lazy((): any => zSchema0))
]).nullable();

export const zSchema1 = z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.lazy((): any => zSchema1)),
    z.record(z.string(), z.lazy((): any => zSchema1))
]).nullable();

export const zAccount = z.object({
    telegramId: z.string(),
    role: z.enum(['administrator', 'user']),
    since: z.iso.datetime(),
    bot: z.boolean(),
    miniApp: z.boolean()
});

export const zAccountLimits = z.object({
    storageMb: z.int().gte(1).lte(1048576),
    fileMb: z.int().gte(1).lte(25),
    jobs: z.int().gte(0).lte(30),
    backgroundTasks: z.int().gte(0).lte(3),
    concurrentRuns: z.int().gte(1).lte(4),
    runsPerHour: z.int().gte(1).lte(1000),
    requestsPerMinute: z.int().gte(60).lte(6000),
    botPerMinute: z.int().gte(5).lte(600),
    webPerDay: z.int().gte(1).lte(10000),
    networkPerMinute: z.int().gte(1).lte(6000),
    sharesGiven: z.int().gte(0).lte(1000),
    shareOffersPending: z.int().gte(1).lte(200),
    shareOffersPerDay: z.int().gte(1).lte(200)
});

export const zAccountLimitsInput = z.object({
    storageMb: z.int().gte(1).lte(1048576),
    fileMb: z.int().gte(1).lte(25),
    jobs: z.int().gte(0).lte(30),
    backgroundTasks: z.int().gte(0).lte(3),
    concurrentRuns: z.int().gte(1).lte(4),
    runsPerHour: z.int().gte(1).lte(1000),
    requestsPerMinute: z.int().gte(60).lte(6000),
    botPerMinute: z.int().gte(5).lte(600),
    webPerDay: z.int().gte(1).lte(10000),
    networkPerMinute: z.int().gte(1).lte(6000),
    sharesGiven: z.int().gte(0).lte(1000),
    shareOffersPending: z.int().gte(1).lte(200),
    shareOffersPerDay: z.int().gte(1).lte(200)
});

export const zAccountProfile = z.object({
    name: z.string().nullable(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    username: z.string().nullable(),
    nameEdited: z.boolean(),
    fromTelegram: z.boolean(),
    syncedAt: z.iso.datetime().nullable(),
    avatar: z.string().nullable()
});

export const zAccountStorage = z.object({
    files: z.int().gte(-9007199254740991).lte(9007199254740991),
    memory: z.int().gte(-9007199254740991).lte(9007199254740991),
    moduleData: z.int().gte(-9007199254740991).lte(9007199254740991),
    moduleState: z.int().gte(-9007199254740991).lte(9007199254740991),
    totalBytes: z.int().gte(-9007199254740991).lte(9007199254740991),
    quotaBytes: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
});

export const zAccountUsage = z.object({
    storage: zAccountStorage,
    sharedSpentTokens: z.int().gte(-9007199254740991).lte(9007199254740991),
    jobs: z.int().gte(-9007199254740991).lte(9007199254740991),
    backgroundTasks: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zActiveThemeInput = z.object({
    id: z.uuid().nullable()
});

export const zActiveThemeInputInput = z.object({
    id: z.uuid().nullable()
});

export const zActiveThemeStyle = z.object({
    id: z.uuid().nullable(),
    css: z.string()
});

export const zAddMcpServerRequest = z.object({
    source: z.union([
        z.object({
            kind: z.literal('registry'),
            name: z.string().min(1).max(200),
            mode: z.enum(['remote', 'local']).optional()
        }),
        z.object({
            kind: z.literal('url'),
            url: z.url().max(500),
            transport: z.enum(['http', 'sse']).optional(),
            title: z.string().min(1).max(100).optional(),
            headers: z.array(z.object({
                name: z.string().min(1).max(100),
                value: z.string().max(4000)
            })).max(20).optional()
        }),
        z.object({
            kind: z.literal('command'),
            title: z.string().min(1).max(100),
            command: z.string().min(1).max(200),
            args: z.array(z.string().max(1000)).max(50).optional(),
            env: z.array(z.object({
                name: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,99}$/),
                value: z.string().max(4000)
            })).max(30).optional()
        })
    ]),
    values: z.record(z.string(), z.string().max(4000)).optional()
});

export const zAdminAuditEntry = z.object({
    id: z.uuid(),
    adminName: z.string().nullable(),
    action: z.string(),
    category: z.string(),
    targetUserId: z.uuid().nullable(),
    targetName: z.string().nullable(),
    resourceType: z.string().nullable(),
    resourceName: z.string().nullable(),
    changes: z.array(z.object({
        field: z.string(),
        from: z.unknown().optional(),
        to: z.unknown().optional(),
        secret: z.boolean().optional()
    })),
    result: z.enum(['success', 'failed']),
    error: z.string().nullable(),
    createdAt: z.iso.datetime()
});

export const zAdminAuditList = z.object({
    entries: z.array(zAdminAuditEntry),
    nextCursor: z.uuid().nullable()
});

export const zAgentSkill = z.object({
    id: z.uuid(),
    name: z.string(),
    description: z.string(),
    license: z.string().nullable(),
    source: z.union([
        z.object({
            kind: z.literal('catalog'),
            catalog: z.enum([
                'anthropics',
                'huggingface',
                'vercel'
            ]),
            name: z.string().max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        }),
        z.object({
            kind: z.literal('url'),
            url: z.url().max(500)
        }),
        z.object({
            kind: z.literal('upload'),
            filename: z.string().min(1).max(200)
        })
    ]),
    enabled: z.boolean(),
    fields: z.array(z.object({
        name: z.string(),
        description: z.string(),
        filled: z.boolean()
    })),
    files: z.array(z.object({
        path: z.string(),
        size: z.int().gte(-9007199254740991).lte(9007199254740991)
    })),
    installedAt: z.iso.datetime(),
    updatedAt: z.iso.datetime()
});

export const zAiBalanceList = z.object({
    balances: z.array(z.object({
        providerId: z.uuid(),
        name: z.string(),
        available: z.boolean().nullable(),
        lines: z.array(z.string()),
        errorCode: z.string().nullable()
    }))
});

export const zAiModelOption = z.object({
    vision: z.boolean(),
    search: z.boolean(),
    pdf: z.boolean(),
    audio: z.boolean(),
    tools: z.boolean().nullable(),
    reasoning: z.boolean().nullable(),
    contextTokens: z.int().gte(-9007199254740991).lte(9007199254740991).nullable(),
    id: z.string(),
    stt: z.boolean(),
    fits: z.array(z.enum([
        'chat',
        'fast',
        'search',
        'vision',
        'voice',
        'image',
        'tts'
    ]))
});

export const zAiModelList = z.object({
    models: z.array(zAiModelOption),
    fetchedAt: z.iso.datetime().nullable(),
    errorCode: z.string().nullable()
});

export const zAiProvider = z.object({
    id: z.uuid(),
    kind: z.string(),
    name: z.string(),
    available: z.boolean(),
    baseUrl: z.string(),
    options: z.record(z.string(), z.boolean()),
    params: z.record(z.string(), z.string()),
    shared: z.boolean(),
    privateAddress: z.boolean(),
    requestsPerMinute: z.int().gte(-9007199254740991).lte(9007199254740991).nullable(),
    maxConcurrent: z.int().gte(-9007199254740991).lte(9007199254740991).nullable(),
    modelCount: z.int().gte(-9007199254740991).lte(9007199254740991),
    modelsFetchedAt: z.iso.datetime().nullable(),
    modelsErrorCode: z.string().nullable(),
    keyUnverified: z.boolean(),
    createdAt: z.iso.datetime()
});

export const zAiProviderLimitsBody = z.object({
    requestsPerMinute: z.int().gte(1).lte(10000).nullish(),
    maxConcurrent: z.int().gte(1).lte(100).nullish()
});

export const zAiProviderList = z.object({
    providers: z.array(zAiProvider)
});

export const zAiShared = z.object({
    monthlyRub: z.number().nullable(),
    spentRub: z.number(),
    offers: z.array(z.object({
        role: z.enum([
            'chat',
            'fast',
            'search',
            'vision',
            'voice',
            'image',
            'tts'
        ]),
        providerId: z.uuid(),
        providerName: z.string(),
        model: z.string()
    }))
});

export const zAiStatus = z.object({
    enabled: z.boolean(),
    reason: z.enum([
        'disabled',
        'not_configured',
        'limit_day',
        'limit_period',
        'limit_shared'
    ]).nullable()
});

export const zAiSwitchBody = z.object({
    enabled: z.boolean()
});

export const zAnswerQuestionBody = z.object({
    choices: z.array(z.string()).max(5).optional(),
    text: z.string().max(500).optional()
});

export const zApiToken = z.object({
    id: z.uuid(),
    name: z.string(),
    prefix: z.string(),
    permissions: z.record(z.string(), z.enum(['read', 'write'])),
    modules: z.array(z.string()),
    mcp: z.boolean(),
    expiresAt: z.iso.datetime().nullable(),
    lastUsedAt: z.iso.datetime().nullable(),
    lastIp: z.string().nullable(),
    createdAt: z.iso.datetime()
});

export const zApiTokenList = z.object({
    tokens: z.array(zApiToken)
});

export const zApiTokenSectionList = z.object({
    sections: z.array(z.object({
        id: z.enum([
            'modules',
            'chats',
            'memory',
            'artifacts',
            'calendar',
            'jobs',
            'notifications',
            'journal',
            'usage',
            'ai',
            'settings'
        ]),
        levels: z.array(z.enum(['read', 'write'])),
        dangerous: z.array(z.enum(['read', 'write'])),
        allModulesOnly: z.boolean(),
        requires: z.array(z.object({
            level: z.enum(['read', 'write']),
            needs: z.array(z.object({
                section: z.enum([
                    'modules',
                    'chats',
                    'memory',
                    'artifacts',
                    'calendar',
                    'jobs',
                    'notifications',
                    'journal',
                    'usage',
                    'ai',
                    'settings'
                ]),
                level: z.enum(['read', 'write'])
            }))
        }))
    }))
});

export const zArtifact = z.object({
    id: z.uuid(),
    kind: z.enum([
        'document',
        'html',
        'code',
        'table',
        'diagram',
        'image',
        'audio',
        'pdf',
        'file'
    ]),
    title: z.string(),
    mime: z.string(),
    language: z.string().nullable(),
    source: z.enum([
        'owner',
        'agent',
        'job',
        'module'
    ]),
    sourceRef: z.string().nullable(),
    conversationId: z.uuid().nullable(),
    messageId: z.uuid().nullable(),
    jobRunId: z.uuid().nullable(),
    moduleId: z.string().nullable(),
    tags: z.array(z.string()),
    pinned: z.boolean(),
    version: z.int().gte(0).lte(9007199254740991),
    size: z.int().gte(0).lte(9007199254740991),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    deletedAt: z.iso.datetime().nullable()
});

export const zArtifactListItem = z.object({
    id: z.uuid(),
    kind: z.enum([
        'document',
        'html',
        'code',
        'table',
        'diagram',
        'image',
        'audio',
        'pdf',
        'file'
    ]),
    title: z.string(),
    mime: z.string(),
    language: z.string().nullable(),
    source: z.enum([
        'owner',
        'agent',
        'job',
        'module'
    ]),
    sourceRef: z.string().nullable(),
    conversationId: z.uuid().nullable(),
    messageId: z.uuid().nullable(),
    jobRunId: z.uuid().nullable(),
    moduleId: z.string().nullable(),
    tags: z.array(z.string()),
    pinned: z.boolean(),
    version: z.int().gte(0).lte(9007199254740991),
    size: z.int().gte(0).lte(9007199254740991),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    deletedAt: z.iso.datetime().nullable(),
    snippet: z.string().nullable()
});

export const zArtifactList = z.object({
    items: z.array(zArtifactListItem),
    total: z.int().gte(0).lte(9007199254740991)
});

export const zArtifactOrigins = z.object({
    modules: z.array(z.string()),
    chats: z.array(z.object({
        id: z.uuid(),
        kind: z.enum(['main', 'chat']),
        title: z.string().nullable()
    }))
});

export const zArtifactRef = z.object({
    id: z.uuid(),
    title: z.string(),
    kind: z.enum([
        'document',
        'html',
        'code',
        'table',
        'diagram',
        'image',
        'audio',
        'pdf',
        'file'
    ]),
    version: z.int().gt(0).lte(9007199254740991)
});

export const zArtifactsAffected = z.object({
    affected: z.int().gte(0).lte(9007199254740991)
});

export const zArtifactUsage = z.object({
    usedBytes: z.int().gte(0).lte(9007199254740991),
    accountBytes: z.int().gte(0).lte(9007199254740991),
    quotaBytes: z.int().gt(0).lte(9007199254740991),
    artifacts: z.int().gte(0).lte(9007199254740991),
    trashed: z.int().gte(0).lte(9007199254740991)
});

export const zArtifactVersion = z.object({
    id: z.uuid(),
    n: z.int().gt(0).lte(9007199254740991),
    size: z.int().gte(0).lte(9007199254740991),
    sha256: z.string(),
    createdBy: z.string(),
    note: z.string(),
    createdAt: z.iso.datetime()
});

export const zArtifactDetail = z.object({
    artifact: zArtifact,
    version: zArtifactVersion,
    text: z.string().nullable()
});

export const zArtifactVersionList = z.object({
    versions: z.array(zArtifactVersion)
});

export const zAskAnswer = z.object({
    text: z.string().min(1).max(8000)
});

export const zAskCardItem = z.object({
    key: z.string(),
    title: z.string(),
    module: z.object({
        slug: z.string(),
        name: z.object({
            ru: z.string(),
            en: z.string()
        }),
        tileColor: z.string()
    }).nullable(),
    fields: z.array(z.object({
        name: z.string().min(1),
        label: z.string().min(1),
        kind: z.enum([
            'text',
            'textarea',
            'number',
            'boolean',
            'select',
            'date',
            'time',
            'datetime',
            'tags'
        ]),
        value: z.union([
            z.string(),
            z.number(),
            z.boolean(),
            z.array(z.string())
        ]).optional(),
        required: z.boolean().optional(),
        nullable: z.boolean().optional(),
        options: z.array(z.object({
            value: z.string(),
            label: z.string()
        })).optional(),
        hint: z.string().optional()
    })),
    state: z.enum([
        'waiting',
        'saved',
        'failed'
    ]),
    error: z.string().nullable(),
    draftId: z.uuid().nullable()
});

export const zAskConfirm = z.object({
    items: z.array(z.object({
        key: z.string(),
        values: z.record(z.string(), z.union([
            z.string(),
            z.number(),
            z.boolean(),
            z.array(z.string())
        ]))
    })).max(10)
});

export const zAskDecision = z.object({
    decision: z.enum([
        'yes',
        'no',
        'never'
    ])
});

export const zAskForm = z.object({
    intake: z.string(),
    title: z.string(),
    question: z.string().nullable(),
    module: z.object({
        slug: z.string(),
        name: z.object({
            ru: z.string(),
            en: z.string()
        }),
        tileColor: z.string()
    }),
    fields: z.array(z.object({
        name: z.string().min(1),
        label: z.string().min(1),
        kind: z.enum([
            'text',
            'textarea',
            'number',
            'boolean',
            'select',
            'date',
            'time',
            'datetime',
            'tags'
        ]),
        value: z.union([
            z.string(),
            z.number(),
            z.boolean(),
            z.array(z.string())
        ]).optional(),
        required: z.boolean().optional(),
        nullable: z.boolean().optional(),
        options: z.array(z.object({
            value: z.string(),
            label: z.string()
        })).optional(),
        hint: z.string().optional()
    }))
});

export const zAsk = z.object({
    id: z.uuid(),
    kind: z.enum([
        'follow_up',
        'missing',
        'evening',
        'hint'
    ]),
    status: z.enum([
        'open',
        'working',
        'ready',
        'done',
        'declined',
        'muted',
        'expired'
    ]),
    title: z.string(),
    body: z.string(),
    module: z.object({
        slug: z.string(),
        name: z.object({
            ru: z.string(),
            en: z.string()
        }),
        tileColor: z.string()
    }).nullable(),
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
    error: z.string().nullable(),
    link: z.string().nullable(),
    answer: z.object({
        type: z.enum([
            'text',
            'number',
            'date'
        ]),
        choices: z.array(z.object({
            label: z.string(),
            value: z.string()
        }))
    }).nullable(),
    forms: z.array(zAskForm),
    card: z.array(zAskCardItem),
    filled: z.array(z.string()),
    acceptable: z.boolean(),
    typed: z.boolean()
});

export const zAskList = z.object({
    asks: z.array(zAsk)
});

export const zAskRecord = z.object({
    intake: z.string().min(1).max(100),
    values: z.record(z.string(), z.union([
        z.string(),
        z.number(),
        z.boolean(),
        z.array(z.string())
    ]))
});

export const zAskResult = z.object({
    ask: zAsk,
    draftId: z.uuid().nullable()
});

export const zAskSettings = z.object({
    enabled: z.boolean(),
    followUps: z.boolean(),
    missing: z.boolean(),
    hints: z.boolean(),
    evening: z.boolean(),
    eveningTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    dailyLimit: z.int().gte(0).lte(20),
    mutedModules: z.array(z.string().max(60)).max(100),
    mutedKeys: z.array(z.string().max(200)).max(500),
    modules: z.array(z.object({
        slug: z.string(),
        name: z.object({
            ru: z.string(),
            en: z.string()
        }),
        tileColor: z.string()
    })),
    muted: z.array(z.object({
        key: z.string(),
        title: z.string()
    }))
});

export const zAskSettingsBody = z.object({
    enabled: z.boolean(),
    followUps: z.boolean(),
    missing: z.boolean(),
    hints: z.boolean(),
    evening: z.boolean(),
    eveningTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    dailyLimit: z.int().gte(0).lte(20),
    mutedModules: z.array(z.string().max(60)).max(100),
    mutedKeys: z.array(z.string().max(200)).max(500)
});

export const zAskValue = z.object({
    value: z.string().min(1).max(500)
});

export const zAttachment = z.object({
    id: z.uuid(),
    name: z.string(),
    mime: z.string(),
    size: z.int().gte(0).lte(9007199254740991),
    class: z.enum([
        'image',
        'pdf',
        'docx',
        'xlsx',
        'csv',
        'text',
        'audio',
        'other'
    ])
});

export const zAuditEntry = z.object({
    id: z.uuid(),
    action: z.string(),
    category: z.string(),
    source: z.string(),
    actor: z.string(),
    moduleId: z.string().nullable(),
    resourceType: z.string().nullable(),
    resourceId: z.string().nullable(),
    resourceName: z.string().nullable(),
    changes: z.array(z.object({
        field: z.string(),
        from: z.unknown().optional(),
        to: z.unknown().optional(),
        secret: z.boolean().optional()
    })),
    details: z.unknown().optional(),
    result: z.enum(['success', 'failed']),
    error: z.string().nullable(),
    ip: z.string().nullable(),
    agentRunId: z.uuid().nullable(),
    createdAt: z.iso.datetime()
});

export const zAuditExport = z.object({
    filename: z.string(),
    contentType: z.string(),
    content: z.string()
});

export const zAuditExportRequest = z.object({
    category: z.string().max(60).optional(),
    source: z.enum([
        'web',
        'miniapp',
        'telegram',
        'agent',
        'automation',
        'module',
        'mcp',
        'api',
        'system'
    ]).optional(),
    moduleId: z.string().max(60).optional(),
    result: z.enum(['success', 'failed']).optional(),
    q: z.string().max(100).optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    performer: z.enum([
        'owner',
        'agent',
        'system'
    ]).optional(),
    format: z.enum(['csv', 'json'])
});

export const zAuditList = z.object({
    entries: z.array(zAuditEntry),
    nextCursor: z.uuid().nullable(),
    categories: z.array(z.string()),
    performers: z.object({
        all: z.int().gte(-9007199254740991).lte(9007199254740991),
        owner: z.int().gte(-9007199254740991).lte(9007199254740991),
        agent: z.int().gte(-9007199254740991).lte(9007199254740991),
        system: z.int().gte(-9007199254740991).lte(9007199254740991)
    }),
    total: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zAuditStorage = z.object({
    retentionDays: z.int().gte(-9007199254740991).lte(9007199254740991),
    defaultDays: z.int().gte(-9007199254740991).lte(9007199254740991),
    chosen: z.boolean(),
    entries: z.int().gte(-9007199254740991).lte(9007199254740991),
    oldestAt: z.iso.datetime().nullable()
});

export const zAuditStorageUpdate = z.object({
    retentionDays: z.int().gte(30).lte(3650).nullable()
});

export const zAutomation = z.object({
    id: z.uuid(),
    source: z.string(),
    key: z.string(),
    title: z.string(),
    rrule: z.string().nullable(),
    time: z.string().nullable(),
    timeZone: z.string(),
    paused: z.boolean(),
    skipHolidays: z.boolean().nullable(),
    nextFireAt: z.iso.datetime().nullable(),
    lastFiredAt: z.iso.datetime().nullable(),
    editable: z.boolean(),
    runnable: z.boolean()
});

export const zAutomationList = z.object({
    automations: z.array(zAutomation)
});

export const zAutomationLogEntry = z.object({
    id: z.uuid(),
    source: z.string(),
    key: z.string(),
    title: z.string(),
    trigger: z.enum(['schedule', 'manual']),
    status: z.enum([
        'running',
        'completed',
        'failed',
        'skipped'
    ]),
    reason: z.string().nullable(),
    error: z.string().nullable(),
    startedAt: z.iso.datetime().nullable(),
    finishedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime()
});

export const zAutomationLogList = z.object({
    runs: z.array(zAutomationLogEntry),
    nextCursor: z.uuid().nullable()
});

export const zAutomationPatch = z.object({
    paused: z.boolean().optional(),
    skipHolidays: z.boolean().optional(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional()
});

export const zAutomationRun = z.object({
    status: z.literal('started'),
    module: z.string(),
    key: z.string()
});

export const zAvailableUpdates = z.object({
    hub: z.string().nullable(),
    modules: z.int().gte(0).lte(9007199254740991)
});

export const zBudget = z.object({
    period: z.enum(['month', 'rolling30']),
    dailyRub: z.number().gte(0).nullable(),
    periodRub: z.number().gte(0).nullable(),
    runRub: z.number().gte(0.01).nullable()
});

export const zBudgetInput = z.object({
    period: z.enum(['month', 'rolling30']),
    dailyRub: z.number().gte(0).nullable(),
    periodRub: z.number().gte(0).nullable(),
    runRub: z.number().gte(0.01).nullable()
});

export const zBuiltinSource = z.object({
    id: z.string(),
    label: z.string()
});

export const zBulkArtifactsBody = z.union([
    z.object({
        action: z.literal('trash'),
        ids: z.array(z.uuid()).min(1).max(200)
    }),
    z.object({
        action: z.literal('restore'),
        ids: z.array(z.uuid()).min(1).max(200)
    }),
    z.object({
        action: z.literal('purge'),
        ids: z.array(z.uuid()).min(1).max(200)
    }),
    z.object({
        action: z.literal('pin'),
        ids: z.array(z.uuid()).min(1).max(200)
    }),
    z.object({
        action: z.literal('unpin'),
        ids: z.array(z.uuid()).min(1).max(200)
    }),
    z.object({
        action: z.literal('tag'),
        ids: z.array(z.uuid()).min(1).max(200),
        add: z.array(z.string().min(1).max(40)).max(10).optional().default([]),
        remove: z.array(z.string().min(1).max(40)).max(10).optional().default([])
    })
]);

export const zCalendar = z.object({
    id: z.uuid(),
    name: z.string(),
    color: z.string(),
    isDefault: z.boolean()
});

export const zCalendarEvent = z.object({
    id: z.uuid(),
    calendarId: z.uuid(),
    title: z.string(),
    notes: z.string(),
    location: z.string(),
    allDay: z.boolean(),
    start: z.string(),
    end: z.string(),
    timeZone: z.string(),
    rrule: z.string().nullable(),
    busy: z.boolean(),
    reminders: z.array(z.int().gte(-9007199254740991).lte(9007199254740991)),
    ref: z.object({
        type: z.string().min(1).max(60),
        id: z.string().min(1).max(120)
    }).nullable(),
    exceptions: z.array(z.object({
        originalLocal: z.string(),
        kind: z.enum(['cancelled', 'modified'])
    })),
    createdAt: z.iso.datetime()
});

export const zCalendarLayer = z.object({
    key: z.string(),
    module: z.string(),
    moduleName: z.object({
        ru: z.string(),
        en: z.string()
    }),
    title: z.string(),
    color: z.string(),
    movable: z.boolean(),
    resizable: z.boolean(),
    completable: z.boolean(),
    hatched: z.boolean()
});

export const zCalendarLayerChange = z.object({
    itemId: z.string().min(1).max(200),
    kind: z.enum(['move', 'resize']),
    allDay: z.boolean(),
    start: z.union([
        z.string(),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    ]),
    end: z.union([
        z.string(),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    ])
});

export const zCalendarLayerCompletion = z.object({
    itemId: z.string().min(1).max(200),
    done: z.boolean()
});

export const zCalendarLayerItem = z.object({
    layer: z.string(),
    id: z.string(),
    title: z.string(),
    start: z.string(),
    end: z.string(),
    allDay: z.boolean(),
    done: z.boolean().optional(),
    movable: z.boolean().optional(),
    ref: z.object({
        type: z.string(),
        id: z.string()
    }).optional(),
    actions: z.array(z.object({
        label: z.string(),
        tool: z.string(),
        input: z.record(z.string(), zSchema0).optional()
    })).optional(),
    link: z.string().optional()
});

export const zCalendarLayerItems = z.object({
    timeZone: z.string(),
    items: z.array(zCalendarLayerItem),
    failed: z.array(z.string())
});

export const zCalendarLayerList = z.object({
    layers: z.array(zCalendarLayer)
});

export const zCalendarList = z.object({
    calendars: z.array(zCalendar)
});

export const zCalendarOccurrence = z.object({
    key: z.string(),
    eventId: z.uuid(),
    calendarId: z.uuid(),
    title: z.string(),
    notes: z.string(),
    location: z.string(),
    allDay: z.boolean(),
    start: z.string(),
    end: z.string(),
    timeZone: z.string(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    recurring: z.boolean(),
    recurrenceId: z.string().nullable(),
    modified: z.boolean(),
    busy: z.boolean(),
    reminders: z.array(z.int().gte(-9007199254740991).lte(9007199254740991)),
    ref: z.object({
        type: z.string().min(1).max(60),
        id: z.string().min(1).max(120)
    }).nullable()
});

export const zCalendarOccurrenceList = z.object({
    timeZone: z.string(),
    events: z.array(zCalendarOccurrence)
});

export const zCalendarSettings = z.object({
    defaultViewDesktop: z.enum([
        'day',
        'threeDays',
        'week',
        'month',
        'schedule',
        'year'
    ]).optional().default('week'),
    defaultViewMobile: z.enum([
        'day',
        'threeDays',
        'week',
        'month',
        'schedule',
        'year'
    ]).optional().default('threeDays'),
    weekStart: z.union([
        z.literal(0),
        z.literal(1),
        z.literal(6)
    ]).optional().default(1),
    showWeekends: z.boolean().optional().default(true),
    dayStartHour: z.int().gte(0).lte(23).optional().default(7),
    dayEndHour: z.int().gte(1).lte(24).optional().default(23),
    density: z.enum([
        'compact',
        'normal',
        'comfortable'
    ]).optional().default('normal'),
    weekNumbers: z.boolean().optional().default(false),
    hour24: z.boolean().optional().default(true),
    secondTimeZone: z.string().max(64).nullish().default(null),
    snapMinutes: z.union([
        z.literal(5),
        z.literal(10),
        z.literal(15),
        z.literal(30)
    ]).optional().default(15),
    defaultDurationMinutes: z.int().gte(5).lte(1440).optional().default(60),
    defaultReminderMinutes: z.int().gte(-1439).lte(40320).nullish().default(10),
    hiddenCalendars: z.array(z.uuid()).max(60).optional().default([]),
    hiddenLayers: z.array(z.string().max(120)).max(100).optional().default([])
});

export const zCalendarSettingsView = z.object({
    timeZone: z.string(),
    settings: z.object({
        defaultViewDesktop: z.enum([
            'day',
            'threeDays',
            'week',
            'month',
            'schedule',
            'year'
        ]).default('week'),
        defaultViewMobile: z.enum([
            'day',
            'threeDays',
            'week',
            'month',
            'schedule',
            'year'
        ]).default('threeDays'),
        weekStart: z.union([
            z.literal(0),
            z.literal(1),
            z.literal(6)
        ]).default(1),
        showWeekends: z.boolean().default(true),
        dayStartHour: z.int().gte(0).lte(23).default(7),
        dayEndHour: z.int().gte(1).lte(24).default(23),
        density: z.enum([
            'compact',
            'normal',
            'comfortable'
        ]).default('normal'),
        weekNumbers: z.boolean().default(false),
        hour24: z.boolean().default(true),
        secondTimeZone: z.string().max(64).nullable().default(null),
        snapMinutes: z.union([
            z.literal(5),
            z.literal(10),
            z.literal(15),
            z.literal(30)
        ]).default(15),
        defaultDurationMinutes: z.int().gte(5).lte(1440).default(60),
        defaultReminderMinutes: z.int().gte(-1439).lte(40320).nullable().default(10),
        hiddenCalendars: z.array(z.uuid()).max(60).default([]),
        hiddenLayers: z.array(z.string().max(120)).max(100).default([])
    })
});

export const zCaptureItem = z.enum([
    'note',
    'task',
    'reminder'
]);

export const zCapture = z.object({
    item: zCaptureItem,
    text: z.string().min(1).max(20000),
    at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional(),
    channel: z.enum(['web', 'miniapp']).optional().default('web')
});

export const zCaptureOptions = z.object({
    items: z.array(zCaptureItem)
});

export const zCaptureResult = z.union([
    z.object({
        kind: z.literal('saved'),
        item: zCaptureItem,
        toolCallId: z.uuid(),
        title: z.string(),
        when: z.string().nullable()
    }),
    z.object({
        kind: z.literal('needs_date'),
        title: z.string()
    })
]);

export const zCatalogModule = z.object({
    moduleId: z.string().min(1),
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/),
    name: z.object({
        ru: z.string().min(1),
        en: z.string().min(1)
    }),
    description: z.object({
        ru: z.string().min(1),
        en: z.string().min(1)
    }),
    version: z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/),
    author: z.string().min(1),
    license: z.string().min(1),
    tile: z.object({
        color: z.string().min(1),
        icon: z.string().min(1)
    }),
    size: z.int().gt(0).lte(9007199254740991),
    source: z.url().nullable(),
    changelog: z.array(z.object({
        version: z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/),
        date: z.iso.date(),
        notes: z.object({
            ru: z.array(z.string().min(1)),
            en: z.array(z.string().min(1))
        })
    })),
    needs: z.array(z.string()),
    installedVersion: z.string().nullable(),
    state: z.enum([
        'new',
        'current',
        'update',
        'incompatible'
    ])
});

export const zCatalogPackage = z.object({
    archiveBase64: z.string()
});

export const zChangeMcpServerRequest = z.object({
    enabled: z.boolean().optional(),
    askBeforeWrite: z.boolean().optional(),
    title: z.string().min(1).max(100).optional(),
    values: z.record(z.string(), z.string().max(4000).nullable()).optional()
});

export const zChangeSkillRequest = z.object({
    enabled: z.boolean().optional(),
    values: z.record(z.string(), z.string().max(4000).nullable()).optional()
});

export const zChatContext = z.object({
    measured: z.boolean(),
    model: z.string().nullable(),
    limitTokens: z.int().gte(-9007199254740991).lte(9007199254740991),
    limitKnown: z.boolean(),
    usedTokens: z.int().gte(-9007199254740991).lte(9007199254740991),
    blocks: z.object({
        core: z.int().gte(-9007199254740991).lte(9007199254740991),
        memory: z.int().gte(-9007199254740991).lte(9007199254740991),
        project: z.int().gte(-9007199254740991).lte(9007199254740991),
        modules: z.int().gte(-9007199254740991).lte(9007199254740991),
        tools: z.int().gte(-9007199254740991).lte(9007199254740991),
        summary: z.int().gte(-9007199254740991).lte(9007199254740991),
        history: z.int().gte(-9007199254740991).lte(9007199254740991),
        message: z.int().gte(-9007199254740991).lte(9007199254740991)
    }),
    summarized: z.boolean(),
    nextCostUsd: z.number().nullable(),
    nextCostRub: z.number().nullable(),
    inputPerMUsd: z.number().nullable(),
    rubPerUsd: z.number().nullable()
});

export const zChatExport = z.object({
    fileName: z.string(),
    markdown: z.string()
});

export const zChatText = z.object({
    size: z.enum([
        'small',
        'medium',
        'large',
        'xlarge',
        'xxlarge'
    ])
});

export const zChatTextInput = z.object({
    size: z.enum([
        'small',
        'medium',
        'large',
        'xlarge',
        'xxlarge'
    ])
});

export const zConfirmationLevel = z.enum([
    'ask',
    'auto',
    'auto_plus'
]);

export const zBackgroundTask = z.object({
    id: z.uuid(),
    conversationId: z.uuid(),
    title: z.string(),
    goal: z.string(),
    doneWhen: z.string(),
    status: z.enum([
        'active',
        'paused',
        'done',
        'stopped'
    ]),
    reason: z.enum([
        'owner',
        'decision',
        'no_progress',
        'failures',
        'ai_unavailable',
        'budget',
        'time',
        'runs'
    ]).nullable(),
    confirmation: zConfirmationLevel,
    budgetRub: z.number(),
    spentRub: z.number(),
    unpriced: z.boolean(),
    timeLimitMinutes: z.int().gte(-9007199254740991).lte(9007199254740991),
    deadlineAt: z.iso.datetime(),
    maxRuns: z.int().gte(-9007199254740991).lte(9007199254740991),
    runs: z.int().gte(-9007199254740991).lte(9007199254740991),
    reportEveryMinutes: z.int().gte(-9007199254740991).lte(9007199254740991),
    stepsDone: z.int().gte(-9007199254740991).lte(9007199254740991),
    stepsTotal: z.int().gte(-9007199254740991).lte(9007199254740991),
    summary: z.string(),
    working: z.boolean(),
    waiting: z.int().gte(-9007199254740991).lte(9007199254740991),
    createdAt: z.iso.datetime(),
    finishedAt: z.iso.datetime().nullable()
});

export const zBackgroundTaskDetail = z.object({
    id: z.uuid(),
    conversationId: z.uuid(),
    title: z.string(),
    goal: z.string(),
    doneWhen: z.string(),
    status: z.enum([
        'active',
        'paused',
        'done',
        'stopped'
    ]),
    reason: z.enum([
        'owner',
        'decision',
        'no_progress',
        'failures',
        'ai_unavailable',
        'budget',
        'time',
        'runs'
    ]).nullable(),
    confirmation: zConfirmationLevel,
    budgetRub: z.number(),
    spentRub: z.number(),
    unpriced: z.boolean(),
    timeLimitMinutes: z.int().gte(-9007199254740991).lte(9007199254740991),
    deadlineAt: z.iso.datetime(),
    maxRuns: z.int().gte(-9007199254740991).lte(9007199254740991),
    runs: z.int().gte(-9007199254740991).lte(9007199254740991),
    reportEveryMinutes: z.int().gte(-9007199254740991).lte(9007199254740991),
    stepsDone: z.int().gte(-9007199254740991).lte(9007199254740991),
    stepsTotal: z.int().gte(-9007199254740991).lte(9007199254740991),
    summary: z.string(),
    working: z.boolean(),
    waiting: z.int().gte(-9007199254740991).lte(9007199254740991),
    createdAt: z.iso.datetime(),
    finishedAt: z.iso.datetime().nullable(),
    notes: z.string(),
    plan: z.array(z.object({
        text: z.string(),
        action: z.enum([
            'read',
            'write',
            'delete'
        ]),
        status: z.enum([
            'pending',
            'in_progress',
            'done',
            'skipped'
        ])
    })),
    writes: z.array(z.object({
        id: z.uuid(),
        name: z.string(),
        title: z.string(),
        status: z.enum([
            'pending',
            'ok',
            'error',
            'declined',
            'expired',
            'undone'
        ]),
        undoable: z.boolean(),
        withoutCard: z.boolean(),
        createdAt: z.iso.datetime()
    }))
});

export const zBackgroundTaskLevel = z.object({
    level: zConfirmationLevel
});

export const zBackgroundTaskList = z.object({
    tasks: z.array(zBackgroundTask)
});

export const zConfirmationBody = z.object({
    level: zConfirmationLevel
});

export const zConfirmationSettings = z.object({
    askBeforeWrite: z.boolean(),
    planApproval: z.enum(['soft', 'always'])
});

export const zConfirmationSettingsBody = z.object({
    askBeforeWrite: z.boolean().optional(),
    planApproval: z.enum(['soft', 'always']).optional()
});

export const zContinuedPart = z.object({
    partId: z.uuid().nullable(),
    moved: z.boolean()
});

export const zContinuePartBody = z.object({
    messageId: z.uuid()
});

export const zConversationPartSettings = z.object({
    newPartAfterHours: z.int().gte(1).lte(720).nullable()
});

export const zConversationPartSettingsInput = z.object({
    newPartAfterHours: z.int().gte(1).lte(720).nullable()
});

export const zConversationPlan = z.object({
    steps: z.array(z.object({
        text: z.string(),
        action: z.enum([
            'read',
            'write',
            'delete'
        ]),
        status: z.enum([
            'pending',
            'in_progress',
            'done',
            'skipped'
        ])
    })).nullable()
});

export const zConversationTalk = z.object({
    currentPartId: z.uuid().nullable(),
    parts: z.array(z.object({
        id: z.uuid().nullable(),
        startedAt: z.iso.datetime()
    }))
});

export const zCreateAiProviderBody = z.object({
    kind: z.string().min(1).max(80),
    name: z.string().min(1).max(80),
    baseUrl: z.string().max(300).optional(),
    apiKey: z.string().max(500).optional().default(''),
    options: z.record(z.string(), z.boolean()).optional().default({}),
    params: z.record(z.string(), z.string().max(200)).optional().default({}),
    allowPrivateAddress: z.boolean().optional().default(false)
});

export const zCreateApiToken = z.object({
    name: z.string().min(1).max(60),
    permissions: z.record(z.string(), z.enum(['read', 'write'])),
    modules: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).max(50).optional().default([]),
    mcp: z.boolean().optional().default(false),
    expiresInDays: z.int().gte(1).lte(365).nullish().default(null)
});

export const zCreateArtifactBody = z.object({
    kind: z.enum([
        'document',
        'html',
        'code',
        'table',
        'diagram',
        'image',
        'audio',
        'pdf',
        'file'
    ]).optional(),
    title: z.string().min(1).max(200),
    content: z.string().max(26214400).optional(),
    contentBase64: z.string().max(34952542).optional(),
    mime: z.string().max(120).optional(),
    fileName: z.string().max(255).optional(),
    language: z.string().max(20).optional(),
    tags: z.array(z.string().min(1).max(40)).max(10).optional()
});

export const zCreateBackgroundTask = z.object({
    title: z.string().min(1).max(120).optional(),
    goal: z.string().min(1).max(4000),
    doneWhen: z.string().min(1).max(1000),
    budgetRub: z.number().gte(1).lte(10000),
    timeLimitMinutes: z.int().gte(10).lte(10080),
    maxRuns: z.int().gte(1).lte(100).optional().default(30),
    reportEveryMinutes: z.int().gte(5).lte(1440).optional().default(30),
    steps: z.array(z.string().min(1).max(300)).max(12).optional(),
    conversationId: z.uuid()
});

export const zCreateCalendar = z.object({
    name: z.string().min(1).max(60),
    color: z.enum([
        'amber',
        'rose',
        'orange',
        'lime',
        'emerald',
        'teal',
        'sky',
        'indigo',
        'violet',
        'slate'
    ]).optional().default('amber'),
    isDefault: z.boolean().optional().default(false)
});

export const zCreateCalendarEvent = z.object({
    calendarId: z.uuid().optional(),
    title: z.string().min(1).max(200),
    notes: z.string().max(4000).optional().default(''),
    location: z.string().max(300).optional().default(''),
    allDay: z.boolean().optional().default(false),
    start: z.string(),
    end: z.string(),
    timeZone: z.string().min(1).max(64).optional(),
    rrule: z.string().min(1).max(300).nullish().default(null),
    busy: z.boolean().optional().default(true),
    reminders: z.array(z.int().gte(-1439).lte(40320)).max(5).optional().default([]),
    ref: z.object({
        type: z.string().min(1).max(60),
        id: z.string().min(1).max(120)
    }).nullish().default(null)
});

export const zCreateConversationBody = z.object({
    mode: z.enum([
        'hub',
        'memory',
        'clean'
    ]).optional().default('hub'),
    title: z.string().min(1).max(80).optional(),
    projectId: z.uuid().optional()
});

export const zCreatedApiToken = z.object({
    token: zApiToken,
    secret: z.string()
});

export const zCreatedLink = z.object({
    linkId: z.uuid(),
    created: z.boolean()
});

export const zCreateInviteBody = z.object({
    label: z.string().max(80).optional().default(''),
    maxUses: z.int().gte(1).lte(20).optional().default(1),
    expiresInDays: z.int().gte(1).lte(30).optional().default(7),
    profileId: z.uuid().nullish().default(null)
});

export const zCreateJob = z.object({
    title: z.string().min(1).max(120),
    instruction: z.string().min(1).max(4000),
    rrule: z.string().min(1).max(200),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    skipHolidays: z.boolean().optional().default(true),
    timeZone: z.string().min(1).max(64).optional(),
    modelRole: z.enum(['chat', 'fast']).optional().default('chat'),
    sources: z.array(z.string().min(1).max(300)).max(20).optional().default([]),
    delivery: z.enum(['main', 'chat']).optional().default('main'),
    format: z.enum([
        'auto',
        'digest',
        'text',
        'file'
    ]).optional().default('auto'),
    runBudgetRub: z.number().gt(0).lte(100000).nullish().default(20),
    monthBudgetRub: z.number().gt(0).lte(100000).nullish().default(500)
});

export const zCreateProjectBody = z.object({
    title: z.string().min(1).max(80),
    instruction: z.string().max(8000).optional().default(''),
    mode: z.enum([
        'hub',
        'memory',
        'clean'
    ]).optional().default('hub')
});

export const zCreateSharedCalendarEvent = z.object({
    calendarId: z.uuid().optional(),
    title: z.string().min(1).max(200),
    notes: z.string().max(4000).optional().default(''),
    location: z.string().max(300).optional().default(''),
    allDay: z.boolean().optional().default(false),
    start: z.string(),
    end: z.string(),
    timeZone: z.string().min(1).max(64).optional(),
    rrule: z.string().min(1).max(300).nullish().default(null),
    busy: z.boolean().optional().default(true),
    reminders: z.array(z.int().gte(-1439).lte(40320)).max(5).optional().default([]),
    ref: z.object({
        type: z.string().min(1).max(60),
        id: z.string().min(1).max(120)
    }).nullish().default(null)
});

export const zCreateWebSourceBody = z.object({
    slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
    title: z.string().min(1).max(80),
    url: z.string().max(2000)
});

export const zCurrentSession = z.object({
    userId: z.uuid(),
    sessionId: z.uuid()
});

export const zDataDeleted = z.object({
    deleted: z.record(z.string(), z.int().gte(-9007199254740991).lte(9007199254740991))
});

export const zDataExport = z.object({
    id: z.uuid(),
    status: z.enum([
        'queued',
        'running',
        'ready',
        'failed',
        'expired'
    ]),
    bytes: z.int().gte(-9007199254740991).lte(9007199254740991).nullable(),
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime().nullable()
});

export const zDataExportList = z.object({
    exports: z.array(zDataExport)
});

export const zDeleteAccountRequest = z.object({
    confirm: z.string()
});

export const zDeletedAccount = z.object({
    deleted: z.record(z.string(), z.int().gte(-9007199254740991).lte(9007199254740991))
});

export const zDeleteDataRequest = z.object({
    scope: z.enum([
        'all',
        'module',
        'period'
    ]),
    module: z.string().regex(/^[a-z][a-z0-9-]*$/).optional(),
    before: z.iso.datetime().optional(),
    confirm: z.string()
});

export const zDeleteOwnAccountRequest = z.object({
    confirm: z.string()
});

export const zEncryptionKey = z.object({
    name: z.string(),
    value: z.string()
});

export const zEndedSessions = z.object({
    ended: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zExtensionJournal = z.object({
    calls: z.array(z.object({
        id: z.uuid(),
        tool: z.string(),
        status: z.string(),
        input: z.string(),
        error: z.string().nullable(),
        createdAt: z.iso.datetime()
    }))
});

export const zFieldError = z.object({
    path: z.string(),
    message: z.string()
});

export const zFontList = z.object({
    fonts: z.array(z.object({
        family: z.string(),
        category: z.string()
    }))
});

export const zHomeBuiltWidget = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    title: z.string().min(1).max(80),
    everyMinutes: z.int().gte(5).lte(1440),
    sources: z.array(z.object({
        as: z.string().regex(/^[a-z][a-z0-9_]{0,20}$/),
        tool: z.string().min(1).max(100),
        input: z.record(z.string(), zSchema1)
    })).min(1).max(4),
    blocks: z.array(z.union([
        z.object({
            type: z.literal('number'),
            label: z.string().min(1).max(80),
            value: z.union([
                z.object({
                    op: z.enum([
                        'add',
                        'subtract',
                        'multiply',
                        'divide',
                        'percent'
                    ]),
                    of: z.array(z.union([
                        z.number(),
                        z.object({
                            op: z.enum([
                                'add',
                                'subtract',
                                'multiply',
                                'divide',
                                'percent'
                            ]),
                            of: z.array(z.union([z.number(), z.object({
                                    from: z.string().max(120),
                                    agg: z.enum([
                                        'count',
                                        'sum',
                                        'avg',
                                        'min',
                                        'max'
                                    ]).optional(),
                                    field: z.string().max(120).optional(),
                                    join: z.object({
                                        from: z.string().max(120),
                                        on: z.string().max(120),
                                        equals: z.string().max(120),
                                        as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                                    }).optional(),
                                    where: z.array(z.object({
                                        field: z.string().max(120),
                                        op: z.enum([
                                            'eq',
                                            'ne',
                                            'gt',
                                            'gte',
                                            'lt',
                                            'lte',
                                            'contains',
                                            'exists',
                                            'missing'
                                        ]),
                                        value: z.union([
                                            z.string().max(100),
                                            z.number(),
                                            z.boolean(),
                                            z.object({
                                                $date: z.enum([
                                                    'today',
                                                    'weekStart',
                                                    'monthStart'
                                                ]),
                                                days: z.int().gte(-366).lte(366).optional()
                                            })
                                        ]).nullish()
                                    })).max(5).optional(),
                                    divideBy: z.number().gt(0).optional()
                                })])).min(2).max(4)
                        }),
                        z.object({
                            from: z.string().max(120),
                            agg: z.enum([
                                'count',
                                'sum',
                                'avg',
                                'min',
                                'max'
                            ]).optional(),
                            field: z.string().max(120).optional(),
                            join: z.object({
                                from: z.string().max(120),
                                on: z.string().max(120),
                                equals: z.string().max(120),
                                as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                            }).optional(),
                            where: z.array(z.object({
                                field: z.string().max(120),
                                op: z.enum([
                                    'eq',
                                    'ne',
                                    'gt',
                                    'gte',
                                    'lt',
                                    'lte',
                                    'contains',
                                    'exists',
                                    'missing'
                                ]),
                                value: z.union([
                                    z.string().max(100),
                                    z.number(),
                                    z.boolean(),
                                    z.object({
                                        $date: z.enum([
                                            'today',
                                            'weekStart',
                                            'monthStart'
                                        ]),
                                        days: z.int().gte(-366).lte(366).optional()
                                    })
                                ]).nullish()
                            })).max(5).optional(),
                            divideBy: z.number().gt(0).optional()
                        })
                    ])).min(2).max(4)
                }),
                z.object({
                    from: z.string().max(120),
                    agg: z.enum([
                        'count',
                        'sum',
                        'avg',
                        'min',
                        'max'
                    ]).optional(),
                    field: z.string().max(120).optional(),
                    join: z.object({
                        from: z.string().max(120),
                        on: z.string().max(120),
                        equals: z.string().max(120),
                        as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                    }).optional(),
                    where: z.array(z.object({
                        field: z.string().max(120),
                        op: z.enum([
                            'eq',
                            'ne',
                            'gt',
                            'gte',
                            'lt',
                            'lte',
                            'contains',
                            'exists',
                            'missing'
                        ]),
                        value: z.union([
                            z.string().max(100),
                            z.number(),
                            z.boolean(),
                            z.object({
                                $date: z.enum([
                                    'today',
                                    'weekStart',
                                    'monthStart'
                                ]),
                                days: z.int().gte(-366).lte(366).optional()
                            })
                        ]).nullish()
                    })).max(5).optional(),
                    divideBy: z.number().gt(0).optional()
                })
            ]),
            unit: z.string().max(12).optional()
        }),
        z.object({
            type: z.literal('progress'),
            label: z.string().min(1).max(80),
            value: z.union([
                z.object({
                    op: z.enum([
                        'add',
                        'subtract',
                        'multiply',
                        'divide',
                        'percent'
                    ]),
                    of: z.array(z.union([
                        z.number(),
                        z.object({
                            op: z.enum([
                                'add',
                                'subtract',
                                'multiply',
                                'divide',
                                'percent'
                            ]),
                            of: z.array(z.union([z.number(), z.object({
                                    from: z.string().max(120),
                                    agg: z.enum([
                                        'count',
                                        'sum',
                                        'avg',
                                        'min',
                                        'max'
                                    ]).optional(),
                                    field: z.string().max(120).optional(),
                                    join: z.object({
                                        from: z.string().max(120),
                                        on: z.string().max(120),
                                        equals: z.string().max(120),
                                        as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                                    }).optional(),
                                    where: z.array(z.object({
                                        field: z.string().max(120),
                                        op: z.enum([
                                            'eq',
                                            'ne',
                                            'gt',
                                            'gte',
                                            'lt',
                                            'lte',
                                            'contains',
                                            'exists',
                                            'missing'
                                        ]),
                                        value: z.union([
                                            z.string().max(100),
                                            z.number(),
                                            z.boolean(),
                                            z.object({
                                                $date: z.enum([
                                                    'today',
                                                    'weekStart',
                                                    'monthStart'
                                                ]),
                                                days: z.int().gte(-366).lte(366).optional()
                                            })
                                        ]).nullish()
                                    })).max(5).optional(),
                                    divideBy: z.number().gt(0).optional()
                                })])).min(2).max(4)
                        }),
                        z.object({
                            from: z.string().max(120),
                            agg: z.enum([
                                'count',
                                'sum',
                                'avg',
                                'min',
                                'max'
                            ]).optional(),
                            field: z.string().max(120).optional(),
                            join: z.object({
                                from: z.string().max(120),
                                on: z.string().max(120),
                                equals: z.string().max(120),
                                as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                            }).optional(),
                            where: z.array(z.object({
                                field: z.string().max(120),
                                op: z.enum([
                                    'eq',
                                    'ne',
                                    'gt',
                                    'gte',
                                    'lt',
                                    'lte',
                                    'contains',
                                    'exists',
                                    'missing'
                                ]),
                                value: z.union([
                                    z.string().max(100),
                                    z.number(),
                                    z.boolean(),
                                    z.object({
                                        $date: z.enum([
                                            'today',
                                            'weekStart',
                                            'monthStart'
                                        ]),
                                        days: z.int().gte(-366).lte(366).optional()
                                    })
                                ]).nullish()
                            })).max(5).optional(),
                            divideBy: z.number().gt(0).optional()
                        })
                    ])).min(2).max(4)
                }),
                z.object({
                    from: z.string().max(120),
                    agg: z.enum([
                        'count',
                        'sum',
                        'avg',
                        'min',
                        'max'
                    ]).optional(),
                    field: z.string().max(120).optional(),
                    join: z.object({
                        from: z.string().max(120),
                        on: z.string().max(120),
                        equals: z.string().max(120),
                        as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                    }).optional(),
                    where: z.array(z.object({
                        field: z.string().max(120),
                        op: z.enum([
                            'eq',
                            'ne',
                            'gt',
                            'gte',
                            'lt',
                            'lte',
                            'contains',
                            'exists',
                            'missing'
                        ]),
                        value: z.union([
                            z.string().max(100),
                            z.number(),
                            z.boolean(),
                            z.object({
                                $date: z.enum([
                                    'today',
                                    'weekStart',
                                    'monthStart'
                                ]),
                                days: z.int().gte(-366).lte(366).optional()
                            })
                        ]).nullish()
                    })).max(5).optional(),
                    divideBy: z.number().gt(0).optional()
                })
            ]),
            max: z.union([
                z.number().gt(0),
                z.union([
                    z.object({
                        op: z.enum([
                            'add',
                            'subtract',
                            'multiply',
                            'divide',
                            'percent'
                        ]),
                        of: z.array(z.union([
                            z.number(),
                            z.object({
                                op: z.enum([
                                    'add',
                                    'subtract',
                                    'multiply',
                                    'divide',
                                    'percent'
                                ]),
                                of: z.array(z.union([z.number(), z.object({
                                        from: z.string().max(120),
                                        agg: z.enum([
                                            'count',
                                            'sum',
                                            'avg',
                                            'min',
                                            'max'
                                        ]).optional(),
                                        field: z.string().max(120).optional(),
                                        join: z.object({
                                            from: z.string().max(120),
                                            on: z.string().max(120),
                                            equals: z.string().max(120),
                                            as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                                        }).optional(),
                                        where: z.array(z.object({
                                            field: z.string().max(120),
                                            op: z.enum([
                                                'eq',
                                                'ne',
                                                'gt',
                                                'gte',
                                                'lt',
                                                'lte',
                                                'contains',
                                                'exists',
                                                'missing'
                                            ]),
                                            value: z.union([
                                                z.string().max(100),
                                                z.number(),
                                                z.boolean(),
                                                z.object({
                                                    $date: z.enum([
                                                        'today',
                                                        'weekStart',
                                                        'monthStart'
                                                    ]),
                                                    days: z.int().gte(-366).lte(366).optional()
                                                })
                                            ]).nullish()
                                        })).max(5).optional(),
                                        divideBy: z.number().gt(0).optional()
                                    })])).min(2).max(4)
                            }),
                            z.object({
                                from: z.string().max(120),
                                agg: z.enum([
                                    'count',
                                    'sum',
                                    'avg',
                                    'min',
                                    'max'
                                ]).optional(),
                                field: z.string().max(120).optional(),
                                join: z.object({
                                    from: z.string().max(120),
                                    on: z.string().max(120),
                                    equals: z.string().max(120),
                                    as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                                }).optional(),
                                where: z.array(z.object({
                                    field: z.string().max(120),
                                    op: z.enum([
                                        'eq',
                                        'ne',
                                        'gt',
                                        'gte',
                                        'lt',
                                        'lte',
                                        'contains',
                                        'exists',
                                        'missing'
                                    ]),
                                    value: z.union([
                                        z.string().max(100),
                                        z.number(),
                                        z.boolean(),
                                        z.object({
                                            $date: z.enum([
                                                'today',
                                                'weekStart',
                                                'monthStart'
                                            ]),
                                            days: z.int().gte(-366).lte(366).optional()
                                        })
                                    ]).nullish()
                                })).max(5).optional(),
                                divideBy: z.number().gt(0).optional()
                            })
                        ])).min(2).max(4)
                    }),
                    z.object({
                        from: z.string().max(120),
                        agg: z.enum([
                            'count',
                            'sum',
                            'avg',
                            'min',
                            'max'
                        ]).optional(),
                        field: z.string().max(120).optional(),
                        join: z.object({
                            from: z.string().max(120),
                            on: z.string().max(120),
                            equals: z.string().max(120),
                            as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                        }).optional(),
                        where: z.array(z.object({
                            field: z.string().max(120),
                            op: z.enum([
                                'eq',
                                'ne',
                                'gt',
                                'gte',
                                'lt',
                                'lte',
                                'contains',
                                'exists',
                                'missing'
                            ]),
                            value: z.union([
                                z.string().max(100),
                                z.number(),
                                z.boolean(),
                                z.object({
                                    $date: z.enum([
                                        'today',
                                        'weekStart',
                                        'monthStart'
                                    ]),
                                    days: z.int().gte(-366).lte(366).optional()
                                })
                            ]).nullish()
                        })).max(5).optional(),
                        divideBy: z.number().gt(0).optional()
                    })
                ])
            ])
        }),
        z.object({
            type: z.literal('list'),
            label: z.string().min(1).max(80).optional(),
            from: z.string().max(120),
            join: z.object({
                from: z.string().max(120),
                on: z.string().max(120),
                equals: z.string().max(120),
                as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
            }).optional(),
            title: z.string().min(1).max(200),
            meta: z.string().min(1).max(200).optional(),
            note: z.string().min(1).max(200).optional(),
            where: z.array(z.object({
                field: z.string().max(120),
                op: z.enum([
                    'eq',
                    'ne',
                    'gt',
                    'gte',
                    'lt',
                    'lte',
                    'contains',
                    'exists',
                    'missing'
                ]),
                value: z.union([
                    z.string().max(100),
                    z.number(),
                    z.boolean(),
                    z.object({
                        $date: z.enum([
                            'today',
                            'weekStart',
                            'monthStart'
                        ]),
                        days: z.int().gte(-366).lte(366).optional()
                    })
                ]).nullish()
            })).max(5).optional(),
            sort: z.object({
                by: z.string().max(120),
                desc: z.boolean().optional()
            }).optional(),
            limit: z.int().gte(1).lte(20).optional(),
            empty: z.string().min(1).max(80).optional()
        }),
        z.object({
            type: z.literal('chart'),
            kind: z.enum([
                'bar',
                'line',
                'area',
                'sparkline'
            ]),
            label: z.string().min(1).max(80).optional(),
            from: z.string().max(120),
            join: z.object({
                from: z.string().max(120),
                on: z.string().max(120),
                equals: z.string().max(120),
                as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
            }).optional(),
            name: z.string().max(120),
            field: z.string().max(120).optional(),
            agg: z.enum([
                'count',
                'sum',
                'avg',
                'min',
                'max'
            ]).optional(),
            where: z.array(z.object({
                field: z.string().max(120),
                op: z.enum([
                    'eq',
                    'ne',
                    'gt',
                    'gte',
                    'lt',
                    'lte',
                    'contains',
                    'exists',
                    'missing'
                ]),
                value: z.union([
                    z.string().max(100),
                    z.number(),
                    z.boolean(),
                    z.object({
                        $date: z.enum([
                            'today',
                            'weekStart',
                            'monthStart'
                        ]),
                        days: z.int().gte(-366).lte(366).optional()
                    })
                ]).nullish()
            })).max(5).optional(),
            sort: z.object({
                by: z.string().max(120),
                desc: z.boolean().optional()
            }).optional(),
            limit: z.int().gte(1).lte(31).optional(),
            divideBy: z.number().gt(0).optional(),
            unit: z.string().max(12).optional(),
            empty: z.string().min(1).max(80).optional()
        }),
        z.object({
            type: z.literal('text'),
            text: z.string().min(1).max(200)
        })
    ])).min(1).max(6)
});

export const zHomeBuiltWidgetInput = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    title: z.string().min(1).max(80),
    everyMinutes: z.int().gte(5).lte(1440),
    sources: z.array(z.object({
        as: z.string().regex(/^[a-z][a-z0-9_]{0,20}$/),
        tool: z.string().min(1).max(100),
        input: z.record(z.string(), zSchema1)
    })).min(1).max(4),
    blocks: z.array(z.union([
        z.object({
            type: z.literal('number'),
            label: z.string().min(1).max(80),
            value: z.union([
                z.object({
                    op: z.enum([
                        'add',
                        'subtract',
                        'multiply',
                        'divide',
                        'percent'
                    ]),
                    of: z.array(z.union([
                        z.number(),
                        z.object({
                            op: z.enum([
                                'add',
                                'subtract',
                                'multiply',
                                'divide',
                                'percent'
                            ]),
                            of: z.array(z.union([z.number(), z.object({
                                    from: z.string().max(120),
                                    agg: z.enum([
                                        'count',
                                        'sum',
                                        'avg',
                                        'min',
                                        'max'
                                    ]).optional(),
                                    field: z.string().max(120).optional(),
                                    join: z.object({
                                        from: z.string().max(120),
                                        on: z.string().max(120),
                                        equals: z.string().max(120),
                                        as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                                    }).optional(),
                                    where: z.array(z.object({
                                        field: z.string().max(120),
                                        op: z.enum([
                                            'eq',
                                            'ne',
                                            'gt',
                                            'gte',
                                            'lt',
                                            'lte',
                                            'contains',
                                            'exists',
                                            'missing'
                                        ]),
                                        value: z.union([
                                            z.string().max(100),
                                            z.number(),
                                            z.boolean(),
                                            z.object({
                                                $date: z.enum([
                                                    'today',
                                                    'weekStart',
                                                    'monthStart'
                                                ]),
                                                days: z.int().gte(-366).lte(366).optional()
                                            })
                                        ]).nullish()
                                    })).max(5).optional(),
                                    divideBy: z.number().gt(0).optional()
                                })])).min(2).max(4)
                        }),
                        z.object({
                            from: z.string().max(120),
                            agg: z.enum([
                                'count',
                                'sum',
                                'avg',
                                'min',
                                'max'
                            ]).optional(),
                            field: z.string().max(120).optional(),
                            join: z.object({
                                from: z.string().max(120),
                                on: z.string().max(120),
                                equals: z.string().max(120),
                                as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                            }).optional(),
                            where: z.array(z.object({
                                field: z.string().max(120),
                                op: z.enum([
                                    'eq',
                                    'ne',
                                    'gt',
                                    'gte',
                                    'lt',
                                    'lte',
                                    'contains',
                                    'exists',
                                    'missing'
                                ]),
                                value: z.union([
                                    z.string().max(100),
                                    z.number(),
                                    z.boolean(),
                                    z.object({
                                        $date: z.enum([
                                            'today',
                                            'weekStart',
                                            'monthStart'
                                        ]),
                                        days: z.int().gte(-366).lte(366).optional()
                                    })
                                ]).nullish()
                            })).max(5).optional(),
                            divideBy: z.number().gt(0).optional()
                        })
                    ])).min(2).max(4)
                }),
                z.object({
                    from: z.string().max(120),
                    agg: z.enum([
                        'count',
                        'sum',
                        'avg',
                        'min',
                        'max'
                    ]).optional(),
                    field: z.string().max(120).optional(),
                    join: z.object({
                        from: z.string().max(120),
                        on: z.string().max(120),
                        equals: z.string().max(120),
                        as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                    }).optional(),
                    where: z.array(z.object({
                        field: z.string().max(120),
                        op: z.enum([
                            'eq',
                            'ne',
                            'gt',
                            'gte',
                            'lt',
                            'lte',
                            'contains',
                            'exists',
                            'missing'
                        ]),
                        value: z.union([
                            z.string().max(100),
                            z.number(),
                            z.boolean(),
                            z.object({
                                $date: z.enum([
                                    'today',
                                    'weekStart',
                                    'monthStart'
                                ]),
                                days: z.int().gte(-366).lte(366).optional()
                            })
                        ]).nullish()
                    })).max(5).optional(),
                    divideBy: z.number().gt(0).optional()
                })
            ]),
            unit: z.string().max(12).optional()
        }),
        z.object({
            type: z.literal('progress'),
            label: z.string().min(1).max(80),
            value: z.union([
                z.object({
                    op: z.enum([
                        'add',
                        'subtract',
                        'multiply',
                        'divide',
                        'percent'
                    ]),
                    of: z.array(z.union([
                        z.number(),
                        z.object({
                            op: z.enum([
                                'add',
                                'subtract',
                                'multiply',
                                'divide',
                                'percent'
                            ]),
                            of: z.array(z.union([z.number(), z.object({
                                    from: z.string().max(120),
                                    agg: z.enum([
                                        'count',
                                        'sum',
                                        'avg',
                                        'min',
                                        'max'
                                    ]).optional(),
                                    field: z.string().max(120).optional(),
                                    join: z.object({
                                        from: z.string().max(120),
                                        on: z.string().max(120),
                                        equals: z.string().max(120),
                                        as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                                    }).optional(),
                                    where: z.array(z.object({
                                        field: z.string().max(120),
                                        op: z.enum([
                                            'eq',
                                            'ne',
                                            'gt',
                                            'gte',
                                            'lt',
                                            'lte',
                                            'contains',
                                            'exists',
                                            'missing'
                                        ]),
                                        value: z.union([
                                            z.string().max(100),
                                            z.number(),
                                            z.boolean(),
                                            z.object({
                                                $date: z.enum([
                                                    'today',
                                                    'weekStart',
                                                    'monthStart'
                                                ]),
                                                days: z.int().gte(-366).lte(366).optional()
                                            })
                                        ]).nullish()
                                    })).max(5).optional(),
                                    divideBy: z.number().gt(0).optional()
                                })])).min(2).max(4)
                        }),
                        z.object({
                            from: z.string().max(120),
                            agg: z.enum([
                                'count',
                                'sum',
                                'avg',
                                'min',
                                'max'
                            ]).optional(),
                            field: z.string().max(120).optional(),
                            join: z.object({
                                from: z.string().max(120),
                                on: z.string().max(120),
                                equals: z.string().max(120),
                                as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                            }).optional(),
                            where: z.array(z.object({
                                field: z.string().max(120),
                                op: z.enum([
                                    'eq',
                                    'ne',
                                    'gt',
                                    'gte',
                                    'lt',
                                    'lte',
                                    'contains',
                                    'exists',
                                    'missing'
                                ]),
                                value: z.union([
                                    z.string().max(100),
                                    z.number(),
                                    z.boolean(),
                                    z.object({
                                        $date: z.enum([
                                            'today',
                                            'weekStart',
                                            'monthStart'
                                        ]),
                                        days: z.int().gte(-366).lte(366).optional()
                                    })
                                ]).nullish()
                            })).max(5).optional(),
                            divideBy: z.number().gt(0).optional()
                        })
                    ])).min(2).max(4)
                }),
                z.object({
                    from: z.string().max(120),
                    agg: z.enum([
                        'count',
                        'sum',
                        'avg',
                        'min',
                        'max'
                    ]).optional(),
                    field: z.string().max(120).optional(),
                    join: z.object({
                        from: z.string().max(120),
                        on: z.string().max(120),
                        equals: z.string().max(120),
                        as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                    }).optional(),
                    where: z.array(z.object({
                        field: z.string().max(120),
                        op: z.enum([
                            'eq',
                            'ne',
                            'gt',
                            'gte',
                            'lt',
                            'lte',
                            'contains',
                            'exists',
                            'missing'
                        ]),
                        value: z.union([
                            z.string().max(100),
                            z.number(),
                            z.boolean(),
                            z.object({
                                $date: z.enum([
                                    'today',
                                    'weekStart',
                                    'monthStart'
                                ]),
                                days: z.int().gte(-366).lte(366).optional()
                            })
                        ]).nullish()
                    })).max(5).optional(),
                    divideBy: z.number().gt(0).optional()
                })
            ]),
            max: z.union([
                z.number().gt(0),
                z.union([
                    z.object({
                        op: z.enum([
                            'add',
                            'subtract',
                            'multiply',
                            'divide',
                            'percent'
                        ]),
                        of: z.array(z.union([
                            z.number(),
                            z.object({
                                op: z.enum([
                                    'add',
                                    'subtract',
                                    'multiply',
                                    'divide',
                                    'percent'
                                ]),
                                of: z.array(z.union([z.number(), z.object({
                                        from: z.string().max(120),
                                        agg: z.enum([
                                            'count',
                                            'sum',
                                            'avg',
                                            'min',
                                            'max'
                                        ]).optional(),
                                        field: z.string().max(120).optional(),
                                        join: z.object({
                                            from: z.string().max(120),
                                            on: z.string().max(120),
                                            equals: z.string().max(120),
                                            as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                                        }).optional(),
                                        where: z.array(z.object({
                                            field: z.string().max(120),
                                            op: z.enum([
                                                'eq',
                                                'ne',
                                                'gt',
                                                'gte',
                                                'lt',
                                                'lte',
                                                'contains',
                                                'exists',
                                                'missing'
                                            ]),
                                            value: z.union([
                                                z.string().max(100),
                                                z.number(),
                                                z.boolean(),
                                                z.object({
                                                    $date: z.enum([
                                                        'today',
                                                        'weekStart',
                                                        'monthStart'
                                                    ]),
                                                    days: z.int().gte(-366).lte(366).optional()
                                                })
                                            ]).nullish()
                                        })).max(5).optional(),
                                        divideBy: z.number().gt(0).optional()
                                    })])).min(2).max(4)
                            }),
                            z.object({
                                from: z.string().max(120),
                                agg: z.enum([
                                    'count',
                                    'sum',
                                    'avg',
                                    'min',
                                    'max'
                                ]).optional(),
                                field: z.string().max(120).optional(),
                                join: z.object({
                                    from: z.string().max(120),
                                    on: z.string().max(120),
                                    equals: z.string().max(120),
                                    as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                                }).optional(),
                                where: z.array(z.object({
                                    field: z.string().max(120),
                                    op: z.enum([
                                        'eq',
                                        'ne',
                                        'gt',
                                        'gte',
                                        'lt',
                                        'lte',
                                        'contains',
                                        'exists',
                                        'missing'
                                    ]),
                                    value: z.union([
                                        z.string().max(100),
                                        z.number(),
                                        z.boolean(),
                                        z.object({
                                            $date: z.enum([
                                                'today',
                                                'weekStart',
                                                'monthStart'
                                            ]),
                                            days: z.int().gte(-366).lte(366).optional()
                                        })
                                    ]).nullish()
                                })).max(5).optional(),
                                divideBy: z.number().gt(0).optional()
                            })
                        ])).min(2).max(4)
                    }),
                    z.object({
                        from: z.string().max(120),
                        agg: z.enum([
                            'count',
                            'sum',
                            'avg',
                            'min',
                            'max'
                        ]).optional(),
                        field: z.string().max(120).optional(),
                        join: z.object({
                            from: z.string().max(120),
                            on: z.string().max(120),
                            equals: z.string().max(120),
                            as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
                        }).optional(),
                        where: z.array(z.object({
                            field: z.string().max(120),
                            op: z.enum([
                                'eq',
                                'ne',
                                'gt',
                                'gte',
                                'lt',
                                'lte',
                                'contains',
                                'exists',
                                'missing'
                            ]),
                            value: z.union([
                                z.string().max(100),
                                z.number(),
                                z.boolean(),
                                z.object({
                                    $date: z.enum([
                                        'today',
                                        'weekStart',
                                        'monthStart'
                                    ]),
                                    days: z.int().gte(-366).lte(366).optional()
                                })
                            ]).nullish()
                        })).max(5).optional(),
                        divideBy: z.number().gt(0).optional()
                    })
                ])
            ])
        }),
        z.object({
            type: z.literal('list'),
            label: z.string().min(1).max(80).optional(),
            from: z.string().max(120),
            join: z.object({
                from: z.string().max(120),
                on: z.string().max(120),
                equals: z.string().max(120),
                as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
            }).optional(),
            title: z.string().min(1).max(200),
            meta: z.string().min(1).max(200).optional(),
            note: z.string().min(1).max(200).optional(),
            where: z.array(z.object({
                field: z.string().max(120),
                op: z.enum([
                    'eq',
                    'ne',
                    'gt',
                    'gte',
                    'lt',
                    'lte',
                    'contains',
                    'exists',
                    'missing'
                ]),
                value: z.union([
                    z.string().max(100),
                    z.number(),
                    z.boolean(),
                    z.object({
                        $date: z.enum([
                            'today',
                            'weekStart',
                            'monthStart'
                        ]),
                        days: z.int().gte(-366).lte(366).optional()
                    })
                ]).nullish()
            })).max(5).optional(),
            sort: z.object({
                by: z.string().max(120),
                desc: z.boolean().optional()
            }).optional(),
            limit: z.int().gte(1).lte(20).optional(),
            empty: z.string().min(1).max(80).optional()
        }),
        z.object({
            type: z.literal('chart'),
            kind: z.enum([
                'bar',
                'line',
                'area',
                'sparkline'
            ]),
            label: z.string().min(1).max(80).optional(),
            from: z.string().max(120),
            join: z.object({
                from: z.string().max(120),
                on: z.string().max(120),
                equals: z.string().max(120),
                as: z.string().max(120).regex(/^[a-z][a-z0-9_]{0,20}$/)
            }).optional(),
            name: z.string().max(120),
            field: z.string().max(120).optional(),
            agg: z.enum([
                'count',
                'sum',
                'avg',
                'min',
                'max'
            ]).optional(),
            where: z.array(z.object({
                field: z.string().max(120),
                op: z.enum([
                    'eq',
                    'ne',
                    'gt',
                    'gte',
                    'lt',
                    'lte',
                    'contains',
                    'exists',
                    'missing'
                ]),
                value: z.union([
                    z.string().max(100),
                    z.number(),
                    z.boolean(),
                    z.object({
                        $date: z.enum([
                            'today',
                            'weekStart',
                            'monthStart'
                        ]),
                        days: z.int().gte(-366).lte(366).optional()
                    })
                ]).nullish()
            })).max(5).optional(),
            sort: z.object({
                by: z.string().max(120),
                desc: z.boolean().optional()
            }).optional(),
            limit: z.int().gte(1).lte(31).optional(),
            divideBy: z.number().gt(0).optional(),
            unit: z.string().max(12).optional(),
            empty: z.string().min(1).max(80).optional()
        }),
        z.object({
            type: z.literal('text'),
            text: z.string().min(1).max(200)
        })
    ])).min(1).max(6)
});

export const zHomeCoreWidgetId = z.enum([
    'hero',
    'budget',
    'drafts',
    'ribbon',
    'metrics',
    'spending',
    'modules',
    'byModules',
    'today',
    'activity'
]);

export const zHomeOwnWidget = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    view: z.string().regex(/^[a-z][a-z0-9-]{0,30}\.[A-Za-z0-9._-]{1,80}$/),
    params: z.record(z.string(), zSchema0),
    title: z.string().min(1).max(80)
});

export const zHomeOwnWidgetInput = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    view: z.string().regex(/^[a-z][a-z0-9-]{0,30}\.[A-Za-z0-9._-]{1,80}$/),
    params: z.record(z.string(), zSchema0),
    title: z.string().min(1).max(80)
});

export const zHomeOwnWidgetView = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    view: z.string().regex(/^[a-z][a-z0-9-]{0,30}\.[A-Za-z0-9._-]{1,80}$/),
    params: z.record(z.string(), zSchema0),
    title: z.string().min(1).max(80),
    module: z.string().nullable(),
    fields: z.array(z.object({
        name: z.string().min(1),
        label: z.string().min(1),
        kind: z.enum([
            'text',
            'textarea',
            'number',
            'boolean',
            'select',
            'date',
            'time',
            'datetime',
            'tags'
        ]),
        value: z.union([
            z.string(),
            z.number(),
            z.boolean(),
            z.array(z.string())
        ]).optional(),
        required: z.boolean().optional(),
        nullable: z.boolean().optional(),
        options: z.array(z.object({
            value: z.string(),
            label: z.string()
        })).optional(),
        hint: z.string().optional()
    }))
});

export const zHomePageAllowBody = z.object({
    versionId: z.uuid(),
    digest: z.string().max(128)
});

export const zHomePageRequest = z.object({
    as: z.string(),
    tool: z.string(),
    module: z.string().nullable(),
    input: z.record(z.string(), z.unknown()),
    unavailable: z.boolean()
});

export const zHomePageStatus = z.object({
    widgetId: z.string(),
    artifactId: z.uuid(),
    title: z.string(),
    page: z.object({
        versionId: z.uuid(),
        version: z.int().gte(-9007199254740991).lte(9007199254740991),
        html: z.string()
    }).nullable(),
    requests: z.array(zHomePageRequest),
    digest: z.string(),
    access: z.enum([
        'none',
        'needed',
        'granted'
    ]),
    changed: z.boolean()
});

export const zHomePageWidget = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    artifactId: z.uuid(),
    title: z.string().min(1).max(80),
    sources: z.array(z.object({
        as: z.string().regex(/^[a-z][a-z0-9_]{0,20}$/),
        tool: z.string().min(1).max(100),
        input: z.record(z.string(), zSchema1)
    })).max(4)
});

export const zHomePageWidgetInput = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    artifactId: z.uuid(),
    title: z.string().min(1).max(80),
    sources: z.array(z.object({
        as: z.string().regex(/^[a-z][a-z0-9_]{0,20}$/),
        tool: z.string().min(1).max(100),
        input: z.record(z.string(), zSchema1)
    })).max(4)
});

export const zHomePinBody = z.object({
    toolCallId: z.uuid()
});

export const zHomePinPageBody = z.object({
    artifactId: z.uuid()
});

export const zHomePlacement = z.object({
    id: z.union([
        z.enum([
            'hero',
            'budget',
            'drafts',
            'ribbon',
            'metrics',
            'spending',
            'modules',
            'byModules',
            'today',
            'activity'
        ]),
        z.string().regex(/^[a-z][a-z0-9-]{1,30}:[A-Za-z][A-Za-z0-9._-]{0,80}$/),
        z.string().regex(/^own\.[0-9a-f-]{36}$/)
    ]),
    w: z.int().gte(1).lte(4),
    h: z.int().gte(0).lte(4)
});

export const zHomeChange = z.object({
    wide: z.array(zHomePlacement).max(60).nullish(),
    phone: z.array(zHomePlacement).max(60).nullish(),
    own: z.array(zHomeOwnWidget).max(40).optional(),
    built: z.array(zHomeBuiltWidget).max(20).optional(),
    pages: z.array(zHomePageWidget).max(12).optional()
});

export const zHomePlacementInput = z.object({
    id: z.union([
        z.enum([
            'hero',
            'budget',
            'drafts',
            'ribbon',
            'metrics',
            'spending',
            'modules',
            'byModules',
            'today',
            'activity'
        ]),
        z.string().regex(/^[a-z][a-z0-9-]{1,30}:[A-Za-z][A-Za-z0-9._-]{0,80}$/),
        z.string().regex(/^own\.[0-9a-f-]{36}$/)
    ]),
    w: z.int().gte(1).lte(4),
    h: z.int().gte(0).lte(4)
});

export const zHomeChangeInput = z.object({
    wide: z.array(zHomePlacementInput).max(60).nullish(),
    phone: z.array(zHomePlacementInput).max(60).nullish(),
    own: z.array(zHomeOwnWidgetInput).max(40).optional(),
    built: z.array(zHomeBuiltWidgetInput).max(20).optional(),
    pages: z.array(zHomePageWidgetInput).max(12).optional()
});

export const zHomeSize = z.object({
    w: z.int().gte(-9007199254740991).lte(9007199254740991),
    h: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zHomeCoreWidget = z.object({
    id: zHomeCoreWidgetId,
    wide: zHomeSize,
    phone: zHomeSize
});

export const zHomeBoard = z.object({
    wide: z.array(zHomePlacement).max(60),
    phone: z.array(zHomePlacement).max(60),
    standard: z.object({
        wide: z.boolean(),
        phone: z.boolean()
    }),
    own: z.array(zHomeOwnWidgetView),
    built: z.array(zHomeBuiltWidget),
    pages: z.array(zHomePageWidget),
    core: z.array(zHomeCoreWidget)
});

export const zHomeEdited = z.object({
    previous: zHomeChange,
    board: zHomeBoard
});

export const zHomePinned = z.object({
    widgetId: z.string(),
    title: z.string(),
    alreadyThere: z.boolean(),
    previous: zHomeChange,
    board: zHomeBoard
});

export const zHomeWidgetEdit = z.object({
    title: z.string().min(1).max(80).optional(),
    params: z.record(z.string(), zSchema0).optional(),
    everyMinutes: z.int().gte(5).lte(1440).optional()
});

export const zHomeWidgetNode = z.object({
    node: z.record(z.string(), z.unknown())
});

export const zHomeWidgetProblem = z.object({
    code: z.enum([
        'HOME_WIDGET_SOURCE_UNAVAILABLE',
        'HOME_WIDGET_SOURCE_FAILED',
        'AI_REFUSED_IN_WIDGET',
        'HOME_WIDGET_TOO_SLOW',
        'HOME_WIDGET_DATA_MISMATCH',
        'HOME_WIDGET_DATA_TOO_LARGE'
    ]),
    params: z.record(z.string(), z.string())
});

export const zHomePageData = z.object({
    data: z.record(z.string(), z.unknown()).nullable(),
    problem: zHomeWidgetProblem.nullable(),
    computedAt: z.iso.datetime(),
    floorSeconds: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zHomeWidgetData = z.object({
    node: z.record(z.string(), z.unknown()).nullable(),
    problem: zHomeWidgetProblem.nullable(),
    computedAt: z.iso.datetime(),
    floorSeconds: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zHubRelease = z.object({
    version: z.string(),
    name: z.string().nullable(),
    notes: z.string(),
    url: z.string(),
    publishedAt: z.iso.datetime().nullable(),
    prerelease: z.boolean()
});

export const zAboutHub = z.object({
    version: z.string(),
    repository: z.string(),
    update: z.object({
        state: z.enum([
            'current',
            'available',
            'unknown',
            'off'
        ]),
        latest: zHubRelease.nullable(),
        checkedAt: z.iso.datetime().nullable()
    }),
    releases: z.array(zHubRelease)
});

export const zImportedSettings = z.object({
    written: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zImportSettingsArchive = z.object({
    archive: z.string().min(1).max(12582912),
    sourceKey: z.string().min(1).max(128).optional()
});

export const zInstallModulePackage = z.object({
    archiveBase64: z.string().min(1).max(34952542),
    confirmUnsigned: z.boolean().optional().default(false),
    confirmPermissions: z.boolean().optional().default(false)
});

export const zInstallModuleSource = z.object({
    sha256: z.string().length(64)
});

export const zInstallSkillRequest = z.object({
    source: z.union([
        z.object({
            kind: z.literal('catalog'),
            catalog: z.enum([
                'anthropics',
                'huggingface',
                'vercel'
            ]),
            name: z.string().max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        }),
        z.object({
            kind: z.literal('url'),
            url: z.url().max(500)
        }),
        z.object({
            kind: z.literal('upload'),
            filename: z.string().min(1).max(200),
            content: z.string().max(14000000)
        })
    ])
});

export const zInvitationBody = z.object({
    initData: z.string().min(1)
});

export const zInvitationCheck = z.object({
    state: z.enum(['open', 'dead'])
});

export const zInvite = z.object({
    id: z.uuid(),
    label: z.string(),
    profileName: z.string().nullable(),
    prefix: z.string(),
    maxUses: z.int().gte(-9007199254740991).lte(9007199254740991),
    uses: z.int().gte(-9007199254740991).lte(9007199254740991),
    state: z.enum([
        'active',
        'used',
        'expired',
        'revoked'
    ]),
    expiresAt: z.iso.datetime(),
    createdAt: z.iso.datetime()
});

export const zCreatedInvite = z.object({
    invite: zInvite,
    botLink: z.string(),
    miniAppLink: z.string().nullable()
});

export const zInviteList = z.object({
    items: z.array(zInvite)
});

export const zJob = z.object({
    id: z.uuid(),
    title: z.string(),
    instruction: z.string(),
    adjustments: z.string(),
    rrule: z.string(),
    time: z.string(),
    timeZone: z.string(),
    skipHolidays: z.boolean(),
    modelRole: z.enum(['chat', 'fast']),
    sources: z.array(z.string()).max(20),
    delivery: z.enum(['main', 'chat']),
    format: z.enum([
        'auto',
        'digest',
        'text',
        'file'
    ]),
    chatId: z.uuid().nullable(),
    status: z.enum(['active', 'paused']),
    pauseReason: z.string().nullable(),
    pausedUntil: z.iso.date().nullable(),
    runBudgetRub: z.number().nullable(),
    monthBudgetRub: z.number().nullable(),
    monthSpentRub: z.number(),
    consecutiveFailures: z.int().gte(-9007199254740991).lte(9007199254740991),
    nextRunAt: z.iso.datetime().nullable(),
    lastRun: z.object({
        id: z.uuid(),
        status: z.enum([
            'queued',
            'running',
            'completed',
            'failed',
            'stopped',
            'skipped'
        ]),
        reason: z.string().nullable(),
        at: z.iso.datetime()
    }).nullable(),
    createdAt: z.iso.datetime()
});

export const zJobFeedback = z.object({
    kind: z.enum(['less', 'more']),
    note: z.string().min(1).max(500).optional(),
    jobRunId: z.uuid().optional()
});

export const zJobList = z.object({
    jobs: z.array(zJob)
});

export const zJobRun = z.object({
    id: z.uuid(),
    jobId: z.uuid(),
    trigger: z.enum(['schedule', 'manual']),
    status: z.enum([
        'queued',
        'running',
        'completed',
        'failed',
        'stopped',
        'skipped'
    ]),
    reason: z.string().nullable(),
    steps: z.int().gte(-9007199254740991).lte(9007199254740991),
    promptTokens: z.int().gte(-9007199254740991).lte(9007199254740991),
    completionTokens: z.int().gte(-9007199254740991).lte(9007199254740991),
    costRub: z.number().nullable(),
    costUsd: z.number().nullable(),
    errorCode: z.string().nullable(),
    errorDetail: z.string().nullable(),
    result: z.string(),
    drafts: z.int().gte(-9007199254740991).lte(9007199254740991),
    scheduledFor: z.iso.datetime().nullable(),
    startedAt: z.iso.datetime().nullable(),
    finishedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime()
});

export const zJobRunDetail = z.object({
    id: z.uuid(),
    jobId: z.uuid(),
    trigger: z.enum(['schedule', 'manual']),
    status: z.enum([
        'queued',
        'running',
        'completed',
        'failed',
        'stopped',
        'skipped'
    ]),
    reason: z.string().nullable(),
    steps: z.int().gte(-9007199254740991).lte(9007199254740991),
    promptTokens: z.int().gte(-9007199254740991).lte(9007199254740991),
    completionTokens: z.int().gte(-9007199254740991).lte(9007199254740991),
    costRub: z.number().nullable(),
    costUsd: z.number().nullable(),
    errorCode: z.string().nullable(),
    errorDetail: z.string().nullable(),
    result: z.string(),
    drafts: z.int().gte(-9007199254740991).lte(9007199254740991),
    scheduledFor: z.iso.datetime().nullable(),
    startedAt: z.iso.datetime().nullable(),
    finishedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    conversationId: z.uuid().nullable(),
    toolCalls: z.array(z.object({
        id: z.uuid(),
        name: z.string(),
        title: z.string(),
        kind: z.string(),
        status: z.string(),
        outputText: z.string()
    }))
});

export const zJobRunList = z.object({
    runs: z.array(zJobRun)
});

export const zJobTemplateList = z.object({
    templates: z.array(z.object({
        key: z.enum([
            'weekly-review',
            'source-digest',
            'page-watch',
            'rate-watch'
        ]),
        title: z.string(),
        instruction: z.string(),
        rrule: z.string().min(1).max(200),
        time: z.string(),
        modelRole: z.enum(['chat', 'fast']),
        format: z.enum([
            'auto',
            'digest',
            'text',
            'file'
        ])
    }))
});

export const zLinkKind = z.object({
    type: z.string(),
    module: z.object({
        slug: z.string(),
        name: z.object({
            ru: z.string(),
            en: z.string()
        })
    }),
    tile: z.object({
        color: z.string(),
        icon: z.string()
    }),
    title: z.object({
        ru: z.string(),
        en: z.string()
    }),
    icon: z.string()
});

export const zLinkCandidates = z.object({
    groups: z.array(z.object({
        kind: zLinkKind,
        records: z.array(z.object({
            type: z.string(),
            id: z.string(),
            title: z.string(),
            subtitle: z.string().optional(),
            muted: z.boolean(),
            path: z.string().nullable()
        }))
    })),
    failed: z.array(zLinkKind)
});

export const zLinkedRecord = z.union([
    z.object({
        type: z.string(),
        id: z.string(),
        title: z.string(),
        subtitle: z.string().optional(),
        muted: z.boolean(),
        path: z.string().nullable(),
        state: z.literal('ok'),
        linkId: z.uuid(),
        kind: zLinkKind
    }),
    z.object({
        linkId: z.uuid(),
        type: z.string(),
        id: z.string(),
        state: z.literal('gone'),
        kind: zLinkKind
    }),
    z.object({
        linkId: z.uuid(),
        type: z.string(),
        id: z.string(),
        state: z.literal('unavailable')
    })
]);

export const zLogEntry = z.object({
    id: z.uuid(),
    level: z.enum(['warn', 'error']),
    process: z.string(),
    context: z.string().nullable(),
    moduleId: z.string().nullable(),
    requestId: z.string().nullable(),
    runId: z.string().nullable(),
    hidden: z.boolean(),
    message: z.string(),
    stack: z.string().nullable(),
    createdAt: z.iso.datetime()
});

export const zLoginChallenge = z.object({
    id: z.uuid(),
    code: z.string(),
    secret: z.string(),
    expiresAt: z.iso.datetime(),
    link: z.string().nullable()
});

export const zLoginChallengeStatus = z.object({
    status: z.enum([
        'pending',
        'opened',
        'confirmed'
    ])
});

export const zLogList = z.object({
    entries: z.array(zLogEntry),
    nextCursor: z.uuid().nullable()
});

export const zMainConversation = z.object({
    id: z.uuid()
});

export const zManagedAccountSpend = z.object({
    recentRub: z.number(),
    totalRub: z.number(),
    unpricedCalls: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zManagedAccountVolume = z.object({
    chats: z.int().gte(-9007199254740991).lte(9007199254740991),
    messages: z.int().gte(-9007199254740991).lte(9007199254740991),
    files: z.int().gte(-9007199254740991).lte(9007199254740991),
    storageBytes: z.int().gte(-9007199254740991).lte(9007199254740991),
    jobs: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zMcpAuthorization = z.object({
    url: z.string().nullable()
});

export const zMcpRegistryPage = z.object({
    servers: z.array(z.object({
        name: z.string(),
        title: z.string(),
        description: z.string(),
        version: z.string(),
        remote: z.object({
            transport: z.enum(['http', 'sse']),
            url: z.string(),
            fields: z.array(z.object({
                name: z.string(),
                description: z.string(),
                required: z.boolean(),
                secret: z.boolean(),
                target: z.enum([
                    'header',
                    'env',
                    'arg'
                ])
            }))
        }).nullable(),
        local: z.object({
            runtime: z.enum(['npm', 'pypi']),
            identifier: z.string(),
            version: z.string(),
            fields: z.array(z.object({
                name: z.string(),
                description: z.string(),
                required: z.boolean(),
                secret: z.boolean(),
                target: z.enum([
                    'header',
                    'env',
                    'arg'
                ])
            }))
        }).nullable(),
        other: z.array(z.string())
    })),
    nextCursor: z.string().nullable()
});

export const zMcpServer = z.object({
    id: z.uuid(),
    key: z.string(),
    title: z.string(),
    description: z.string(),
    transport: z.enum([
        'http',
        'sse',
        'stdio'
    ]),
    address: z.string(),
    registryName: z.string().nullable(),
    version: z.string().nullable(),
    enabled: z.boolean(),
    askBeforeWrite: z.boolean(),
    status: z.enum([
        'new',
        'ready',
        'error',
        'needs_keys',
        'needs_auth'
    ]),
    lastError: z.string().nullable(),
    checkedAt: z.iso.datetime().nullable(),
    checking: z.boolean(),
    problem: z.object({
        code: z.string(),
        params: z.record(z.string(), z.union([
            z.string(),
            z.number(),
            z.boolean()
        ])).optional()
    }).nullable(),
    authorized: z.boolean(),
    fields: z.array(z.object({
        name: z.string(),
        description: z.string(),
        required: z.boolean(),
        secret: z.boolean(),
        target: z.enum([
            'header',
            'env',
            'arg'
        ]),
        filled: z.boolean(),
        value: z.string().nullable()
    })),
    tools: z.array(z.object({
        name: z.string(),
        exposed: z.string(),
        description: z.string(),
        kind: z.enum([
            'read',
            'write',
            'destructive'
        ])
    }))
});

export const zExtensionList = z.object({
    skills: z.array(zAgentSkill),
    servers: z.array(zMcpServer)
});

export const zMemoryChange = z.object({
    path: z.string(),
    state: z.enum(['done', 'proposed']),
    before: z.string(),
    after: z.string(),
    exists: z.boolean()
});

export const zMemoryFile = z.object({
    path: z.string(),
    content: z.string(),
    alwaysInContext: z.boolean(),
    updatedAt: z.iso.datetime(),
    versions: z.array(z.object({
        id: z.uuid(),
        content: z.string(),
        source: z.string(),
        createdAt: z.iso.datetime()
    }))
});

export const zMemoryFileInfo = z.object({
    path: z.string(),
    summary: z.string(),
    alwaysInContext: z.boolean(),
    size: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zMemoryFileList = z.object({
    files: z.array(zMemoryFileInfo)
});

export const zMemoryRestore = z.object({
    path: z.string().max(120).regex(/^[a-z0-9][a-z0-9 _-]*(\/[a-z0-9][a-z0-9 _-]*){0,2}\.md$/),
    versionId: z.uuid()
});

export const zMemoryWrite = z.object({
    path: z.string().max(120).regex(/^[a-z0-9][a-z0-9 _-]*(\/[a-z0-9][a-z0-9 _-]*){0,2}\.md$/),
    content: z.string().max(20000),
    alwaysInContext: z.boolean().optional()
});

export const zMiniAppSignInBody = z.object({
    initData: z.string().min(1)
});

export const zMobileNavigation = z.object({
    tabs: z.array(z.union([z.enum([
            'home',
            'chat',
            'chats',
            'today',
            'calendar',
            'notifications',
            'artifacts',
            'memory',
            'settings'
        ]), z.string().max(160).regex(/^(?:module|section):[a-z][a-z0-9-]{0,62}(?:\/[a-zA-Z0-9_-]+)*$/)])).min(1).max(5).nullable(),
    showLabels: z.boolean(),
    start: z.union([
        z.enum([
            'home',
            'chat',
            'chats',
            'today',
            'calendar',
            'notifications',
            'artifacts',
            'memory',
            'settings'
        ]),
        z.string().max(160).regex(/^(?:module|section):[a-z][a-z0-9-]{0,62}(?:\/[a-zA-Z0-9_-]+)*$/)
    ]).nullable()
});

export const zMobileNavigationInput = z.object({
    tabs: z.array(z.union([z.enum([
            'home',
            'chat',
            'chats',
            'today',
            'calendar',
            'notifications',
            'artifacts',
            'memory',
            'settings'
        ]), z.string().max(160).regex(/^(?:module|section):[a-z][a-z0-9-]{0,62}(?:\/[a-zA-Z0-9_-]+)*$/)])).min(1).max(5).nullable(),
    showLabels: z.boolean().optional(),
    start: z.union([
        z.enum([
            'home',
            'chat',
            'chats',
            'today',
            'calendar',
            'notifications',
            'artifacts',
            'memory',
            'settings'
        ]),
        z.string().max(160).regex(/^(?:module|section):[a-z][a-z0-9-]{0,62}(?:\/[a-zA-Z0-9_-]+)*$/)
    ]).nullish()
});

export const zModelChoice = z.object({
    providerId: z.uuid(),
    model: z.string().min(1).max(200)
});

export const zConversationProject = z.object({
    id: z.uuid(),
    title: z.string(),
    model: zModelChoice.nullable()
});

export const zModelChoiceInput = z.object({
    providerId: z.uuid(),
    model: z.string().min(1).max(200)
});

export const zModuleAction = z.object({
    module: z.string().min(1),
    tool: z.string().min(1),
    input: z.record(z.string(), zSchema0)
});

export const zModuleCatalog = z.object({
    enabled: z.boolean(),
    failed: z.boolean(),
    modules: z.array(zCatalogModule),
    pulled: z.array(z.object({
        moduleId: z.string().min(1),
        reason: z.object({
            ru: z.string().min(1),
            en: z.string().min(1)
        })
    }))
});

export const zModuleCommand = z.object({
    command: z.string(),
    module: z.object({
        slug: z.string(),
        name: z.object({
            ru: z.string(),
            en: z.string()
        }),
        tile: z.object({
            color: z.string(),
            icon: z.string()
        })
    }),
    description: z.object({
        ru: z.string(),
        en: z.string()
    })
});

export const zModuleCommandList = z.object({
    commands: z.array(zModuleCommand)
});

export const zModuleCommandRun = z.object({
    command: z.string().regex(/^[a-z0-9_]{1,64}$/),
    args: z.string().max(2000)
});

export const zModuleCounters = z.object({
    counters: z.array(z.object({
        slug: z.string(),
        count: z.int().gte(-9007199254740991).lte(9007199254740991),
        sections: z.record(z.string(), z.int().gte(-9007199254740991).lte(9007199254740991))
    }))
});

export const zModuleDraft = z.object({
    id: z.uuid(),
    module: z.object({
        slug: z.string(),
        name: z.object({
            ru: z.string(),
            en: z.string()
        }),
        tileColor: z.string()
    }),
    kind: z.enum(['entity', 'tool']),
    name: z.string(),
    title: z.string(),
    status: z.enum([
        'pending',
        'saving',
        'saved',
        'declined',
        'undone'
    ]),
    origin: z.enum(['module', 'screen']),
    payload: z.record(z.string(), zSchema0),
    destructive: z.boolean(),
    rows: z.array(z.object({
        label: z.string(),
        value: z.string()
    })),
    card: z.record(z.string(), z.unknown()).nullable(),
    fields: z.array(z.object({
        name: z.string().min(1),
        label: z.string().min(1),
        kind: z.enum([
            'text',
            'textarea',
            'number',
            'boolean',
            'select',
            'date',
            'time',
            'datetime',
            'tags'
        ]),
        value: z.union([
            z.string(),
            z.number(),
            z.boolean(),
            z.array(z.string())
        ]).optional(),
        required: z.boolean().optional(),
        nullable: z.boolean().optional(),
        options: z.array(z.object({
            value: z.string(),
            label: z.string()
        })).optional(),
        hint: z.string().optional()
    })),
    duplicate: z.boolean(),
    note: z.string().nullable(),
    available: z.boolean(),
    interrupted: z.boolean(),
    error: z.string().nullable(),
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
    undoUntil: z.iso.datetime().nullable()
});

export const zModuleActionResult = z.object({
    outcome: z.enum(['done', 'confirm']),
    result: z.unknown().nullable(),
    draft: zModuleDraft.nullable()
});

export const zModuleCommandResult = z.union([
    z.object({
        outcome: z.literal('unknown')
    }),
    z.object({
        outcome: z.literal('reply'),
        text: z.string()
    }),
    z.object({
        outcome: z.literal('done'),
        draft: zModuleDraft.nullable()
    }),
    z.object({
        outcome: z.literal('confirm'),
        draft: zModuleDraft
    })
]);

export const zModuleDraftCreate = z.object({
    module: z.string().min(1),
    entity: z.string().min(1),
    payload: z.record(z.string(), zSchema0)
});

export const zModuleDraftDecision = z.object({
    approve: z.boolean()
});

export const zModuleDraftList = z.object({
    drafts: z.array(zModuleDraft)
});

export const zModuleDraftUpdate = z.object({
    payload: z.record(z.string(), zSchema0)
});

export const zModuleMessages = z.object({
    locale: z.enum(['ru', 'en']),
    messages: z.record(z.string(), z.string())
});

export const zModulePackage = z.object({
    id: z.uuid(),
    moduleId: z.string(),
    slug: z.string(),
    name: z.object({
        ru: z.string(),
        en: z.string()
    }),
    description: z.object({
        ru: z.string(),
        en: z.string()
    }),
    version: z.string(),
    author: z.string(),
    license: z.string(),
    tile: z.object({
        color: z.string(),
        icon: z.string()
    }),
    trust: z.enum([
        'builtin',
        'trusted',
        'isolated'
    ]),
    status: z.enum([
        'installed',
        'active',
        'disabled',
        'error'
    ]),
    lastError: z.string().nullable(),
    signature: z.enum([
        'signed',
        'unsigned',
        'invalid'
    ]),
    publisherKey: z.string().nullable(),
    official: z.boolean(),
    permissions: z.array(z.object({
        id: z.enum([
            'network',
            'web',
            'secrets',
            'vault',
            'attachments',
            'oauth',
            'ai',
            'aiProvider',
            'scheduler',
            'artifacts',
            'notify',
            'notifyUrgent',
            'events',
            'modules',
            'telegramInbox',
            'memory',
            'calendar',
            'calendarWrite',
            'shares'
        ]),
        items: z.array(z.string()),
        elevated: z.boolean(),
        limit: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
    })),
    grants: z.array(z.object({
        id: z.enum([
            'artifacts',
            'aiProvider',
            'attachments'
        ]),
        hosts: z.array(z.string()),
        grantedAt: z.iso.datetime().nullable()
    })),
    configurable: z.boolean(),
    dependencies: z.record(z.string(), z.string()),
    installedAt: z.iso.datetime(),
    updatedAt: z.iso.datetime()
});

export const zModulePackageList = z.object({
    packages: z.array(zModulePackage)
});

export const zModulePackageReview = z.object({
    moduleId: z.string(),
    name: z.object({
        ru: z.string(),
        en: z.string()
    }),
    version: z.string(),
    description: z.object({
        ru: z.string(),
        en: z.string()
    }),
    sha256: z.string(),
    installedVersion: z.string().nullable(),
    trust: z.enum([
        'builtin',
        'trusted',
        'isolated'
    ]),
    signature: z.enum([
        'signed',
        'unsigned',
        'invalid'
    ]),
    publisherKey: z.string().nullable(),
    official: z.boolean(),
    signatureConcern: z.enum([
        'unsigned',
        'bad_signature',
        'publisher_changed'
    ]).nullable(),
    coreFits: z.boolean(),
    engine: z.string(),
    requires: z.array(z.object({
        moduleId: z.string(),
        range: z.string(),
        optional: z.boolean(),
        installedVersion: z.string().nullable(),
        satisfied: z.boolean()
    })),
    permissions: z.array(z.object({
        id: z.enum([
            'network',
            'web',
            'secrets',
            'vault',
            'attachments',
            'oauth',
            'ai',
            'aiProvider',
            'scheduler',
            'artifacts',
            'notify',
            'notifyUrgent',
            'events',
            'modules',
            'telegramInbox',
            'memory',
            'calendar',
            'calendarWrite',
            'shares'
        ]),
        items: z.array(z.string()),
        elevated: z.boolean(),
        limit: z.int().gte(-9007199254740991).lte(9007199254740991).nullable(),
        added: z.boolean()
    })),
    removed: z.array(z.object({
        id: z.enum([
            'network',
            'web',
            'secrets',
            'vault',
            'attachments',
            'oauth',
            'ai',
            'aiProvider',
            'scheduler',
            'artifacts',
            'notify',
            'notifyUrgent',
            'events',
            'modules',
            'telegramInbox',
            'memory',
            'calendar',
            'calendarWrite',
            'shares'
        ]),
        items: z.array(z.string()),
        elevated: z.boolean(),
        limit: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
    })),
    ownScreens: z.boolean()
});

export const zModuleInstallRequest = z.object({
    id: z.uuid(),
    source: z.enum(['agent', 'cli']),
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
    review: zModulePackageReview
});

export const zModuleInstallRequestList = z.object({
    requests: z.array(zModuleInstallRequest)
});

export const zModulePolicy = z.union([
    z.object({
        mode: z.literal('builtin')
    }),
    z.object({
        mode: z.literal('all')
    }),
    z.object({
        mode: z.literal('chosen'),
        slugs: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).max(200)
    })
]);

export const zModulePolicyInput = z.union([
    z.object({
        mode: z.literal('builtin')
    }),
    z.object({
        mode: z.literal('all')
    }),
    z.object({
        mode: z.literal('chosen'),
        slugs: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).max(200)
    })
]);

export const zModuleSectionNav = z.object({
    title: z.object({
        ru: z.string(),
        en: z.string()
    }),
    icon: z.enum([
        'archive',
        'bank',
        'barbell',
        'bed',
        'bell',
        'bookmark-simple',
        'books',
        'brain',
        'briefcase',
        'calendar',
        'car',
        'chalkboard-teacher',
        'chart-bar',
        'chart-line',
        'chart-pie',
        'check',
        'check-circle',
        'clock',
        'credit-card',
        'currency-circle-dollar',
        'device-mobile',
        'download-simple',
        'file',
        'flag',
        'folder',
        'fork-knife',
        'garage',
        'gas-pump',
        'gauge',
        'gear',
        'graduation-cap',
        'heart',
        'heartbeat',
        'hourglass',
        'house',
        'kanban',
        'lightbulb',
        'list-checks',
        'map-pin',
        'moon',
        'note',
        'notebook',
        'person-simple-run',
        'piggy-bank',
        'plug',
        'pulse',
        'push-pin',
        'receipt',
        'repeat',
        'scales',
        'star',
        'sun',
        'tag',
        'target',
        'ticket',
        'timer',
        'tire',
        'tray',
        'trophy',
        'user-circle',
        'users',
        'wallet',
        'wrench'
    ]),
    order: z.int().gte(-9007199254740991).lte(9007199254740991),
    counter: z.string().optional()
});

export const zModuleSettingsForm = z.object({
    fields: z.array(z.object({
        key: z.string(),
        type: z.enum([
            'string',
            'number',
            'boolean',
            'time',
            'cron',
            'secret',
            'select',
            'multiselect'
        ]),
        label: z.object({
            ru: z.string(),
            en: z.string()
        }),
        scope: z.enum(['user', 'instance']),
        options: z.array(z.object({
            value: z.string(),
            label: z.object({
                ru: z.string(),
                en: z.string()
            })
        })),
        value: z.union([
            z.string(),
            z.number(),
            z.boolean(),
            z.array(z.string())
        ]).nullable(),
        set: z.boolean()
    }))
});

export const zModuleSource = z.object({
    name: z.string(),
    moduleId: z.string(),
    slug: z.string(),
    title: z.object({
        ru: z.string(),
        en: z.string()
    }),
    description: z.object({
        ru: z.string(),
        en: z.string()
    }),
    version: z.string(),
    sha256: z.string(),
    installedVersion: z.string().nullable(),
    current: z.boolean(),
    permissions: z.array(z.object({
        id: z.enum([
            'network',
            'web',
            'secrets',
            'vault',
            'attachments',
            'oauth',
            'ai',
            'aiProvider',
            'scheduler',
            'artifacts',
            'notify',
            'notifyUrgent',
            'events',
            'modules',
            'telegramInbox',
            'memory',
            'calendar',
            'calendarWrite',
            'shares'
        ]),
        items: z.array(z.string()),
        elevated: z.boolean(),
        limit: z.int().gte(-9007199254740991).lte(9007199254740991).nullable(),
        added: z.boolean()
    })),
    removed: z.array(z.object({
        id: z.enum([
            'network',
            'web',
            'secrets',
            'vault',
            'attachments',
            'oauth',
            'ai',
            'aiProvider',
            'scheduler',
            'artifacts',
            'notify',
            'notifyUrgent',
            'events',
            'modules',
            'telegramInbox',
            'memory',
            'calendar',
            'calendarWrite',
            'shares'
        ]),
        items: z.array(z.string()),
        elevated: z.boolean(),
        limit: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
    })),
    ownScreens: z.boolean()
});

export const zModuleSourceFiles = z.object({
    files: z.array(z.object({
        path: z.string(),
        content: z.string()
    }))
});

export const zModuleSourceList = z.object({
    drafts: z.array(zModuleSource)
});

export const zModuleTourStep = z.object({
    title: z.object({
        ru: z.string(),
        en: z.string()
    }),
    text: z.object({
        ru: z.string(),
        en: z.string()
    }),
    path: z.string(),
    target: z.string().optional()
});

export const zModuleRegistryEntry = z.object({
    id: z.string(),
    slug: z.string(),
    name: z.object({
        ru: z.string(),
        en: z.string()
    }),
    version: z.string(),
    tile: z.object({
        color: z.string(),
        icon: z.string()
    }),
    bundleUrl: z.string().optional(),
    screens: z.array(z.union([z.object({
            path: z.string(),
            component: z.string(),
            nav: zModuleSectionNav.optional()
        }), z.object({
            path: z.string(),
            view: z.string(),
            nav: zModuleSectionNav.optional()
        })])),
    slots: z.array(z.union([z.object({
            slot: z.string(),
            component: z.string(),
            order: z.number()
        }), z.object({
            slot: z.string(),
            view: z.string(),
            order: z.number()
        })])),
    tour: zModuleTourStep.optional(),
    views: z.array(z.object({
        id: z.string(),
        title: z.object({
            ru: z.string(),
            en: z.string()
        }).nullable(),
        widget: z.object({
            kind: z.string(),
            maxItems: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
        }).nullable()
    })),
    automations: z.array(z.object({
        key: z.string(),
        title: z.object({
            ru: z.string(),
            en: z.string()
        }),
        cron: z.string().nullable(),
        usesAi: z.boolean(),
        defaultMode: z.enum(['on', 'off'])
    })),
    searchProviders: z.array(z.object({
        id: z.string(),
        title: z.string()
    })),
    calendarLayers: z.array(z.object({
        id: z.string(),
        title: z.object({
            ru: z.string(),
            en: z.string()
        }),
        movable: z.boolean(),
        resizable: z.boolean(),
        completable: z.boolean(),
        hatched: z.boolean()
    })),
    entities: z.array(z.object({
        name: z.string(),
        title: z.object({
            ru: z.string(),
            en: z.string()
        }),
        card: z.string().nullable()
    }))
});

export const zModuleRegistry = z.object({
    modules: z.array(zModuleRegistryEntry)
});

export const zModuleView = z.object({
    node: z.record(z.string(), z.unknown())
});

export const zModuleViewRequest = z.object({
    view: z.string().min(1),
    params: z.record(z.string(), zSchema0).optional()
});

export const zMyModule = z.object({
    slug: z.string(),
    name: z.object({
        ru: z.string(),
        en: z.string()
    }),
    description: z.object({
        ru: z.string(),
        en: z.string()
    }),
    tile: z.object({
        color: z.string(),
        icon: z.string()
    }),
    state: z.enum([
        'on',
        'off',
        'denied'
    ])
});

export const zMyModuleList = z.object({
    modules: z.array(zMyModule)
});

export const zNewArtifactVersionBody = z.object({
    content: z.string().max(26214400).optional(),
    contentBase64: z.string().max(34952542).optional(),
    title: z.string().min(1).max(200).optional(),
    note: z.string().max(200).optional()
});

export const zNotification = z.object({
    id: z.uuid(),
    source: z.string(),
    title: z.string(),
    body: z.string(),
    read: z.boolean(),
    createdAt: z.iso.datetime(),
    link: z.string().optional(),
    actions: z.array(z.object({
        index: z.int().gte(0).lte(9007199254740991),
        label: z.string(),
        navigate: z.string().optional()
    })).optional()
});

export const zNotificationActionResult = z.object({
    outcome: z.enum([
        'done',
        'confirm',
        'unchanged'
    ]),
    draft: zModuleDraft.nullable()
});

export const zNotificationFocus = z.object({
    minutes: z.int().gte(1).lte(1440).nullable()
});

export const zNotificationList = z.object({
    notifications: z.array(zNotification),
    unread: z.int().gte(0).lte(9007199254740991)
});

export const zNotificationSettings = z.object({
    quietEnabled: z.boolean(),
    quietFrom: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    quietTo: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    focusUntil: z.iso.datetime().nullable()
});

export const zNotificationSettingsBody = z.object({
    quietEnabled: z.boolean(),
    quietFrom: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    quietTo: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
});

export const zNotificationsMarked = z.object({
    marked: z.int().gte(0).lte(9007199254740991)
});

export const zNotificationsRemoved = z.object({
    removed: z.int().gte(0).lte(9007199254740991)
});

export const zOfferedShare = z.object({
    id: z.uuid()
});

export const zOfferShareBody = z.object({
    recipientId: z.uuid(),
    space: z.string().min(1).max(60),
    kind: z.string().min(1).max(40),
    resourceId: z.string().min(1).max(200),
    assistant: z.boolean().optional().default(false),
    level: z.enum(['read', 'write']).optional().default('read')
});

export const zOnboarding = z.object({
    step: z.int().gte(-9007199254740991).lte(9007199254740991),
    steps: z.array(z.string()),
    done: z.boolean()
});

export const zOnboardingProgress = z.object({
    step: z.int().gte(0).lte(8)
});

export const zOwnMcpServerList = z.object({
    allowed: z.boolean(),
    servers: z.array(zMcpServer)
});

export const zPageStorage = z.object({
    entries: z.record(z.string(), z.unknown())
});

export const zPageStorageCleared = z.object({
    removed: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zPageStorageDone = z.object({
    done: z.boolean()
});

export const zPageStorageValueBody = z.object({
    value: zSchema0
});

export const zPollLoginChallengeBody = z.object({
    secret: z.string().min(1)
});

export const zPrivacy = z.object({
    send: z.boolean().nullable(),
    locked: z.boolean(),
    lastSentAt: z.iso.datetime().nullable(),
    theme: z.enum(['dark', 'light']).nullable()
});

export const zPrivacyChoice = z.object({
    send: z.boolean()
});

export const zPrivacyTheme = z.object({
    theme: z.enum(['dark', 'light'])
});

export const zProblemTexts = z.object({
    ru: z.object({
        title: z.string(),
        explanation: z.string(),
        action: z.string()
    }),
    en: z.object({
        title: z.string(),
        explanation: z.string(),
        action: z.string()
    })
});

export const zProblemDetails = z.object({
    type: z.string(),
    title: z.string(),
    status: z.int().gte(-9007199254740991).lte(9007199254740991),
    detail: z.string().optional(),
    instance: z.string().optional(),
    code: z.union([
        z.enum([
            'ACCOUNT_ADMINISTRATOR_KEPT',
            'ACCOUNT_BLOCKED',
            'ACCOUNT_DELETE_CONFIRMATION',
            'ACCOUNT_FILE_TOO_LARGE',
            'ACCOUNT_IS_ADMINISTRATOR',
            'ACCOUNT_IS_LAST_ADMINISTRATOR',
            'ACCOUNT_STORAGE_FULL',
            'ACTION_FAILED',
            'ADMIN_REQUIRED',
            'AGENT_RUN_COST_LIMIT',
            'AGENT_RUN_INTERRUPTED',
            'AGENT_RUN_RATE_LIMITED',
            'AGENT_TOOL_ERROR_REPEATED',
            'AI_AUTOMATION_LIMIT_SPENT',
            'AI_BUDGET_CONFIRM_REQUIRED',
            'AI_BUDGET_SPENT',
            'AI_CONTEXT_TOO_LONG',
            'AI_DISABLED',
            'AI_ENDPOINT_REJECTED',
            'AI_IMAGE_LIMIT_SPENT',
            'AI_KEY_REQUIRED_FOR_ADDRESS',
            'AI_MODEL_NOT_FOUND',
            'AI_MODULE_LIMIT_SPENT',
            'AI_MODULE_TOKENS_SPENT',
            'AI_NOT_CONFIGURED',
            'AI_OWN_KEYS_NOT_ALLOWED',
            'AI_PROVIDER_AUTH',
            'AI_PROVIDER_KIND_UNAVAILABLE',
            'AI_PROVIDER_QUOTA',
            'AI_PROVIDER_RATE_LIMIT',
            'AI_PROVIDER_REFUSED',
            'AI_PROVIDER_REJECTED',
            'AI_PROVIDER_UNAVAILABLE',
            'AI_REFUSED_IN_WIDGET',
            'AI_SEARCH_NO_TOOLS',
            'AI_SHARED_LIMIT_SPENT',
            'AI_SHARED_MODEL_NOT_ALLOWED',
            'AI_SHARED_TOKENS_SPENT',
            'AI_TIMEOUT',
            'API_TOKENS_NOT_ALLOWED',
            'ARTIFACT_EXPORT_TOO_LARGE',
            'ARTIFACT_NOT_DOCUMENT',
            'ARTIFACT_NOT_TEXT',
            'ARTIFACT_QUOTA_EXCEEDED',
            'ARTIFACT_STORAGE_REJECTED',
            'ARTIFACT_STORAGE_UNAVAILABLE',
            'ARTIFACT_TOO_LARGE',
            'ASK_ANSWER_INVALID',
            'ASK_INTAKE_UNAVAILABLE',
            'ASK_NOTHING_FOUND',
            'ASK_NOT_WAITING',
            'ATTACHMENT_TOO_LARGE',
            'ATTACHMENT_TYPE_NOT_ALLOWED',
            'ATTACHMENT_UNREADABLE',
            'BACKGROUND_FINISHED',
            'BACKGROUND_LIMIT_REACHED',
            'BAD_REQUEST',
            'CALENDAR_DEFAULT_NOT_SHAREABLE',
            'CALENDAR_EVENT_LIMIT_REACHED',
            'CALENDAR_LAST_ONE',
            'CALENDAR_LAYER_FAILED',
            'CALENDAR_LAYER_READ_ONLY',
            'CALENDAR_LIMIT_REACHED',
            'CALENDAR_RANGE_TOO_WIDE',
            'CALENDAR_SHARED_NOT_DEFAULT',
            'CAPTURE_FAILED',
            'CAPTURE_UNAVAILABLE',
            'CONFLICT',
            'CONVERSATION_BUSY',
            'CONVERSATION_PART_MOVED',
            'DRAFT_NOT_PENDING',
            'EXTENSION_CHANGED',
            'EXTENSION_LIMIT',
            'EXTENSION_RUNTIME_MISSING',
            'FONT_NOT_SUITABLE',
            'FONT_SOURCE_UNAVAILABLE',
            'FORBIDDEN',
            'HOME_BOARD_FULL',
            'HOME_WIDGET_DATA_MISMATCH',
            'HOME_WIDGET_DATA_TOO_LARGE',
            'HOME_WIDGET_SOURCE_FAILED',
            'HOME_WIDGET_SOURCE_UNAVAILABLE',
            'HOME_WIDGET_TOOL_NOT_READ',
            'HOME_WIDGET_TOO_SLOW',
            'HTML_WIDGETS_NOT_ALLOWED',
            'IMAGE_GENERATION_NOT_ALLOWED',
            'INTERNAL',
            'INVITE_INVALID',
            'JOB_ALREADY_RUNNING',
            'JOB_INTERRUPTED',
            'JOB_LIMIT_REACHED',
            'LINK_LIMIT',
            'LINK_PROJECT_FILE',
            'LINK_SELF',
            'LINK_SOURCE_FAILED',
            'LOGIN_CHALLENGE_DENIED',
            'LOGIN_CHALLENGE_EXPIRED',
            'LOGIN_ORIGIN_REJECTED',
            'MCP_ADDRESS_REJECTED',
            'MCP_CHECK_FAILED',
            'MCP_CHECK_STALLED',
            'MCP_NOT_RUNNABLE',
            'MCP_OAUTH_FAILED',
            'MCP_ONLY_REMOTE_ALLOWED',
            'MCP_REGISTRY_UNAVAILABLE',
            'METHOD_NOT_ALLOWED',
            'MINI_APP_DISABLED',
            'MODULE_ACTION_FAILED',
            'MODULE_BUILD_CHANGED',
            'MODULE_CATALOG_UNAVAILABLE',
            'MODULE_DISABLED',
            'MODULE_GRANT_NOT_APPLICABLE',
            'MODULE_GRANT_REQUIRED',
            'MODULE_HAS_DEPENDENTS',
            'MODULE_INACTIVE',
            'MODULE_INCOMPATIBLE',
            'MODULE_INSTALL_FAILED',
            'MODULE_INSTALL_REQUEST_GONE',
            'MODULE_INSTALL_REQUEST_STALE',
            'MODULE_NETWORK_RATE_LIMITED',
            'MODULE_NOT_ALLOWED',
            'MODULE_PACKAGE_INVALID',
            'MODULE_PERMISSIONS_UNCONFIRMED',
            'MODULE_PROVIDER_ADDRESS',
            'MODULE_SIGNATURE_UNCONFIRMED',
            'MODULE_SWITCHED_OFF',
            'MODULE_TRUST_FIXED',
            'MODULE_TRUST_UNSENT',
            'NOT_FOUND',
            'PAGE_ACCESS_OUTDATED',
            'PAGE_NOT_HTML',
            'PAGE_STORAGE_FULL',
            'PAYLOAD_TOO_LARGE',
            'PROJECT_TAG_TAKEN',
            'RATE_LIMITED',
            'REAUTH_REQUIRED',
            'REGENERATE_NOT_ALLOWED',
            'REGISTRATION_CLOSED',
            'REMOTE_MCP_NOT_ALLOWED',
            'SERVICE_UNAVAILABLE',
            'SHARES_LIMIT_REACHED',
            'SHARE_ALREADY_GIVEN',
            'SHARE_OFFERS_PENDING_LIMIT',
            'SHARE_OFFER_RATE_LIMITED',
            'SHARE_READ_ONLY',
            'SHARE_UNAVAILABLE',
            'SHARE_WITH_SELF',
            'SHARING_NOT_ALLOWED',
            'SKILL_INVALID',
            'SKILL_NOT_UPDATABLE',
            'SKILL_SOURCE_UNAVAILABLE',
            'SKILL_TOO_LARGE',
            'STEP_UP_REQUIRED',
            'STREAM_LIMIT_REACHED',
            'TELEGRAM_BOT_OFF',
            'TELEGRAM_FILE_TOO_LARGE',
            'TELEGRAM_FILE_UNAVAILABLE',
            'TELEGRAM_MINIAPP_URL_INVALID',
            'TELEGRAM_TOKEN_REJECTED',
            'TELEGRAM_TOPICS_OFF',
            'TELEGRAM_UNREACHABLE',
            'TELEGRAM_WEBHOOK_NEEDS_HTTPS',
            'TOKEN_SCOPE_DENIED',
            'TOOL_CALL_NOT_PENDING',
            'TOOL_CALL_NOT_UNDOABLE',
            'TOO_MANY_ATTACHMENTS',
            'TOTP_ALREADY_ENABLED',
            'TOTP_CODE_INVALID',
            'TOTP_NOT_SET_UP',
            'TOTP_TOO_MANY_ATTEMPTS',
            'UNAUTHENTICATED',
            'UNSUPPORTED_MEDIA_TYPE',
            'VALIDATION_FAILED',
            'VIEW_ACTION_STALE',
            'VIEW_UNAVAILABLE',
            'VOICE_FORMAT_UNSUPPORTED',
            'VOICE_SYNTHESIS_UNSUPPORTED',
            'VOICE_TOO_LONG',
            'WEB_SEARCH_NOT_ALLOWED',
            'WEB_SEARCH_RATE_LIMITED',
            'WEB_SOURCE_NAME_TAKEN',
            'WEB_SOURCE_URL_REJECTED'
        ]),
        z.string().regex(/^mod\.[a-z][a-z0-9-]*\.[A-Z][A-Z0-9_]{1,63}$/)
    ]),
    requestId: z.string().optional(),
    params: z.record(z.string(), z.union([
        z.string(),
        z.number(),
        z.boolean()
    ])).optional(),
    errors: z.array(zFieldError).optional(),
    texts: zProblemTexts.optional()
});

export const zProfile = z.object({
    language: z.enum(['ru', 'en']),
    timezone: z.string()
});

export const zProfileInput = z.object({
    language: z.enum(['ru', 'en']),
    timezone: z.string()
});

export const zProject = z.object({
    id: z.uuid(),
    title: z.string(),
    instruction: z.string(),
    mode: z.enum([
        'hub',
        'memory',
        'clean'
    ]),
    model: zModelChoice.nullable(),
    pinned: z.boolean(),
    memoryPath: z.string(),
    tag: z.string(),
    telegramTopic: z.boolean(),
    chatCount: z.int().gte(0).lte(9007199254740991),
    fileCount: z.int().gte(0).lte(9007199254740991),
    updatedAt: z.iso.datetime()
});

export const zProjectFilesBody = z.object({
    artifactIds: z.array(z.uuid()).min(1).max(50)
});

export const zProjectList = z.object({
    projects: z.array(zProject)
});

export const zProjectRecord = z.object({
    module: z.string(),
    id: z.string(),
    title: z.string(),
    path: z.string().optional()
});

export const zPushDevice = z.object({
    id: z.uuid(),
    userAgent: z.string().nullable(),
    current: z.boolean(),
    createdAt: z.iso.datetime(),
    lastSentAt: z.iso.datetime().nullable()
});

export const zPushSaved = z.object({
    id: z.uuid()
});

export const zPushState = z.object({
    publicKey: z.string(),
    devices: z.array(zPushDevice)
});

export const zPushSubscription = z.object({
    endpoint: z.url().max(2000),
    keys: z.object({
        p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}=?$/),
        auth: z.string().regex(/^[A-Za-z0-9_-]{22}(==)?$/)
    })
});

export const zQueueList = z.object({
    queues: z.array(z.object({
        name: z.string(),
        waiting: z.int().gte(-9007199254740991).lte(9007199254740991),
        active: z.int().gte(-9007199254740991).lte(9007199254740991),
        delayed: z.int().gte(-9007199254740991).lte(9007199254740991),
        failed: z.int().gte(-9007199254740991).lte(9007199254740991),
        completed: z.int().gte(-9007199254740991).lte(9007199254740991),
        failures: z.array(z.object({
            id: z.string(),
            name: z.string(),
            reason: z.string(),
            failedAt: z.iso.datetime().nullable()
        }))
    }))
});

export const zRecordLinks = z.object({
    items: z.array(zLinkedRecord)
});

export const zRecordRef = z.object({
    type: z.string().min(3).max(120),
    id: z.string().min(1).max(200)
});

export const zCreateLinkBody = z.object({
    from: zRecordRef,
    to: zRecordRef
});

export const zRegenerateBody = z.object({
    model: zModelChoiceInput.optional(),
    overLimit: z.boolean().optional()
});

export const zRegistration = z.object({
    mode: z.enum(['closed', 'invite']),
    bot: z.boolean()
});

export const zReportPreview = z.object({
    report: z.object({
        schema: z.literal(1),
        instance: z.object({
            id: z.string(),
            version: z.string(),
            install: z.string(),
            os: z.string(),
            arch: z.string(),
            bun: z.string(),
            cpus: z.int().gte(-9007199254740991).lte(9007199254740991),
            ramGb: z.number(),
            uptimeHours: z.number()
        }),
        features: z.object({
            channels: z.array(z.string()),
            noAi: z.boolean(),
            providerKinds: z.array(z.string()),
            rolesFilled: z.array(z.string()),
            jobs: z.int().gte(-9007199254740991).lte(9007199254740991)
        }),
        modules: z.object({
            builtin: z.array(z.object({
                id: z.string(),
                version: z.string()
            })),
            official: z.array(z.object({
                id: z.string(),
                version: z.string()
            })),
            thirdParty: z.int().gte(-9007199254740991).lte(9007199254740991)
        }),
        volumes: z.object({
            conversations: z.string(),
            artifacts: z.string(),
            notes: z.string(),
            tasks: z.string(),
            accounts: z.enum([
                '1',
                '2-5',
                '6-20',
                '21-100',
                '100+'
            ])
        }),
        interface: z.object({
            language: z.string(),
            theme: z.enum(['dark', 'light']).nullable(),
            channelShare: z.record(z.string(), z.int().gte(-9007199254740991).lte(9007199254740991))
        }),
        errors: z.array(z.object({
            code: z.string(),
            count: z.int().gte(-9007199254740991).lte(9007199254740991)
        }))
    }),
    bytes: z.int().gte(-9007199254740991).lte(9007199254740991)
});

export const zRestoreArtifactVersionBody = z.object({
    version: z.int().gt(0).lte(9007199254740991)
});

export const zReviewModulePackage = z.object({
    archiveBase64: z.string().min(1).max(34952542)
});

export const zRunSummary = z.object({
    id: z.uuid(),
    conversationId: z.uuid(),
    status: z.string(),
    steps: z.int().gte(-9007199254740991).lte(9007199254740991),
    toolCalls: z.int().gte(-9007199254740991).lte(9007199254740991),
    errorCode: z.string().nullable(),
    errorDetail: z.string().nullable(),
    startedAt: z.iso.datetime().nullable(),
    finishedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime()
});

export const zRunList = z.object({
    runs: z.array(zRunSummary),
    nextCursor: z.uuid().nullable()
});

export const zRunUsage = z.object({
    promptTokens: z.number(),
    completionTokens: z.number(),
    costUsd: z.number().nullable(),
    costRub: z.number().nullable()
});

export const zMessage = z.object({
    id: z.uuid(),
    role: z.enum(['user', 'assistant']),
    channel: z.string(),
    text: z.string(),
    runId: z.uuid().nullable(),
    partId: z.uuid().nullable(),
    attachments: z.array(zAttachment),
    variantOf: z.uuid().nullable(),
    fallback: z.object({
        from: z.string(),
        to: z.string(),
        code: z.string()
    }).nullable(),
    usage: zRunUsage.nullable(),
    job: z.object({
        jobId: z.uuid(),
        jobRunId: z.uuid()
    }).nullable(),
    queued: z.boolean(),
    createdAt: z.iso.datetime()
});

export const zSaveModuleSettings = z.object({
    values: z.record(z.string(), z.union([
        z.string(),
        z.number(),
        z.boolean(),
        z.array(z.string())
    ]).nullable())
});

export const zSearchAnswer = z.object({
    status: z.enum([
        'queued',
        'running',
        'done',
        'failed',
        'cancelled'
    ]),
    answer: z.object({
        text: z.string(),
        links: z.array(z.object({
            ref: z.int().gt(0).lte(9007199254740991),
            title: z.string(),
            path: z.string(),
            source: z.enum([
                'module',
                'chats',
                'projects',
                'artifacts',
                'calendar',
                'memory',
                'jobs'
            ])
        })),
        costRub: z.number().nullable()
    }).nullable(),
    error: z.object({
        code: z.string(),
        params: z.record(z.string(), z.union([
            z.string(),
            z.number(),
            z.boolean()
        ])).optional(),
        detail: z.string().optional()
    }).nullable()
});

export const zSearchAskAccepted = z.object({
    id: z.uuid()
});

export const zSearchAskBody = z.object({
    question: z.string().min(2).max(500),
    overLimit: z.boolean().optional()
});

export const zSearchAskStatus = z.object({
    available: z.boolean(),
    reason: z.enum([
        'disabled',
        'not_configured',
        'limit_day',
        'limit_period',
        'limit_shared'
    ]).nullable()
});

export const zSearchResults = z.object({
    groups: z.array(z.object({
        source: z.enum([
            'module',
            'chats',
            'projects',
            'artifacts',
            'calendar',
            'memory',
            'jobs'
        ]),
        provider: z.string(),
        module: z.string().optional(),
        title: z.string(),
        hits: z.array(z.object({
            id: z.string(),
            title: z.string(),
            snippet: z.string().optional(),
            path: z.string().optional(),
            ref: z.object({
                type: z.string(),
                id: z.string()
            }).optional()
        }))
    }))
});

export const zSearchSections = z.object({
    sections: z.array(z.object({
        id: z.string(),
        name: z.object({
            ru: z.string(),
            en: z.string()
        }).nullable(),
        shared: z.boolean()
    }))
});

export const zSecurityStatus = z.object({
    totpEnabled: z.boolean(),
    recoveryCodesLeft: z.int().gte(-9007199254740991).lte(9007199254740991),
    stepUpUntil: z.iso.datetime().nullable()
});

export const zSendMessageBody = z.object({
    text: z.string().max(20000),
    channel: z.enum(['web', 'miniapp']).optional().default('web'),
    attachmentIds: z.array(z.uuid()).max(6).optional().default([]),
    screen: z.string().max(200).regex(/^\/[\w.\/-]*$/).optional(),
    overLimit: z.boolean().optional()
});

export const zSentMessage = z.object({
    messageId: z.uuid(),
    runId: z.uuid(),
    queued: z.boolean()
});

export const zSession = z.object({
    id: z.uuid(),
    method: z.enum(['telegram', 'miniapp']),
    ip: z.string().nullable(),
    userAgent: z.string().nullable(),
    lastSeenAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
    current: z.boolean()
});

export const zSessionList = z.object({
    sessions: z.array(zSession)
});

export const zSetAccountProfileBody = z.object({
    fromTelegram: z.boolean(),
    name: z.string().min(1).max(120).nullable()
});

export const zSetRegistrationBody = z.object({
    mode: z.enum(['closed', 'invite'])
});

export const zSetSearchSectionsBody = z.object({
    hidden: z.array(z.string().regex(/^(chats|projects|artifacts|calendar|memory|jobs|module:[a-z0-9][a-z0-9._-]{0,80})$/)).max(100)
});

export const zShareAssistantBody = z.object({
    assistant: z.boolean()
});

export const zSharedCalendar = z.object({
    grantId: z.uuid(),
    id: z.uuid(),
    name: z.string(),
    color: z.string(),
    level: z.enum(['read', 'write']),
    owner: z.object({
        id: z.uuid(),
        name: z.string()
    }),
    inBrief: z.boolean()
});

export const zSharedCalendarEvent = z.object({
    id: z.uuid(),
    calendarId: z.uuid(),
    ownerName: z.string(),
    level: z.enum(['read', 'write']),
    readOnly: z.boolean(),
    title: z.string(),
    notes: z.string(),
    location: z.string(),
    allDay: z.boolean(),
    start: z.string(),
    end: z.string(),
    timeZone: z.string(),
    rrule: z.string().nullable(),
    busy: z.boolean(),
    exceptions: z.array(z.object({
        originalLocal: z.string(),
        kind: z.enum(['cancelled', 'modified'])
    }))
});

export const zSharedCalendarList = z.object({
    calendars: z.array(zSharedCalendar)
});

export const zSharedCalendarOccurrence = z.object({
    key: z.string(),
    eventId: z.uuid(),
    calendarId: z.uuid(),
    title: z.string(),
    notes: z.string(),
    location: z.string(),
    allDay: z.boolean(),
    start: z.string(),
    end: z.string(),
    timeZone: z.string(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    recurring: z.boolean(),
    recurrenceId: z.string().nullable(),
    modified: z.boolean(),
    busy: z.boolean(),
    ownerName: z.string(),
    level: z.enum(['read', 'write']),
    readOnly: z.boolean()
});

export const zSharedCalendarOccurrenceList = z.object({
    timeZone: z.string(),
    events: z.array(zSharedCalendarOccurrence)
});

export const zSharedModel = z.object({
    role: z.string().min(1).max(20),
    providerId: z.uuid(),
    model: z.string().min(1).max(200)
});

export const zAccountRights = z.object({
    modules: zModulePolicy,
    ownAiKeys: z.boolean(),
    remoteMcp: z.boolean(),
    htmlWidgets: z.boolean(),
    apiTokens: z.boolean(),
    webSearch: z.boolean(),
    imageGeneration: z.boolean(),
    sharing: z.boolean(),
    shared: z.object({
        monthlyRub: z.number().gt(0).lte(100000),
        monthlyTokens: z.int().gt(0).lte(1000000000),
        models: z.array(zSharedModel).max(100)
    }),
    limits: zAccountLimits
});

export const zManagedAccount = z.object({
    id: z.uuid(),
    telegramId: z.string(),
    name: z.string().nullable(),
    username: z.string().nullable(),
    avatar: z.string().nullable(),
    role: z.enum(['administrator', 'user']),
    since: z.iso.datetime(),
    blockedAt: z.iso.datetime().nullable(),
    you: z.boolean(),
    invitedAs: z.string().nullable(),
    rights: zAccountRights.nullable(),
    sharedSpentRub: z.number(),
    usage: zAccountUsage,
    activeAt: z.iso.datetime().nullable(),
    spend: zManagedAccountSpend,
    volume: zManagedAccountVolume,
    errors: z.array(z.object({
        code: z.string(),
        count: z.int().gte(-9007199254740991).lte(9007199254740991)
    }))
});

export const zManagedAccountList = z.object({
    items: z.array(zManagedAccount)
});

export const zMyRights = z.object({
    administrator: z.boolean(),
    rights: zAccountRights,
    sharedSpentRub: z.number(),
    usage: zAccountUsage
});

export const zRightsProfile = z.object({
    id: z.uuid(),
    name: z.string(),
    rights: zAccountRights
});

export const zRightsProfileList = z.object({
    items: z.array(zRightsProfile),
    standard: zAccountRights
});

export const zSharedModelInput = z.object({
    role: z.string().min(1).max(20),
    providerId: z.uuid(),
    model: z.string().min(1).max(200)
});

export const zAccountRightsInput = z.object({
    modules: zModulePolicyInput,
    ownAiKeys: z.boolean(),
    remoteMcp: z.boolean(),
    htmlWidgets: z.boolean(),
    apiTokens: z.boolean(),
    webSearch: z.boolean(),
    imageGeneration: z.boolean(),
    sharing: z.boolean(),
    shared: z.object({
        monthlyRub: z.number().gt(0).lte(100000),
        monthlyTokens: z.int().gt(0).lte(1000000000),
        models: z.array(zSharedModelInput).max(100)
    }),
    limits: zAccountLimitsInput
});

export const zAccountRightsBody = z.object({
    rights: zAccountRightsInput
});

export const zRightsProfileBody = z.object({
    name: z.string().min(1).max(60),
    rights: zAccountRightsInput
});

export const zShareInBriefBody = z.object({
    inBrief: z.boolean()
});

export const zShareLevelBody = z.object({
    level: z.enum(['read', 'write'])
});

export const zShareNotifyOwnerBody = z.object({
    notifyOwner: z.boolean()
});

export const zSharePerson = z.object({
    id: z.uuid(),
    name: z.string(),
    avatar: z.string().nullable()
});

export const zGivenShare = z.object({
    id: z.uuid(),
    space: z.string(),
    kind: z.string(),
    resourceId: z.string(),
    title: z.string().nullable(),
    kindTitle: z.object({
        ru: z.string(),
        en: z.string()
    }),
    level: z.enum(['read', 'write']),
    state: z.enum(['offered', 'active']),
    assistant: z.boolean(),
    createdAt: z.iso.datetime(),
    acceptedAt: z.iso.datetime().nullable(),
    recipient: zSharePerson,
    notifyOwner: z.boolean()
});

export const zGivenShares = z.object({
    items: z.array(zGivenShare)
});

export const zMutedShareSenders = z.object({
    items: z.array(zSharePerson)
});

export const zReceivedShare = z.object({
    id: z.uuid(),
    space: z.string(),
    kind: z.string(),
    resourceId: z.string(),
    title: z.string().nullable(),
    kindTitle: z.object({
        ru: z.string(),
        en: z.string()
    }),
    level: z.enum(['read', 'write']),
    state: z.enum(['offered', 'active']),
    assistant: z.boolean(),
    createdAt: z.iso.datetime(),
    acceptedAt: z.iso.datetime().nullable(),
    owner: zSharePerson,
    inBrief: z.boolean(),
    suspended: z.boolean()
});

export const zReceivedShares = z.object({
    items: z.array(zReceivedShare)
});

export const zSharePeople = z.object({
    items: z.array(zSharePerson)
});

export const zSkillCatalog = z.object({
    skills: z.array(z.object({
        catalog: z.enum([
            'anthropics',
            'huggingface',
            'vercel'
        ]),
        repository: z.string(),
        name: z.string(),
        description: z.string()
    })),
    unavailable: z.array(z.enum([
        'anthropics',
        'huggingface',
        'vercel'
    ]))
});

export const zSpendingLimit = z.object({
    scope: z.enum(['module', 'automation']),
    key: z.string().regex(/^(?:[a-z][a-z0-9-]{1,30}(?::[a-z][a-z0-9.-]{0,79})?|core:brief)$/),
    dailyRub: z.number().gte(0).lte(1000000000).nullable(),
    periodRub: z.number().gte(0).lte(1000000000).nullable()
});

export const zSpendingLimitInput = z.object({
    scope: z.enum(['module', 'automation']),
    key: z.string().regex(/^(?:[a-z][a-z0-9-]{1,30}(?::[a-z][a-z0-9.-]{0,79})?|core:brief)$/),
    dailyRub: z.number().gte(0).lte(1000000000).nullable(),
    periodRub: z.number().gte(0).lte(1000000000).nullable()
});

export const zStartedPart = z.object({
    partId: z.uuid().nullable(),
    started: z.boolean()
});

export const zStepUpRequest = z.object({
    code: z.string().regex(/^\d{6}$/).optional(),
    recoveryCode: z.string().min(8).max(20).optional()
});

export const zStepUpResult = z.object({
    until: z.iso.datetime()
});

export const zSwitchMyModule = z.object({
    on: z.boolean()
});

export const zSystemInfo = z.object({
    name: z.literal('MosaicOne'),
    version: z.string()
});

export const zTelegramCheck = z.object({
    ok: z.boolean(),
    error: z.string().nullable(),
    detail: z.string().nullable(),
    webhook: z.object({
        url: z.string(),
        expected: z.string(),
        matches: z.boolean(),
        pendingUpdates: z.int().gte(-9007199254740991).lte(9007199254740991),
        lastError: z.string().nullable(),
        lastErrorAt: z.iso.datetime().nullable()
    }).nullable()
});

export const zTelegramFault = z.object({
    at: z.iso.datetime(),
    where: z.string(),
    code: z.string(),
    detail: z.string()
});

export const zTelegramMiniApp = z.object({
    enabled: z.boolean(),
    url: z.string().nullable(),
    defaultUrl: z.string(),
    effectiveUrl: z.string(),
    buttons: z.boolean(),
    menuButton: z.boolean(),
    menuLabel: z.string()
});

export const zTelegramMiniAppCheck = z.object({
    url: z.string(),
    reachable: z.boolean(),
    status: z.int().gte(-9007199254740991).lte(9007199254740991).nullable(),
    reason: z.enum([
        'not_https',
        'refused',
        'network'
    ]).nullable()
});

export const zTelegramMiniAppChoice = z.object({
    enabled: z.boolean(),
    menuButton: z.boolean(),
    menuLabel: z.string().min(1).max(40)
});

export const zTelegramMiniAppUrl = z.object({
    url: z.string().max(512).nullable()
});

export const zTelegramMode = z.enum([
    'webhook',
    'polling',
    'off'
]);

export const zTelegramConnection = z.object({
    botId: z.string().nullable(),
    tokenSource: z.enum([
        'settings',
        'env',
        'none'
    ]),
    tokenUnreadable: z.boolean(),
    environmentToken: z.boolean(),
    mode: zTelegramMode,
    modeSource: z.enum(['settings', 'env']),
    receiving: z.boolean(),
    webhookPossible: z.boolean(),
    lastError: zTelegramFault.nullable(),
    miniApp: zTelegramMiniApp,
    ownerTelegramId: z.string(),
    commands: z.array(z.object({
        command: z.string(),
        description: z.string()
    }))
});

export const zTelegramModeChoice = z.object({
    mode: zTelegramMode.nullable()
});

export const zTelegramProfile = z.object({
    identity: z.object({
        username: z.string(),
        name: z.string()
    }).nullable(),
    avatar: z.string().nullable(),
    error: z.string().nullable()
});

export const zTelegramReach = z.object({
    blockedSince: z.iso.datetime().nullable(),
    botUsername: z.string().nullable()
});

export const zTelegramSettings = z.object({
    widgets: z.boolean(),
    usage: z.boolean()
});

export const zTelegramSettingsChange = z.object({
    widgets: z.boolean().optional(),
    usage: z.boolean().optional()
});

export const zTelegramStrangers = z.object({
    items: z.array(z.object({
        telegramId: z.string(),
        username: z.string().nullable(),
        name: z.string(),
        attempts: z.int().gte(-9007199254740991).lte(9007199254740991),
        firstSeenAt: z.iso.datetime(),
        lastSeenAt: z.iso.datetime()
    }))
});

export const zTelegramToken = z.object({
    token: z.string().max(200).regex(/^\d+:[\w-]{3,}$/)
});

export const zThemeTokens = z.object({
    dark: z.object({
        bg: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        surface: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        surfaceWarm: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        fg: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        muted: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        meta: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        border: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accent: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accentOn: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accentText: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        success: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        warn: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        danger: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        shadow: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        series: z.array(z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)).optional()
    }),
    light: z.object({
        bg: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        surface: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        surfaceWarm: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        fg: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        muted: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        meta: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        border: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accent: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accentOn: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accentText: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        success: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        warn: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        danger: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        shadow: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        series: z.array(z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)).optional()
    }),
    radius: z.object({
        card: z.int().gte(0).lte(32),
        control: z.int().gte(0).lte(32),
        small: z.int().gte(0).lte(32)
    }),
    shadows: z.object({
        card: z.number().gte(0).lte(2),
        raised: z.number().gte(0).lte(2)
    }),
    aurora: z.number().gte(0).lte(0.5),
    fonts: z.object({
        sans: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 ]{0,59}$/).optional(),
        mono: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 ]{0,59}$/).optional()
    }).optional()
});

export const zPackagedTheme = z.object({
    module: z.string(),
    id: z.string(),
    name: z.object({
        ru: z.string(),
        en: z.string()
    }),
    tokens: zThemeTokens
});

export const zThemeTokensInput = z.object({
    dark: z.object({
        bg: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        surface: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        surfaceWarm: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        fg: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        muted: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        meta: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        border: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accent: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accentOn: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accentText: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        success: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        warn: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        danger: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        shadow: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        series: z.array(z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)).optional()
    }),
    light: z.object({
        bg: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        surface: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        surfaceWarm: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        fg: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        muted: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        meta: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        border: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accent: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accentOn: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        accentText: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        success: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        warn: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        danger: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        shadow: z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
        series: z.array(z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)).optional()
    }),
    radius: z.object({
        card: z.int().gte(0).lte(32),
        control: z.int().gte(0).lte(32),
        small: z.int().gte(0).lte(32)
    }),
    shadows: z.object({
        card: z.number().gte(0).lte(2),
        raised: z.number().gte(0).lte(2)
    }),
    aurora: z.number().gte(0).lte(0.5),
    fonts: z.object({
        sans: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 ]{0,59}$/).optional(),
        mono: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 ]{0,59}$/).optional()
    }).optional()
});

export const zThemeInput = z.object({
    name: z.string().min(1).max(60),
    tokens: zThemeTokensInput
});

export const zThemeWarning = z.object({
    mode: z.enum(['dark', 'light']),
    text: z.string(),
    background: z.string(),
    ratio: z.number()
});

export const zTheme = z.object({
    id: z.uuid(),
    name: z.string(),
    tokens: zThemeTokens,
    warnings: z.array(zThemeWarning)
});

export const zThemeList = z.object({
    builtIn: zThemeTokens,
    themes: z.array(zTheme),
    packaged: z.array(zPackagedTheme),
    activeId: z.uuid().nullable()
});

export const zThinkingLevel = z.enum([
    'off',
    'on',
    'low',
    'medium',
    'high'
]);

export const zAiProviderKind = z.object({
    kind: z.string(),
    label: z.string(),
    baseUrl: z.string().nullable(),
    editableUrl: z.boolean(),
    keysUrl: z.string().nullable(),
    options: z.array(z.object({
        key: z.string(),
        label: z.string(),
        hint: z.string()
    })),
    params: z.array(z.object({
        key: z.string(),
        label: z.string(),
        hint: z.string()
    })),
    group: z.enum([
        'russia',
        'abroad',
        'local',
        'custom',
        'other'
    ]),
    keyOptional: z.boolean(),
    privateAddress: z.boolean(),
    source: z.string(),
    thinkingLevels: z.array(zThinkingLevel),
    unservedRoles: z.array(z.enum([
        'chat',
        'fast',
        'search',
        'vision',
        'voice',
        'image',
        'tts'
    ]))
});

export const zAiProviderKindList = z.object({
    kinds: z.array(zAiProviderKind)
});

export const zAiRole = z.object({
    role: z.enum([
        'chat',
        'fast',
        'search',
        'vision',
        'voice',
        'image',
        'tts'
    ]),
    providerId: z.uuid(),
    providerName: z.string(),
    shared: z.boolean(),
    model: z.string(),
    detected: z.object({
        vision: z.boolean(),
        search: z.boolean(),
        pdf: z.boolean(),
        audio: z.boolean(),
        tools: z.boolean().nullable(),
        reasoning: z.boolean().nullable(),
        contextTokens: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
    }),
    overrides: z.object({
        vision: z.boolean().nullable(),
        search: z.boolean().nullable(),
        pdf: z.boolean().nullable(),
        audio: z.boolean().nullable(),
        tools: z.boolean().nullable(),
        reasoning: z.boolean().nullable(),
        contextTokens: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
    }),
    effective: z.object({
        vision: z.boolean(),
        search: z.boolean(),
        pdf: z.boolean(),
        audio: z.boolean(),
        tools: z.boolean(),
        reasoning: z.boolean().nullable(),
        contextTokens: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
    }),
    fallbacks: z.array(z.object({
        providerId: z.uuid(),
        model: z.string().min(1).max(200),
        providerName: z.string()
    })),
    thinking: zThinkingLevel.nullable(),
    dailyLimit: z.int().gt(0).lte(9007199254740991).nullable(),
    prices: z.object({
        inputPerM: z.number().nullable(),
        cachedPerM: z.number().nullable(),
        outputPerM: z.number().nullable(),
        perMinute: z.number().nullable(),
        currency: z.enum(['USD', 'RUB'])
    }),
    listedPrices: z.object({
        inputPerM: z.number().nullable(),
        outputPerM: z.number().nullable(),
        perMinute: z.number().nullable(),
        currency: z.enum(['USD', 'RUB']),
        asOf: z.string().nullable()
    }).nullable()
});

export const zAiRoleList = z.object({
    roles: z.array(zAiRole)
});

export const zConversation = z.object({
    id: z.uuid(),
    kind: z.enum(['main', 'chat']),
    mode: z.enum([
        'hub',
        'memory',
        'clean'
    ]),
    title: z.string().nullable(),
    model: zModelChoice.nullable(),
    thinking: zThinkingLevel.nullable(),
    webSearch: z.boolean(),
    confirmation: zConfirmationLevel,
    pinned: z.boolean(),
    archived: z.boolean(),
    updatedAt: z.iso.datetime(),
    project: zConversationProject.nullable()
});

export const zChatSearch = z.object({
    results: z.array(z.object({
        conversation: zConversation,
        messageId: z.uuid().nullable(),
        snippet: z.string().nullable()
    }))
});

export const zConversationListItem = z.object({
    id: z.uuid(),
    kind: z.enum(['main', 'chat']),
    mode: z.enum([
        'hub',
        'memory',
        'clean'
    ]),
    title: z.string().nullable(),
    model: zModelChoice.nullable(),
    thinking: zThinkingLevel.nullable(),
    webSearch: z.boolean(),
    confirmation: zConfirmationLevel,
    pinned: z.boolean(),
    archived: z.boolean(),
    updatedAt: z.iso.datetime(),
    project: zConversationProject.nullable(),
    preview: z.string().nullable(),
    failed: z.boolean(),
    unread: z.boolean()
});

export const zConversationList = z.object({
    conversations: z.array(zConversationListItem)
});

export const zProjectDetail = z.object({
    project: zProject,
    files: z.array(zArtifact),
    chats: z.array(zConversationListItem),
    memory: z.string().nullable(),
    records: z.array(zProjectRecord),
    recordCount: z.int().gte(0).lte(9007199254740991)
});

export const zSetAiRoleBody = z.object({
    providerId: z.uuid(),
    model: z.string().min(1).max(200),
    capabilityOverrides: z.object({
        vision: z.boolean().nullish(),
        search: z.boolean().nullish(),
        pdf: z.boolean().nullish(),
        audio: z.boolean().nullish(),
        tools: z.boolean().nullish(),
        reasoning: z.boolean().nullish(),
        contextTokens: z.int().gte(1000).lte(10000000).nullish()
    }).optional(),
    fallbacks: z.array(z.object({
        providerId: z.uuid(),
        model: z.string().min(1).max(200)
    })).max(2).optional(),
    thinking: zThinkingLevel.nullish(),
    dailyLimit: z.int().gte(1).lte(1000).nullish(),
    prices: z.object({
        inputPerM: z.number().gte(0).nullish(),
        cachedPerM: z.number().gte(0).nullish(),
        outputPerM: z.number().gte(0).nullish(),
        perMinute: z.number().gte(0).nullish(),
        currency: z.enum(['USD', 'RUB']).optional()
    }).optional()
});

export const zToolActivity = z.object({
    id: z.uuid(),
    runId: z.uuid(),
    name: z.string(),
    kind: z.enum([
        'read',
        'write',
        'destructive',
        'plan',
        'ask'
    ]),
    status: z.enum([
        'pending',
        'ok',
        'error',
        'declined',
        'expired',
        'undone'
    ]),
    title: z.string(),
    working: z.boolean(),
    undoable: z.boolean(),
    withoutCard: z.boolean(),
    artifact: zArtifactRef.nullable(),
    view: z.record(z.string(), z.unknown()).nullable(),
    card: z.object({
        preview: z.record(z.string(), z.unknown()).nullable(),
        answer: z.string().nullable(),
        decidedAt: z.iso.datetime().nullable()
    }).nullable(),
    createdAt: z.iso.datetime()
});

export const zMessageList = z.object({
    talk: zConversationTalk.nullable(),
    messages: z.array(zMessage),
    toolCalls: z.array(zToolActivity),
    hasNewer: z.boolean(),
    activeRunId: z.uuid().nullable(),
    interruptedRunId: z.uuid().nullable()
});

export const zToolCallDecisionBody = z.object({
    approve: z.boolean()
});

export const zToolPreview = z.union([
    z.object({
        kind: z.literal('summary'),
        text: z.string()
    }),
    z.object({
        kind: z.literal('properties'),
        rows: z.array(z.object({
            label: z.string(),
            value: z.string()
        }))
    }),
    z.object({
        kind: z.literal('plan'),
        steps: z.array(z.object({
            text: z.string(),
            action: z.enum([
                'read',
                'write',
                'delete'
            ]),
            status: z.enum([
                'pending',
                'in_progress',
                'done',
                'skipped'
            ])
        }))
    }),
    z.object({
        kind: z.literal('question'),
        question: z.string(),
        options: z.array(z.string()),
        multiple: z.boolean(),
        allowCustom: z.boolean()
    })
]);

export const zToolCall = z.object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    kind: z.enum([
        'read',
        'write',
        'destructive',
        'plan',
        'ask'
    ]),
    status: z.enum([
        'pending',
        'ok',
        'error',
        'declined',
        'expired',
        'undone'
    ]),
    preview: zToolPreview.nullable(),
    reversible: z.boolean(),
    undoUntil: z.iso.datetime().nullable(),
    group: z.string().nullable()
});

export const zAgentRun = z.object({
    id: z.uuid(),
    status: z.enum([
        'queued',
        'running',
        'awaiting_confirmation',
        'completed',
        'failed',
        'stopped',
        'interrupted'
    ]),
    steps: z.int().gte(-9007199254740991).lte(9007199254740991),
    errorCode: z.string().nullable(),
    errorParams: z.record(z.string(), z.union([
        z.string(),
        z.number(),
        z.boolean()
    ])).nullable(),
    errorDetail: z.string().nullable(),
    toolCalls: z.array(zToolCall)
});

export const zHomeDrafts = z.object({
    drafts: z.array(z.object({
        call: zToolCall,
        conversationId: z.uuid(),
        createdAt: z.iso.datetime()
    }))
});

export const zPendingToolCalls = z.object({
    toolCalls: z.array(zToolCall)
});

export const zToolCallDecision = z.object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    kind: z.enum([
        'read',
        'write',
        'destructive',
        'plan',
        'ask'
    ]),
    status: z.enum([
        'pending',
        'ok',
        'error',
        'declined',
        'expired',
        'undone'
    ]),
    preview: zToolPreview.nullable(),
    reversible: z.boolean(),
    undoUntil: z.iso.datetime().nullable(),
    group: z.string().nullable(),
    continuationRunId: z.uuid().nullable()
});

export const zTotpCode = z.object({
    code: z.string().regex(/^\d{6}$/)
});

export const zTotpEnabled = z.object({
    recoveryCodes: z.array(z.string())
});

export const zTotpSetup = z.object({
    secret: z.string(),
    otpauthUrl: z.string()
});

export const zTour = z.object({
    seen: z.array(z.string()),
    done: z.boolean()
});

export const zTourFinish = z.object({
    skipped: z.boolean()
});

export const zTourStepPassed = z.object({
    step: z.string().max(48).regex(/^[a-z][a-z0-9-]*(:[a-z][a-z0-9-]*)?$/)
});

export const zTranscribeBody = z.object({
    contentBase64: z.string().min(1).max(35000000),
    mime: z.string().max(120).optional().default('audio/webm'),
    fileName: z.string().max(255).optional().default('voice.webm')
});

export const zTranscript = z.object({
    text: z.string()
});

export const zTrustModulePackage = z.object({
    confirmUnsigned: z.boolean().optional().default(false)
});

export const zTrustModuleResult = z.object({
    id: z.uuid(),
    moduleId: z.string(),
    slug: z.string(),
    name: z.object({
        ru: z.string(),
        en: z.string()
    }),
    description: z.object({
        ru: z.string(),
        en: z.string()
    }),
    version: z.string(),
    author: z.string(),
    license: z.string(),
    tile: z.object({
        color: z.string(),
        icon: z.string()
    }),
    trust: z.enum([
        'builtin',
        'trusted',
        'isolated'
    ]),
    status: z.enum([
        'installed',
        'active',
        'disabled',
        'error'
    ]),
    lastError: z.string().nullable(),
    signature: z.enum([
        'signed',
        'unsigned',
        'invalid'
    ]),
    publisherKey: z.string().nullable(),
    official: z.boolean(),
    permissions: z.array(z.object({
        id: z.enum([
            'network',
            'web',
            'secrets',
            'vault',
            'attachments',
            'oauth',
            'ai',
            'aiProvider',
            'scheduler',
            'artifacts',
            'notify',
            'notifyUrgent',
            'events',
            'modules',
            'telegramInbox',
            'memory',
            'calendar',
            'calendarWrite',
            'shares'
        ]),
        items: z.array(z.string()),
        elevated: z.boolean(),
        limit: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
    })),
    grants: z.array(z.object({
        id: z.enum([
            'artifacts',
            'aiProvider',
            'attachments'
        ]),
        hosts: z.array(z.string()),
        grantedAt: z.iso.datetime().nullable()
    })),
    configurable: z.boolean(),
    dependencies: z.record(z.string(), z.string()),
    installedAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    confirmation: z.enum(['done', 'telegram'])
});

export const zUpdateAiProviderBody = z.object({
    name: z.string().min(1).max(80),
    apiKey: z.string().max(500).optional(),
    baseUrl: z.string().max(300).optional(),
    options: z.record(z.string(), z.boolean()).optional(),
    params: z.record(z.string(), z.string().max(200)).optional(),
    allowPrivateAddress: z.boolean().optional()
});

export const zUpdateArtifactBody = z.object({
    title: z.string().min(1).max(200).optional(),
    tags: z.array(z.string().min(1).max(40)).max(10).optional(),
    pinned: z.boolean().optional()
});

export const zUpdateCalendar = z.object({
    name: z.string().min(1).max(60).optional(),
    color: z.enum([
        'amber',
        'rose',
        'orange',
        'lime',
        'emerald',
        'teal',
        'sky',
        'indigo',
        'violet',
        'slate'
    ]).optional().default('amber'),
    isDefault: z.boolean().optional().default(false)
});

export const zUpdateCalendarEvent = z.object({
    calendarId: z.uuid().optional(),
    title: z.string().min(1).max(200).optional(),
    notes: z.string().max(4000).optional(),
    location: z.string().max(300).optional(),
    allDay: z.boolean().optional(),
    start: z.string().optional(),
    end: z.string().optional(),
    timeZone: z.string().min(1).max(64).optional(),
    rrule: z.string().min(1).max(300).nullish(),
    busy: z.boolean().optional(),
    reminders: z.array(z.int().gte(-1439).lte(40320)).max(5).optional(),
    ref: z.object({
        type: z.string().min(1).max(60),
        id: z.string().min(1).max(120)
    }).nullish(),
    scope: z.enum(['all', 'this']).optional().default('all'),
    occurrence: z.string().optional()
});

export const zUpdateConversationBody = z.object({
    title: z.string().min(1).max(80).nullish(),
    mode: z.enum([
        'hub',
        'memory',
        'clean'
    ]).optional(),
    model: zModelChoiceInput.nullish(),
    thinking: zThinkingLevel.nullish(),
    webSearch: z.boolean().optional(),
    archived: z.boolean().optional(),
    pinned: z.boolean().optional(),
    projectId: z.uuid().nullish()
});

export const zUpdateJob = z.object({
    title: z.string().min(1).max(120).optional(),
    instruction: z.string().min(1).max(4000).optional(),
    rrule: z.string().min(1).max(200).optional(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    timeZone: z.string().min(1).max(64).optional(),
    skipHolidays: z.boolean().optional(),
    modelRole: z.enum(['chat', 'fast']).optional(),
    sources: z.array(z.string().min(1).max(300)).max(20).optional(),
    delivery: z.enum(['main', 'chat']).optional(),
    format: z.enum([
        'auto',
        'digest',
        'text',
        'file'
    ]).optional(),
    runBudgetRub: z.number().gt(0).lte(100000).nullish(),
    monthBudgetRub: z.number().gt(0).lte(100000).nullish(),
    adjustments: z.string().max(2000).optional(),
    paused: z.boolean().optional(),
    pausedUntil: z.iso.date().nullish()
});

export const zUpdateProjectBody = z.object({
    title: z.string().min(1).max(80).optional(),
    instruction: z.string().max(8000).optional(),
    tag: z.string().max(30).optional(),
    mode: z.enum([
        'hub',
        'memory',
        'clean'
    ]).optional(),
    model: zModelChoiceInput.nullish(),
    pinned: z.boolean().optional()
});

export const zUpdateSharedCalendarEvent = z.object({
    calendarId: z.uuid().optional(),
    title: z.string().min(1).max(200).optional(),
    notes: z.string().max(4000).optional(),
    location: z.string().max(300).optional(),
    allDay: z.boolean().optional(),
    start: z.string().optional(),
    end: z.string().optional(),
    timeZone: z.string().min(1).max(64).optional(),
    rrule: z.string().min(1).max(300).nullish(),
    busy: z.boolean().optional(),
    reminders: z.array(z.int().gte(-1439).lte(40320)).max(5).optional(),
    ref: z.object({
        type: z.string().min(1).max(60),
        id: z.string().min(1).max(120)
    }).nullish(),
    scope: z.enum(['all', 'this']).optional().default('all'),
    occurrence: z.string().optional()
});

export const zUpdateWebSourceBody = z.object({
    title: z.string().min(1).max(80).optional(),
    url: z.string().max(2000).optional(),
    enabled: z.boolean().optional()
});

export const zUploadAttachmentBody = z.object({
    fileName: z.string().min(1).max(255),
    mime: z.string().max(120).optional().default(''),
    contentBase64: z.string().min(1).max(35000000),
    conversationId: z.uuid().optional()
});

export const zUsageBreakdown = z.object({
    by: z.enum([
        'role',
        'model',
        'provider',
        'source'
    ]),
    rows: z.array(z.object({
        key: z.string(),
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        calls: z.int().gte(-9007199254740991).lte(9007199254740991),
        tokens: z.int().gte(-9007199254740991).lte(9007199254740991),
        unknown: z.int().gte(-9007199254740991).lte(9007199254740991)
    }))
});

export const zUsageModuleCalls = z.object({
    calls: z.array(z.object({
        id: z.uuid(),
        createdAt: z.iso.datetime(),
        automation: z.string().nullable(),
        role: z.enum([
            'chat',
            'fast',
            'search',
            'vision',
            'voice',
            'image',
            'tts'
        ]),
        model: z.string(),
        tokens: z.int().gte(-9007199254740991).lte(9007199254740991),
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        unknown: z.boolean()
    })),
    older: z.boolean()
});

export const zUsageSummary = z.object({
    today: z.object({
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        unknown: z.int().gte(-9007199254740991).lte(9007199254740991)
    }),
    period: z.object({
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        unknown: z.int().gte(-9007199254740991).lte(9007199254740991)
    }),
    periodStart: z.iso.datetime(),
    periodEnd: z.iso.datetime(),
    forecastRub: z.number().nullable(),
    forecastUsd: z.number().nullable(),
    forecastBilled: z.number().nullable(),
    units: z.array(z.string()),
    exhaustedAt: z.iso.datetime().nullable(),
    dailyLimitRub: z.number().nullable(),
    periodLimitRub: z.number().nullable(),
    exhausted: z.enum(['day', 'period']).nullable(),
    days: z.array(z.object({
        date: z.string(),
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        unknown: z.int().gte(-9007199254740991).lte(9007199254740991)
    }))
});

export const zUsageTarget = z.object({
    key: z.string(),
    title: z.string(),
    moduleName: z.string().nullable(),
    rub: z.number(),
    usd: z.number(),
    billed: z.number(),
    calls: z.int().gte(-9007199254740991).lte(9007199254740991),
    tokens: z.int().gte(-9007199254740991).lte(9007199254740991),
    unknown: z.int().gte(-9007199254740991).lte(9007199254740991),
    dailyLimitRub: z.number().nullable(),
    periodLimitRub: z.number().nullable(),
    todayRub: z.number(),
    periodRub: z.number(),
    exhausted: z.enum(['day', 'period']).nullable(),
    dailyTokens: z.int().gte(-9007199254740991).lte(9007199254740991).nullable(),
    tokensToday: z.int().gte(-9007199254740991).lte(9007199254740991).nullable()
});

export const zUsageTargets = z.object({
    modules: z.array(zUsageTarget),
    automations: z.array(zUsageTarget)
});

export const zUsageTop = z.object({
    chats: z.array(z.object({
        id: z.uuid(),
        title: z.string().nullable(),
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        calls: z.int().gte(-9007199254740991).lte(9007199254740991),
        unknown: z.int().gte(-9007199254740991).lte(9007199254740991)
    })),
    jobs: z.array(z.object({
        id: z.uuid(),
        title: z.string().nullable(),
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        calls: z.int().gte(-9007199254740991).lte(9007199254740991),
        unknown: z.int().gte(-9007199254740991).lte(9007199254740991)
    }))
});

export const zViewActionBody = z.object({
    action: z.union([
        z.object({
            tool: z.string().min(1).max(120),
            input: z.unknown().optional()
        }),
        z.object({
            open: z.string().min(1).max(120),
            params: z.unknown().optional()
        })
    ])
});

export const zViewActionResult = z.object({
    outcome: z.enum([
        'done',
        'pending',
        'failed'
    ]),
    toolCall: zToolCall
});

export const zVoiceReplies = z.object({
    mode: z.enum([
        'never',
        'command',
        'voice',
        'always'
    ]),
    voice: z.string().min(1).max(60),
    speed: z.number().gte(0.5).lte(2)
});

export const zVoiceRepliesInput = z.object({
    mode: z.enum([
        'never',
        'command',
        'voice',
        'always'
    ]),
    voice: z.string().min(1).max(60),
    speed: z.number().gte(0.5).lte(2)
});

export const zWebSource = z.object({
    id: z.uuid(),
    slug: z.string(),
    title: z.string(),
    url: z.string(),
    enabled: z.boolean(),
    createdAt: z.iso.datetime()
});

export const zWebSourceList = z.object({
    builtin: z.array(zBuiltinSource),
    custom: z.array(zWebSource)
});

export const zWelcome = z.object({
    step: z.int().gte(-9007199254740991).lte(9007199254740991),
    steps: z.array(z.string()),
    done: z.boolean()
});

export const zWelcomeProgress = z.object({
    step: z.int().gte(0).lte(5)
});

/**
 * Name and version of this instance
 */
export const zGetSystemInfoResponse = zSystemInfo;

/**
 * Installed modules and what each is to this account
 */
export const zListMyModulesResponse = zMyModuleList;

export const zSwitchMyModuleBody = zSwitchMyModule;

export const zSwitchMyModulePath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Switch a module on or off for this account alone
 */
export const zSwitchMyModuleResponse = zMyModuleList;

/**
 * Active modules with their frontend entry points
 */
export const zListModuleRegistryResponse = zModuleRegistry;

/**
 * What waits for the owner in each module (overdue, unanswered), for the menu
 */
export const zListModuleCountersResponse = zModuleCounters;

/**
 * Installed packages with trust level, signature, permissions, status and last error
 */
export const zListModulePackagesResponse = zModulePackageList;

export const zInstallModulePackageBody = zInstallModulePackage;

/**
 * Install a package from a .mosaicmod file, or update an installed one
 */
export const zInstallModulePackageResponse = zModulePackage;

export const zReviewModulePackageBody = zReviewModulePackage;

/**
 * What installing a package file would ask of the owner: rights against the installed version, signature and needed modules; nothing is installed
 */
export const zReviewModulePackageResponse = zModulePackageReview;

export const zEnableModulePackagePath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Switch a package on
 */
export const zEnableModulePackageResponse = zModulePackage;

export const zDisableModulePackagePath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Switch a package off; its data stays
 */
export const zDisableModulePackageResponse = zModulePackage;

export const zTrustModulePackageBody = zTrustModulePackage;

export const zTrustModulePackagePath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Promote an isolated package to trusted: its backend then runs inside the hub
 */
export const zTrustModulePackageResponse = zTrustModuleResult;

export const zRevokeModulePermissionPath = z.object({
    grant: z.enum([
        'artifacts',
        'aiProvider',
        'attachments'
    ]),
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Take a right back from an isolated package; its very next call is refused
 */
export const zRevokeModulePermissionResponse = zModulePackage;

export const zGrantModulePermissionPath = z.object({
    grant: z.enum([
        'artifacts',
        'aiProvider',
        'attachments'
    ]),
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Allow an isolated package a right it declares: the artifact library or an AI provider
 */
export const zGrantModulePermissionResponse = zModulePackage;

export const zRemoveModulePackagePath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Remove a package and its files; its data in schema mod_<slug> stays
 */
export const zRemoveModulePackageResponse = z.void();

export const zRemoveModulePackageWithDataPath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Remove a package, its files and its data: the schema mod_<slug> is dropped
 */
export const zRemoveModulePackageWithDataResponse = z.void();

/**
 * Modules the agent wrote and built, with the rights each build asks for
 */
export const zListModuleSourcesResponse = zModuleSourceList;

export const zGetModuleSourceFilesPath = z.object({
    name: z.string().regex(/^[a-z][a-z0-9-]{1,24}$/)
});

/**
 * The sources of a module the agent wrote, to be read before installing
 */
export const zGetModuleSourceFilesResponse = zModuleSourceFiles;

export const zInstallModuleSourceBody = zInstallModuleSource;

export const zInstallModuleSourcePath = z.object({
    name: z.string().regex(/^[a-z][a-z0-9-]{1,24}$/)
});

/**
 * Install the build of a module the agent wrote; it always runs isolated
 */
export const zInstallModuleSourceResponse = zModulePackage;

export const zDiscardModuleSourcePath = z.object({
    name: z.string().regex(/^[a-z][a-z0-9-]{1,24}$/)
});

/**
 * Delete the sources and builds of a module the agent wrote; an installed one stays
 */
export const zDiscardModuleSourceResponse = z.void();

export const zGetModuleSettingsPath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * The settings form of a module; secrets only say whether they are set
 */
export const zGetModuleSettingsResponse = zModuleSettingsForm;

export const zSaveModuleSettingsBody = zSaveModuleSettings;

export const zSaveModuleSettingsPath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Save settings and secrets of a module; nothing is written unless every value fits
 */
export const zSaveModuleSettingsResponse = zModuleSettingsForm;

export const zListNotificationsQuery = z.object({
    limit: z.int().gte(1).lte(100).optional().default(30)
});

/**
 * The newest notifications and how many are unread
 */
export const zListNotificationsResponse = zNotificationList;

/**
 * Quiet hours and focus mode for Telegram messages
 */
export const zGetNotificationSettingsResponse = zNotificationSettings;

export const zSetNotificationSettingsBody = zNotificationSettingsBody;

/**
 * Set the daily quiet window; critical messages still go through
 */
export const zSetNotificationSettingsResponse = zNotificationSettings;

export const zSetNotificationFocusBody = zNotificationFocus;

/**
 * Hold Telegram messages back for a while, or end that early
 */
export const zSetNotificationFocusResponse = zNotificationSettings;

/**
 * Mark every notification read
 */
export const zMarkAllNotificationsReadResponse = zNotificationsMarked;

export const zMarkNotificationReadPath = z.object({
    id: z.uuid()
});

/**
 * Mark one notification read
 */
export const zMarkNotificationReadResponse = zNotificationsMarked;

export const zRemoveNotificationPath = z.object({
    id: z.uuid()
});

/**
 * Take a notification out of the list; one not yet sent to Telegram is not sent
 */
export const zRemoveNotificationResponse = zNotificationsRemoved;

export const zRunNotificationActionPath = z.object({
    index: z.int().gte(0).lte(3),
    id: z.uuid()
});

/**
 * Press a button of a notification that runs a tool, under the write policy of the agent
 */
export const zRunNotificationActionResponse = zNotificationActionResult;

/**
 * Jobs and repeating schedules that run on their own
 */
export const zListAutomationsResponse = zAutomationList;

export const zUpdateAutomationBody = zAutomationPatch;

export const zUpdateAutomationPath = z.object({
    id: z.uuid()
});

/**
 * Pause or resume an automation, move the time of a daily job or skip public holidays
 */
export const zUpdateAutomationResponse = zAutomation;

export const zRunModuleAutomationPath = z.object({
    key: z.string().regex(/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/),
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * Start an automation of a module now, whatever its schedule says
 */
export const zRunModuleAutomationResponse = zAutomationRun;

export const zSearchQuery = z.object({
    q: z.string().min(1).max(200),
    limit: z.int().gte(1).lte(20).optional().default(8)
});

/**
 * Search the modules, chats, projects, artifacts, the calendar, memory files and jobs
 */
export const zSearchResponse = zSearchResults;

export const zListAuditQuery = z.object({
    category: z.string().max(60).optional(),
    source: z.enum([
        'web',
        'miniapp',
        'telegram',
        'agent',
        'automation',
        'module',
        'mcp',
        'api',
        'system'
    ]).optional(),
    moduleId: z.string().max(60).optional(),
    result: z.enum(['success', 'failed']).optional(),
    q: z.string().max(100).optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    performer: z.enum([
        'owner',
        'agent',
        'system'
    ]).optional(),
    cursor: z.uuid().optional(),
    limit: z.int().gte(1).lte(100).optional().default(30)
});

/**
 * Audit entries, newest first, with filters and a cursor
 */
export const zListAuditResponse = zAuditList;

export const zExportAuditBody = zAuditExportRequest;

/**
 * The entries that match the filters as a CSV or JSON file
 */
export const zExportAuditResponse = zAuditExport;

export const zListAdminAuditQuery = z.object({
    accountId: z.uuid().optional(),
    cursor: z.uuid().optional(),
    limit: z.int().gte(1).lte(100).optional().default(30)
});

/**
 * What administrators did to accounts and to the hub: who, what, when and to whom, never content
 */
export const zListAdminAuditResponse = zAdminAuditList;

/**
 * How long the audit log is kept and how much it holds
 */
export const zGetAuditStorageResponse = zAuditStorage;

export const zUpdateAuditStorageBody = zAuditStorageUpdate;

/**
 * Choose how long the audit log is kept; null goes back to the default of the server. Shortening it needs a fresh code while the second factor is on
 */
export const zUpdateAuditStorageResponse = zAuditStorage;

export const zGetAuditEntryPath = z.object({
    id: z.uuid()
});

/**
 * One audit entry
 */
export const zGetAuditEntryResponse = zAuditEntry;

export const zGetUsageSummaryQuery = z.object({
    days: z.int().gte(1).lte(90).optional().default(30),
    unit: z.string().max(20).optional()
});

/**
 * Spending today and in the budget period, a forecast and a daily series
 */
export const zGetUsageSummaryResponse = zUsageSummary;

export const zGetUsageTopQuery = z.object({
    days: z.int().gte(1).lte(90).optional().default(30),
    unit: z.string().max(20).optional()
});

/**
 * The dearest chats and jobs of the last days
 */
export const zGetUsageTopResponse = zUsageTop;

export const zGetUsageBreakdownQuery = z.object({
    days: z.int().gte(1).lte(90).optional().default(30),
    unit: z.string().max(20).optional(),
    by: z.enum([
        'role',
        'model',
        'provider',
        'source'
    ]).optional().default('model')
});

/**
 * The spending of the last days cut by role, model, provider or source
 */
export const zGetUsageBreakdownResponse = zUsageBreakdown;

export const zGetUsageTargetsQuery = z.object({
    days: z.int().gte(1).lte(90).optional().default(30),
    unit: z.string().max(20).optional()
});

/**
 * What modules and automations spent in the last days and the limits of their own
 */
export const zGetUsageTargetsResponse = zUsageTargets;

export const zGetModuleCallsPath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

export const zGetModuleCallsQuery = z.object({
    days: z.int().gte(1).lte(90).optional().default(30),
    unit: z.string().max(20).optional()
});

/**
 * The latest model calls of one module
 */
export const zGetModuleCallsResponse = zUsageModuleCalls;

export const zSetSpendingLimitBody = zSpendingLimitInput;

/**
 * Set the limits of one module or automation in roubles; both empty removes them
 */
export const zSetSpendingLimitResponse = zSpendingLimit;

/**
 * The spending limits
 */
export const zGetBudgetResponse = zBudget;

export const zSetBudgetBody = zBudgetInput;

/**
 * Set the daily, period and per answer limits in roubles; null removes a limit
 */
export const zSetBudgetResponse = zBudget;

export const zListAutomationRunsQuery = z.object({
    status: z.enum([
        'running',
        'completed',
        'failed',
        'skipped'
    ]).optional(),
    cursor: z.uuid().optional(),
    limit: z.int().gte(1).lte(100).optional().default(30)
});

/**
 * The journal of automations, the skipped runs with their reason, newest first
 */
export const zListAutomationRunsResponse = zAutomationLogList;

/**
 * Background queues with their counts and latest failures
 */
export const zListQueuesResponse = zQueueList;

export const zListLogsQuery = z.object({
    level: z.enum(['warn', 'error']).optional(),
    process: z.string().max(30).optional(),
    moduleId: z.string().max(60).optional(),
    q: z.string().max(100).optional(),
    cursor: z.uuid().optional(),
    limit: z.int().gte(1).lte(100).optional().default(30)
});

/**
 * Warnings and errors of the api, the worker and modules, newest first
 */
export const zListLogsResponse = zLogList;

export const zListRunsQuery = z.object({
    runId: z.uuid().optional(),
    status: z.enum([
        'queued',
        'running',
        'awaiting_confirmation',
        'completed',
        'failed',
        'stopped',
        'interrupted'
    ]).optional(),
    cursor: z.uuid().optional(),
    limit: z.int().gte(1).lte(100).optional().default(30)
});

/**
 * Runs of the agent with their steps, tools, status and error
 */
export const zListRunsResponse = zRunList;

/**
 * The sections a token can be granted, their levels and what each needs
 */
export const zListApiTokenSectionsResponse = zApiTokenSectionList;

/**
 * Active API tokens
 */
export const zListApiTokensResponse = zApiTokenList;

export const zCreateApiTokenBody = zCreateApiToken;

/**
 * Create a token; the secret is in this answer only
 */
export const zCreateApiTokenResponse = zCreatedApiToken;

export const zRevokeApiTokenPath = z.object({
    id: z.uuid()
});

/**
 * Revoke a token; it stops working at once
 */
export const zRevokeApiTokenResponse = z.void();

export const zListArtifactsQuery = z.object({
    q: z.string().max(200).optional(),
    kind: z.enum([
        'document',
        'html',
        'code',
        'table',
        'diagram',
        'image',
        'audio',
        'pdf',
        'file'
    ]).optional(),
    source: z.enum([
        'owner',
        'agent',
        'job',
        'module'
    ]).optional(),
    moduleId: z.string().max(60).optional(),
    conversationId: z.uuid().optional(),
    tag: z.string().max(40).optional(),
    pinned: z.enum(['true', 'false']).optional(),
    trashed: z.enum(['true', 'false']).optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    sort: z.enum([
        'updated',
        'title',
        'size'
    ]).optional().default('updated'),
    limit: z.int().gte(1).lte(100).optional().default(48),
    offset: z.int().gte(0).lte(9007199254740991).optional().default(0)
});

/**
 * The library, or the trash, with filters and search
 */
export const zListArtifactsResponse = zArtifactList;

export const zCreateArtifactBody2 = zCreateArtifactBody;

/**
 * Add a document or a file to the library
 */
export const zCreateArtifactResponse = zArtifact;

/**
 * How much of the storage quota the artifacts use
 */
export const zGetArtifactUsageResponse = zArtifactUsage;

export const zListArtifactOriginsQuery = z.object({
    trashed: z.enum(['true', 'false']).optional()
});

/**
 * The modules and chats the artifacts come from, for the filters
 */
export const zListArtifactOriginsResponse = zArtifactOrigins;

export const zDownloadArtifactArchiveQuery = z.object({
    ids: z.string()
});

/**
 * The latest versions of several artifacts as one zip
 */
export const zDownloadArtifactArchiveResponse = z.string();

export const zBulkArtifactsBody2 = zBulkArtifactsBody;

/**
 * Trash, restore, delete for good, pin or tag many artifacts
 */
export const zBulkArtifactsResponse = zArtifactsAffected;

/**
 * Delete everything in the trash for good
 */
export const zEmptyArtifactTrashResponse = zArtifactsAffected;

export const zGetArtifactPath = z.object({
    id: z.uuid()
});

export const zGetArtifactQuery = z.object({
    version: z.int().gt(0).lte(9007199254740991).optional()
});

/**
 * One artifact with the text of a version (the latest by default)
 */
export const zGetArtifactResponse = zArtifactDetail;

export const zUpdateArtifactBody2 = zUpdateArtifactBody;

export const zUpdateArtifactPath = z.object({
    id: z.uuid()
});

/**
 * Rename, tag, pin or unpin an artifact
 */
export const zUpdateArtifactResponse = zArtifact;

export const zListArtifactVersionsPath = z.object({
    id: z.uuid()
});

/**
 * The history of an artifact, newest first
 */
export const zListArtifactVersionsResponse = zArtifactVersionList;

export const zAddArtifactVersionBody = zNewArtifactVersionBody;

export const zAddArtifactVersionPath = z.object({
    id: z.uuid()
});

/**
 * Save a new version of an artifact
 */
export const zAddArtifactVersionResponse = zArtifact;

export const zRestoreArtifactVersionBody2 = zRestoreArtifactVersionBody;

export const zRestoreArtifactVersionPath = z.object({
    id: z.uuid()
});

/**
 * Go back to an earlier version; it becomes the newest one
 */
export const zRestoreArtifactVersionResponse = zArtifact;

export const zDownloadArtifactPath = z.object({
    id: z.uuid()
});

export const zDownloadArtifactQuery = z.object({
    version: z.int().gt(0).lte(9007199254740991).optional()
});

/**
 * The file of a version in its original format
 */
export const zDownloadArtifactResponse = z.string();

export const zExportArtifactPath = z.object({
    id: z.uuid()
});

export const zExportArtifactQuery = z.object({
    version: z.int().gt(0).lte(9007199254740991).optional(),
    format: z.enum(['docx', 'pdf'])
});

/**
 * A Markdown document as a Word or PDF file
 */
export const zExportArtifactResponse = z.string();

/**
 * Queue an export of everything of the owner: chats and memory in Markdown, artifacts, module data in JSON
 */
export const zRequestDataExportResponse = zDataExport;

/**
 * The latest exports and whether each can still be downloaded
 */
export const zListDataExportsResponse = zDataExportList;

export const zDownloadDataExportPath = z.object({
    id: z.uuid()
});

/**
 * The zip of a ready export, for 24 hours after it was built (needs a fresh code)
 */
export const zDownloadDataExportResponse = z.string();

export const zDeleteDataBody = zDeleteDataRequest;

/**
 * Delete all data (module secrets included), one module's data or everything before a date; the account and provider settings stay
 */
export const zDeleteDataResponse = zDataDeleted;

/**
 * Download instance and account settings encrypted with the instance key
 */
export const zExportSettingsArchiveResponse = z.string();

export const zImportSettingsArchiveBody = zImportSettingsArchive;

/**
 * Merge an encrypted settings archive and reseal its secrets under this instance key
 */
export const zImportSettingsArchiveResponse = zImportedSettings;

/**
 * The memory files with their first line
 */
export const zListMemoryFilesResponse = zMemoryFileList;

export const zDeleteMemoryFileQuery = z.object({
    path: z.string().max(120).regex(/^[a-z0-9][a-z0-9 _-]*(\/[a-z0-9][a-z0-9 _-]*){0,2}\.md$/)
});

/**
 * Remove a file; its versions are kept
 */
export const zDeleteMemoryFileResponse = z.void();

export const zGetMemoryFileQuery = z.object({
    path: z.string().max(120).regex(/^[a-z0-9][a-z0-9 _-]*(\/[a-z0-9][a-z0-9 _-]*){0,2}\.md$/)
});

/**
 * One memory file with its versions
 */
export const zGetMemoryFileResponse = zMemoryFile;

export const zWriteMemoryFileBody = zMemoryWrite;

/**
 * Create a file or replace its text; the old text stays as a version
 */
export const zWriteMemoryFileResponse = zMemoryFileInfo;

export const zGetMemoryChangePath = z.object({
    toolCallId: z.uuid()
});

/**
 * What one call of a memory tool changed or proposes, as two texts to compare
 */
export const zGetMemoryChangeResponse = zMemoryChange;

export const zRestoreMemoryVersionBody = zMemoryRestore;

/**
 * Put an earlier text of a file back, as a new version
 */
export const zRestoreMemoryVersionResponse = zMemoryFileInfo;

/**
 * Where the first-run wizard stands
 */
export const zGetOnboardingResponse = zOnboarding;

export const zSetOnboardingStepBody = zOnboardingProgress;

/**
 * Remember the step the wizard is on
 */
export const zSetOnboardingStepResponse = zOnboarding;

/**
 * Finish the wizard
 */
export const zCompleteOnboardingResponse = zOnboarding;

/**
 * Run the wizard again
 */
export const zRestartOnboardingResponse = zOnboarding;

/**
 * Language and time zone of the owner
 */
export const zGetProfileResponse = zProfile;

export const zSetProfileBody = zProfileInput;

/**
 * Change the language and the time zone
 */
export const zSetProfileResponse = zProfile;

/**
 * The statistics choice and when a report last went out
 */
export const zGetPrivacyResponse = zPrivacy;

export const zSetPrivacyBody = zPrivacyChoice;

/**
 * Send anonymous statistics or send nothing
 */
export const zSetPrivacyResponse = zPrivacy;

export const zSetPrivacyThemeBody = zPrivacyTheme;

/**
 * Tell which theme the browser shows; ignored unless statistics are on
 */
export const zSetPrivacyThemeResponse = zPrivacy;

/**
 * How the bot answers this person: HTML widgets and the usage line
 */
export const zGetTelegramSettingsResponse = zTelegramSettings;

export const zSetTelegramSettingsBody = zTelegramSettingsChange;

/**
 * Change how the bot answers; what is not named stays as it is
 */
export const zSetTelegramSettingsResponse = zTelegramSettings;

export const zPreviewReportQuery = z.object({
    theme: z.enum(['dark', 'light']).optional()
});

/**
 * The exact report the next send would carry
 */
export const zPreviewReportResponse = zReportPreview;

/**
 * Where the personal first run stands
 */
export const zGetWelcomeResponse = zWelcome;

export const zSetWelcomeStepBody = zWelcomeProgress;

/**
 * Remember the step the first run is on
 */
export const zSetWelcomeStepResponse = zWelcome;

/**
 * Finish the personal first run
 */
export const zCompleteWelcomeResponse = zWelcome;

/**
 * Which steps of the tour the owner has passed
 */
export const zGetTourResponse = zTour;

export const zPassTourStepBody = zTourStepPassed;

/**
 * Remember that a step was shown or skipped
 */
export const zPassTourStepResponse = zTour;

export const zFinishTourBody = zTourFinish;

/**
 * Close the tour for good, at its end or by skipping it
 */
export const zFinishTourResponse = zTour;

/**
 * Take the tour again from the start
 */
export const zRestartTourResponse = zTour;

/**
 * Scheduled agent jobs with their next run and last result
 */
export const zListJobsResponse = zJobList;

export const zCreateJobBody = zCreateJob;

/**
 * Create a scheduled agent job
 */
export const zCreateJobResponse = zJob;

export const zDeleteJobPath = z.object({
    id: z.uuid()
});

/**
 * Delete a job with its journal; what it delivered stays in the chat
 */
export const zDeleteJobResponse = z.void();

export const zGetJobPath = z.object({
    id: z.uuid()
});

/**
 * One scheduled agent job
 */
export const zGetJobResponse = zJob;

export const zUpdateJobBody = zUpdateJob;

export const zUpdateJobPath = z.object({
    id: z.uuid()
});

/**
 * Change a job, pause it or switch it on again
 */
export const zUpdateJobResponse = zJob;

export const zRunJobNowPath = z.object({
    id: z.uuid()
});

/**
 * Queue a run now; the result arrives as a notification and a chat message
 */
export const zRunJobNowResponse = zJobRun;

export const zListJobRunsPath = z.object({
    id: z.uuid()
});

export const zListJobRunsQuery = z.object({
    limit: z.int().gte(1).lte(100).optional().default(30)
});

/**
 * The journal of a job: runs with status, cost and result, newest first
 */
export const zListJobRunsResponse = zJobRunList;

export const zGetJobRunPath = z.object({
    runId: z.uuid(),
    id: z.uuid()
});

/**
 * One run with the tools the agent called
 */
export const zGetJobRunResponse = zJobRunDetail;

export const zAddJobFeedbackBody = zJobFeedback;

export const zAddJobFeedbackPath = z.object({
    id: z.uuid()
});

/**
 * "Not this" or "more like this": added to what the next run is told
 */
export const zAddJobFeedbackResponse = zJob;

export const zListBackgroundTasksQuery = z.object({
    conversationId: z.uuid().optional(),
    finished: z.enum(['true', 'false']).optional()
});

/**
 * Background tasks that are going on or ended in the last day, or the ended ones alone
 */
export const zListBackgroundTasksResponse = zBackgroundTaskList;

export const zCreateBackgroundTaskBody = zCreateBackgroundTask;

/**
 * Start a background task reporting into a conversation; the worker runs it
 */
export const zCreateBackgroundTaskResponse = zBackgroundTask;

export const zGetBackgroundTaskPath = z.object({
    id: z.uuid()
});

/**
 * One background task with its plan, notes and writes
 */
export const zGetBackgroundTaskResponse = zBackgroundTaskDetail;

export const zPauseBackgroundTaskPath = z.object({
    id: z.uuid()
});

/**
 * Pause a task; a run that is going is cut short
 */
export const zPauseBackgroundTaskResponse = zBackgroundTask;

export const zResumeBackgroundTaskPath = z.object({
    id: z.uuid()
});

/**
 * Let a paused task go on; the time spent on pause is given back
 */
export const zResumeBackgroundTaskResponse = zBackgroundTask;

export const zStopBackgroundTaskPath = z.object({
    id: z.uuid()
});

/**
 * End a task for good; cards of writes it proposed stay for the owner
 */
export const zStopBackgroundTaskResponse = zBackgroundTask;

export const zSetBackgroundTaskLevelBody = zBackgroundTaskLevel;

export const zSetBackgroundTaskLevelPath = z.object({
    id: z.uuid()
});

/**
 * Set how much the task writes without a card
 */
export const zSetBackgroundTaskLevelResponse = zBackgroundTask;

/**
 * The ready jobs the hub offers, in the owner's language
 */
export const zListJobTemplatesResponse = zJobTemplateList;

/**
 * The owner's calendars; the first call creates the default one
 */
export const zListCalendarsResponse = zCalendarList;

export const zCreateCalendarBody = zCreateCalendar;

/**
 * Create a calendar
 */
export const zCreateCalendarResponse = zCalendar;

export const zDeleteCalendarPath = z.object({
    id: z.uuid()
});

/**
 * Delete a calendar with its events; the last calendar stays
 */
export const zDeleteCalendarResponse = z.void();

export const zUpdateCalendarBody = zUpdateCalendar;

export const zUpdateCalendarPath = z.object({
    id: z.uuid()
});

/**
 * Rename a calendar, change its colour or make it the default
 */
export const zUpdateCalendarResponse = zCalendar;

export const zListCalendarEventsQuery = z.object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    calendarIds: z.string().max(1000).optional()
});

/**
 * What is on the calendar in a period, repeats unrolled into occurrences
 */
export const zListCalendarEventsResponse = zCalendarOccurrenceList;

export const zCreateCalendarEventBody = zCreateCalendarEvent;

/**
 * Create an event, single or repeating, with reminders
 */
export const zCreateCalendarEventResponse = zCalendarEvent;

export const zDeleteCalendarEventPath = z.object({
    id: z.uuid()
});

export const zDeleteCalendarEventQuery = z.object({
    scope: z.enum(['all', 'this']).optional().default('all'),
    occurrence: z.string().optional()
});

/**
 * Delete an event, or with scope `this` one occurrence of a repeating event
 */
export const zDeleteCalendarEventResponse = z.void();

export const zGetCalendarEventPath = z.object({
    id: z.uuid()
});

/**
 * One event as stored, with the occurrences of its series that were changed
 */
export const zGetCalendarEventResponse = zCalendarEvent;

export const zUpdateCalendarEventBody = zUpdateCalendarEvent;

export const zUpdateCalendarEventPath = z.object({
    id: z.uuid()
});

/**
 * Change an event, or with scope `this` one occurrence of a repeating event
 */
export const zUpdateCalendarEventResponse = zCalendarEvent;

/**
 * How the owner wants the calendar to look; defaults until they change something
 */
export const zGetCalendarSettingsResponse = zCalendarSettingsView;

export const zUpdateCalendarSettingsBody = zCalendarSettings;

/**
 * Save the view settings of the calendar
 */
export const zUpdateCalendarSettingsResponse = zCalendarSettingsView;

/**
 * The layers of the active modules
 */
export const zListCalendarLayersResponse = zCalendarLayerList;

export const zListCalendarLayerItemsQuery = z.object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    layers: z.string().max(2000).optional()
});

/**
 * What the layers put on the calendar in a period
 */
export const zListCalendarLayerItemsResponse = zCalendarLayerItems;

export const zChangeCalendarLayerItemBody = zCalendarLayerChange;

export const zChangeCalendarLayerItemPath = z.object({
    layer: z.string().max(120)
});

/**
 * Move or stretch an item of a layer; the module that owns it applies the change
 */
export const zChangeCalendarLayerItemResponse = z.void();

export const zCompleteCalendarLayerItemBody = zCalendarLayerCompletion;

export const zCompleteCalendarLayerItemPath = z.object({
    layer: z.string().max(120)
});

/**
 * Tick an item of a layer off, or take the tick back
 */
export const zCompleteCalendarLayerItemResponse = z.void();

/**
 * The calendars other people shared with the account, each with its owner
 */
export const zListSharedCalendarsResponse = zSharedCalendarList;

export const zListSharedCalendarEventsQuery = z.object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    calendarIds: z.string().max(1000).optional()
});

/**
 * What is on the shared calendars in a period, repeats unrolled into occurrences
 */
export const zListSharedCalendarEventsResponse = zSharedCalendarOccurrenceList;

export const zDeleteSharedCalendarEventPath = z.object({
    id: z.uuid(),
    calendarId: z.uuid()
});

export const zDeleteSharedCalendarEventQuery = z.object({
    scope: z.enum(['all', 'this']).optional().default('all'),
    occurrence: z.string().optional()
});

/**
 * Delete an event of a shared calendar that may be edited, or with scope `this` one occurrence
 */
export const zDeleteSharedCalendarEventResponse = z.void();

export const zGetSharedCalendarEventPath = z.object({
    id: z.uuid(),
    calendarId: z.uuid()
});

/**
 * One event of a shared calendar as stored
 */
export const zGetSharedCalendarEventResponse = zSharedCalendarEvent;

export const zUpdateSharedCalendarEventBody = zUpdateSharedCalendarEvent;

export const zUpdateSharedCalendarEventPath = z.object({
    id: z.uuid(),
    calendarId: z.uuid()
});

/**
 * Change an event of a shared calendar that may be edited, or with scope `this` one occurrence
 */
export const zUpdateSharedCalendarEventResponse = zSharedCalendarEvent;

export const zCreateSharedCalendarEventBody = zCreateSharedCalendarEvent;

export const zCreateSharedCalendarEventPath = z.object({
    calendarId: z.uuid()
});

/**
 * Create an event in a shared calendar that may be edited; it lands in the calendar of its owner
 */
export const zCreateSharedCalendarEventResponse = zSharedCalendarEvent;

/**
 * Drafts, plans and questions of the agent that wait for the owner, newest first
 */
export const zListHomeDraftsResponse = zHomeDrafts;

/**
 * The widgets of the main screen on a wide screen and on a phone
 */
export const zGetHomeLayoutResponse = zHomeBoard;

export const zUpdateHomeLayoutBody = zHomeChangeInput;

/**
 * Change the main screen: a layout, its reset to the default, or the owner's own widgets
 */
export const zUpdateHomeLayoutResponse = zHomeBoard;

export const zPinHomeWidgetBody = zHomePinBody;

/**
 * Keep a view a chat showed on the main screen as the owner's own widget
 */
export const zPinHomeWidgetResponse = zHomePinned;

export const zUpdateHomeWidgetBody = zHomeWidgetEdit;

export const zUpdateHomeWidgetPath = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/)
});

/**
 * Rename a widget of the owner's own, set the parameters of a view or the refresh
 */
export const zUpdateHomeWidgetResponse = zHomeEdited;

export const zReadHomeWidgetPath = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/)
});

/**
 * The data of an assembled widget, computed from its read tools, no model takes part
 */
export const zReadHomeWidgetResponse = zHomeWidgetData;

export const zRenderHomeWidgetPath = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/)
});

/**
 * Draw one of the owner's own widgets with fresh data, no model takes part
 */
export const zRenderHomeWidgetResponse = zHomeWidgetNode;

export const zPinHomePageBody = zHomePinPageBody;

/**
 * Keep an HTML artifact on the main screen as a widget, without any access to data
 */
export const zPinHomePageResponse = zHomePinned;

export const zGetHomePagePath = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/)
});

/**
 * An HTML widget: the latest page, the data it asks for and whether it is allowed
 */
export const zGetHomePageResponse = zHomePageStatus;

export const zRevokeHomePagePath = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/)
});

/**
 * Take the access to data away from an HTML widget
 */
export const zRevokeHomePageResponse = zHomePageStatus;

export const zAllowHomePageBody = zHomePageAllowBody;

export const zAllowHomePagePath = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/)
});

/**
 * The owner lets the shown version of a page read the listed data
 */
export const zAllowHomePageResponse = zHomePageStatus;

export const zReadHomePageDataPath = z.object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/)
});

export const zReadHomePageDataQuery = z.object({
    versionId: z.uuid()
});

/**
 * The answers of the declared read tools, for the allowed version of a page only
 */
export const zReadHomePageDataResponse = zHomePageData;

export const zClearPageStoragePath = z.object({
    id: z.uuid()
});

/**
 * Forget everything an HTML page keeps, in the trash or not
 */
export const zClearPageStorageResponse = zPageStorageCleared;

export const zReadPageStoragePath = z.object({
    id: z.uuid()
});

export const zReadPageStorageQuery = z.object({
    versionId: z.uuid().optional()
});

/**
 * Everything an HTML page keeps
 */
export const zReadPageStorageResponse = zPageStorage;

export const zRemovePageStoragePath = z.object({
    key: z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/),
    id: z.uuid()
});

export const zRemovePageStorageQuery = z.object({
    versionId: z.uuid().optional()
});

/**
 * Forget one value of an HTML page
 */
export const zRemovePageStorageResponse = zPageStorageDone;

export const zWritePageStorageBody = zPageStorageValueBody;

export const zWritePageStoragePath = z.object({
    key: z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/),
    id: z.uuid()
});

export const zWritePageStorageQuery = z.object({
    versionId: z.uuid().optional()
});

/**
 * Save one value of an HTML page
 */
export const zWritePageStorageResponse = zPageStorageDone;

/**
 * The owner's themes, the built-in one and which of them is on
 */
export const zListThemesResponse = zThemeList;

export const zCreateThemeBody = zThemeInput;

/**
 * Add a theme: a copy of another one or an imported file
 */
export const zCreateThemeResponse = zTheme;

/**
 * The stylesheet of the theme that is on, empty for the built-in one
 */
export const zGetActiveThemeStyleResponse = zActiveThemeStyle;

export const zActivateThemeBody = zActiveThemeInputInput;

/**
 * Put a theme on, or go back to the built-in one with null
 */
export const zActivateThemeResponse = zActiveThemeStyle;

export const zDeleteThemePath = z.object({
    id: z.uuid()
});

/**
 * Remove a theme; if it was on, the built-in one comes back
 */
export const zDeleteThemeResponse = zActiveThemeInput;

export const zUpdateThemeBody = zThemeInput;

export const zUpdateThemePath = z.object({
    id: z.uuid()
});

/**
 * Change the name or the tokens of a theme
 */
export const zUpdateThemeResponse = zTheme;

export const zSearchFontsQuery = z.object({
    query: z.string().max(60).optional().default('')
});

/**
 * Families of Google Fonts that have Cyrillic, by a part of the name
 */
export const zSearchFontsResponse = zFontList;

export const zGetFontFilePath = z.object({
    file: z.string().regex(/^\d{1,2}\.woff2$/),
    slug: z.string().regex(/^[a-z0-9-]{1,60}$/)
});

/**
 * One file of a font the hub has downloaded
 */
export const zGetFontFileResponse = z.string();

/**
 * The size of the text of chats
 */
export const zGetChatTextResponse = zChatText;

export const zSetChatTextBody = zChatTextInput;

/**
 * Change the size of the text of chats
 */
export const zSetChatTextResponse = zChatText;

/**
 * The account's ordered tabs for the phone and Mini App, or the defaults
 */
export const zGetMobileNavigationResponse = zMobileNavigation;

export const zSetMobileNavigationBody = zMobileNavigationInput;

/**
 * Set up to five mobile tabs in display order and choose whether to show labels and where the Mini App opens
 */
export const zSetMobileNavigationResponse = zMobileNavigation;

/**
 * Drafts and confirmations of modules that wait for the owner, newest first
 */
export const zListModuleDraftsResponse = zModuleDraftList;

export const zCreateModuleDraftBody = zModuleDraftCreate;

/**
 * Propose a record of a module's entity; nothing is written until it is saved
 */
export const zCreateModuleDraftResponse = zModuleDraft;

export const zUpdateModuleDraftBody = zModuleDraftUpdate;

export const zUpdateModuleDraftPath = z.object({
    id: z.uuid()
});

/**
 * Change what a draft holds before it is saved
 */
export const zUpdateModuleDraftResponse = zModuleDraft;

export const zDecideModuleDraftBody = zModuleDraftDecision;

export const zDecideModuleDraftPath = z.object({
    id: z.uuid()
});

/**
 * Save a draft or confirm a write, or decline it
 */
export const zDecideModuleDraftResponse = zModuleDraft;

export const zUndoModuleDraftPath = z.object({
    id: z.uuid()
});

/**
 * Undo a reversible write of a module screen inside its ten-minute window
 */
export const zUndoModuleDraftResponse = zModuleDraft;

export const zRunModuleActionBody = zModuleAction;

/**
 * Press a button of a module's screen, under the write policy of the agent
 */
export const zRunModuleActionResponse = zModuleActionResult;

/**
 * The commands of the modules the account sees
 */
export const zListModuleCommandsResponse = zModuleCommandList;

export const zRunModuleCommandBody = zModuleCommandRun;

/**
 * Run a command of a module, under the write policy of the agent
 */
export const zRunModuleCommandResponse = zModuleCommandResult;

export const zGetModuleMessagesPath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]*$/)
});

/**
 * The strings of a module in the owner's language
 */
export const zGetModuleMessagesResponse = zModuleMessages;

export const zRenderModuleViewBody = zModuleViewRequest;

export const zRenderModuleViewPath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]*$/)
});

/**
 * Draw a view of a module as a UI schema
 */
export const zRenderModuleViewResponse = zModuleView;

export const zListRecordLinksQuery = z.object({
    type: z.string().min(3).max(120),
    id: z.string().min(1).max(200)
});

/**
 * What is linked to a record
 */
export const zListRecordLinksResponse = zRecordLinks;

export const zCreateRecordLinkBody = zCreateLinkBody;

/**
 * Link two records; linking them again returns the same link
 */
export const zCreateRecordLinkResponse = zCreatedLink;

export const zFindLinkCandidatesQuery = z.object({
    type: z.string().min(3).max(120),
    id: z.string().min(1).max(200),
    query: z.string().max(200).optional().default(''),
    limit: z.int().gte(1).lte(20).optional().default(6)
});

/**
 * Records that may still be linked to a record, by words or the newest ones
 */
export const zFindLinkCandidatesResponse = zLinkCandidates;

export const zDeleteRecordLinkPath = z.object({
    id: z.uuid()
});

/**
 * Remove a link; both records stay
 */
export const zDeleteRecordLinkResponse = z.void();

/**
 * The installed skills and the connected MCP servers with their tools
 */
export const zListExtensionsResponse = zExtensionList;

export const zSearchSkillCatalogQuery = z.object({
    q: z.string().max(100).optional().default(''),
    cursor: z.string().max(300).optional()
});

/**
 * Skills of the known catalogs that mention the words of the query
 */
export const zSearchSkillCatalogResponse = zSkillCatalog;

export const zSearchMcpRegistryQuery = z.object({
    q: z.string().max(100).optional().default(''),
    cursor: z.string().max(300).optional()
});

/**
 * Active latest servers of the official MCP Registry whose name matches the query
 */
export const zSearchMcpRegistryResponse = zMcpRegistryPage;

/**
 * The latest calls the agent made to extensions, newest first
 */
export const zListExtensionCallsResponse = zExtensionJournal;

export const zInstallSkillBody = zInstallSkillRequest;

/**
 * Install a skill from the catalog, by address or from a file; the same name is replaced
 */
export const zInstallSkillResponse = zAgentSkill;

export const zRemoveSkillPath = z.object({
    id: z.uuid()
});

/**
 * Delete a skill with its files and keys
 */
export const zRemoveSkillResponse = z.void();

export const zChangeSkillBody = zChangeSkillRequest;

export const zChangeSkillPath = z.object({
    id: z.uuid()
});

/**
 * Switch a skill on or off and fill in its keys
 */
export const zChangeSkillResponse = zAgentSkill;

export const zUpdateSkillPath = z.object({
    id: z.uuid()
});

/**
 * Download a skill again from where it came from
 */
export const zUpdateSkillResponse = zAgentSkill;

export const zAddMcpServerBody = zAddMcpServerRequest;

/**
 * Add an MCP server and queue its first check; answers at once with its id, the outcome appears in the list
 */
export const zAddMcpServerResponse = zMcpServer;

export const zRemoveMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Disconnect a server and forget its keys
 */
export const zRemoveMcpServerResponse = z.void();

export const zChangeMcpServerBody = zChangeMcpServerRequest;

export const zChangeMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Switch a server on or off, choose whether writes ask first, fill in its keys
 */
export const zChangeMcpServerResponse = zMcpServer;

export const zCheckMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Queue a new connection to a server; its status and tools change when the check ends
 */
export const zCheckMcpServerResponse = zMcpServer;

export const zUpdateMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Take the latest version of a server from the registry, keeping its keys, and queue its check
 */
export const zUpdateMcpServerResponse = zMcpServer;

export const zAuthorizeMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Start the sign-in of a remote server through its OAuth
 */
export const zAuthorizeMcpServerResponse = zMcpAuthorization;

export const zCompleteMcpAuthorizationQuery = z.object({
    state: z.string().max(200).optional(),
    code: z.string().max(4000).optional()
});

/**
 * The MCP servers of this account, and whether it may connect them
 */
export const zListOwnMcpServersResponse = zOwnMcpServerList;

export const zAddOwnMcpServerBody = zAddMcpServerRequest;

/**
 * Add a remote MCP server of one's own and queue its first check
 */
export const zAddOwnMcpServerResponse = zMcpServer;

export const zSearchOwnMcpRegistryQuery = z.object({
    q: z.string().max(100).optional().default(''),
    cursor: z.string().max(300).optional()
});

/**
 * Servers of the official MCP Registry, for an account that may connect them
 */
export const zSearchOwnMcpRegistryResponse = zMcpRegistryPage;

export const zRemoveOwnMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Disconnect a server and forget its keys
 */
export const zRemoveOwnMcpServerResponse = z.void();

export const zChangeOwnMcpServerBody = zChangeMcpServerRequest;

export const zChangeOwnMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Switch a server on or off, choose whether writes ask first, fill in its keys
 */
export const zChangeOwnMcpServerResponse = zMcpServer;

export const zCheckOwnMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Queue a new connection to a server
 */
export const zCheckOwnMcpServerResponse = zMcpServer;

export const zUpdateOwnMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Take the latest version of a server from the registry and queue its check
 */
export const zUpdateOwnMcpServerResponse = zMcpServer;

export const zAuthorizeOwnMcpServerPath = z.object({
    id: z.uuid()
});

/**
 * Start the sign-in of a remote server through its OAuth
 */
export const zAuthorizeOwnMcpServerResponse = zMcpAuthorization;

export const zCompleteOwnMcpAuthorizationQuery = z.object({
    state: z.string().max(200).optional(),
    code: z.string().max(4000).optional()
});

/**
 * Every account with its spending, amounts and error codes, never its content
 */
export const zListAccountsResponse = zManagedAccountList;

/**
 * Who may make an account
 */
export const zGetRegistrationResponse = zRegistration;

export const zSetRegistrationBody2 = zSetRegistrationBody;

/**
 * Close registration or open it to invitations
 */
export const zSetRegistrationResponse = zRegistration;

/**
 * The latest invitations
 */
export const zListInvitesResponse = zInviteList;

export const zCreateInviteBody2 = zCreateInviteBody;

/**
 * Make an invitation; its links are in this answer only
 */
export const zCreateInviteResponse = zCreatedInvite;

export const zRevokeInvitePath = z.object({
    id: z.uuid()
});

/**
 * Stop an invitation from bringing anybody else
 */
export const zRevokeInviteResponse = z.void();

export const zBlockAccountPath = z.object({
    id: z.uuid()
});

/**
 * Take away every way in and stop what runs; the data stays
 */
export const zBlockAccountResponse = zManagedAccount;

export const zUnblockAccountPath = z.object({
    id: z.uuid()
});

/**
 * Let a blocked account sign in again
 */
export const zUnblockAccountResponse = zManagedAccount;

/**
 * The name, handle and picture of the account and whether Telegram supplies them
 */
export const zGetAccountProfileResponse = zAccountProfile;

export const zSetAccountProfileBody2 = zSetAccountProfileBody;

/**
 * Choose the name and whether Telegram supplies the profile
 */
export const zSetAccountProfileResponse = zAccountProfile;

export const zGetAvatarPath = z.object({
    userId: z.uuid()
});

/**
 * The small picture of an account, for its owner, an administrator and people who share with it
 */
export const zGetAvatarResponse = z.string();

export const zDeleteOwnAccountBody = zDeleteOwnAccountRequest;

/**
 * Delete this account with its data, files, schedules, grants and sign-ins at once; nothing of it is left but a line without content
 */
export const zDeleteOwnAccountResponse = zDeletedAccount;

export const zDeleteAccountBody = zDeleteAccountRequest;

export const zDeleteAccountPath = z.object({
    id: z.uuid()
});

/**
 * Delete another account with its data, files, schedules, grants and sign-ins; nothing of it is left but a line without content
 */
export const zDeleteAccountResponse = zDeletedAccount;

/**
 * The named sets of rights an invitation can be made with
 */
export const zListRightsProfilesResponse = zRightsProfileList;

export const zCreateRightsProfileBody = zRightsProfileBody;

/**
 * Keep a set of rights under a name
 */
export const zCreateRightsProfileResponse = zRightsProfile;

export const zDeleteRightsProfilePath = z.object({
    id: z.uuid()
});

/**
 * Forget a profile
 */
export const zDeleteRightsProfileResponse = z.void();

export const zUpdateRightsProfileBody = zRightsProfileBody;

export const zUpdateRightsProfilePath = z.object({
    id: z.uuid()
});

/**
 * Change a profile; accounts and invitations made with it keep what they have
 */
export const zUpdateRightsProfileResponse = zRightsProfile;

export const zSetAccountRightsBody = zAccountRightsBody;

export const zSetAccountRightsPath = z.object({
    id: z.uuid()
});

/**
 * Say what an account may do; it holds from its next request on
 */
export const zSetAccountRightsResponse = z.void();

/**
 * What the account that asks may do
 */
export const zGetMyRightsResponse = zMyRights;

/**
 * The accounts of the hub by name, whom something can be offered to
 */
export const zListSharePeopleResponse = zSharePeople;

export const zListSharesGivenQuery = z.object({
    space: z.string().min(1).max(60).optional(),
    kind: z.string().min(1).max(40).optional(),
    resourceId: z.string().min(1).max(200).optional()
});

/**
 * What the account has offered or opened to others
 */
export const zListSharesGivenResponse = zGivenShares;

/**
 * What others offered or opened to the account
 */
export const zListSharesReceivedResponse = zReceivedShares;

/**
 * The people whose offers of sharing the account does not receive
 */
export const zListMutedShareSendersResponse = zMutedShareSenders;

export const zUnmuteShareSenderPath = z.object({
    id: z.uuid()
});

/**
 * Receive offers from a person again
 */
export const zUnmuteShareSenderResponse = z.void();

export const zMuteShareSenderPath = z.object({
    id: z.uuid()
});

/**
 * Stop receiving offers from a person; offers that wait from them are taken away
 */
export const zMuteShareSenderResponse = z.void();

export const zOfferShareBody2 = zOfferShareBody;

/**
 * Offer a thing of the account to another one for reading; it shows nothing until accepted
 */
export const zOfferShareResponse = zOfferedShare;

export const zAcceptSharePath = z.object({
    id: z.uuid()
});

/**
 * Accept an offer, so that what it names shows in the account
 */
export const zAcceptShareResponse = z.void();

export const zDeclineSharePath = z.object({
    id: z.uuid()
});

/**
 * Turn an offer down
 */
export const zDeclineShareResponse = z.void();

export const zLeaveSharePath = z.object({
    id: z.uuid()
});

/**
 * Give up access that was given to the account
 */
export const zLeaveShareResponse = z.void();

export const zSetShareAssistantBody = zShareAssistantBody;

export const zSetShareAssistantPath = z.object({
    id: z.uuid()
});

/**
 * Let the assistant of the recipient read what was shared, or not
 */
export const zSetShareAssistantResponse = z.void();

export const zSetShareInBriefBody = zShareInBriefBody;

export const zSetShareInBriefPath = z.object({
    id: z.uuid()
});

/**
 * Count what was shared in the calendar and the free time of the recipient, or not
 */
export const zSetShareInBriefResponse = z.void();

export const zSetShareLevelBody = zShareLevelBody;

export const zSetShareLevelPath = z.object({
    id: z.uuid()
});

/**
 * Let the recipient only read what was shared, or also change what lies inside
 */
export const zSetShareLevelResponse = z.void();

export const zSetShareNotifyOwnerBody = zShareNotifyOwnerBody;

export const zSetShareNotifyOwnerPath = z.object({
    id: z.uuid()
});

/**
 * Hear of the changes an editor makes inside what was shared, or not
 */
export const zSetShareNotifyOwnerResponse = z.void();

export const zRevokeSharePath = z.object({
    id: z.uuid()
});

/**
 * Take access back or withdraw an offer
 */
export const zRevokeShareResponse = z.void();

/**
 * Installs and updates waiting for the administrator's yes, each with every right it asks for
 */
export const zListModuleInstallRequestsResponse = zModuleInstallRequestList;

export const zApproveModuleInstallRequestPath = z.object({
    id: z.uuid()
});

/**
 * Install a waiting package: the same yes as the one in Telegram, behind a fresh second factor
 */
export const zApproveModuleInstallRequestResponse = zModulePackage;

export const zDeclineModuleInstallRequestPath = z.object({
    id: z.uuid()
});

/**
 * Refuse a waiting package; its file is dropped and nothing is installed
 */
export const zDeclineModuleInstallRequestResponse = z.void();

/**
 * Ask to sign in; the request is confirmed by its code typed to the bot
 */
export const zCreateLoginChallengeResponse = zLoginChallenge;

export const zPollLoginChallengeBody2 = zPollLoginChallengeBody;

export const zPollLoginChallengePath = z.object({
    id: z.uuid()
});

/**
 * Check whether the request was confirmed; the first poll after that sets the session cookie
 */
export const zPollLoginChallengeResponse = zLoginChallengeStatus;

export const zSignInFromMiniAppBody = zMiniAppSignInBody;

/**
 * Sign in from the Telegram Mini App with signed initData
 */
export const zSignInFromMiniAppResponse = z.void();

/**
 * Who is signed in
 */
export const zGetCurrentSessionResponse = zCurrentSession;

/**
 * The signed-in account and the ways to sign in
 */
export const zGetAccountResponse = zAccount;

/**
 * End the current session
 */
export const zLogoutResponse = z.void();

/**
 * Active sessions of the owner
 */
export const zListSessionsResponse = zSessionList;

/**
 * End every session except the current one
 */
export const zEndOtherSessionsResponse = zEndedSessions;

export const zEndSessionPath = z.object({
    id: z.uuid()
});

/**
 * End one session
 */
export const zEndSessionResponse = z.void();

/**
 * The key that seals provider keys and other secrets, to be saved outside the backups (needs a fresh code)
 */
export const zRevealEncryptionKeyResponse = zEncryptionKey;

/**
 * Whether the second factor is on and whether dangerous actions are open now
 */
export const zGetSecurityStatusResponse = zSecurityStatus;

/**
 * A new TOTP secret to scan; it counts only after a code confirms it
 */
export const zStartTotpSetupResponse = zTotpSetup;

export const zEnableTotpBody = zTotpCode;

/**
 * Turn the second factor on with a code; returns the recovery codes once
 */
export const zEnableTotpResponse = zTotpEnabled;

export const zStepUpBody = zStepUpRequest;

/**
 * Open dangerous actions for ten minutes with a code or a recovery code
 */
export const zStepUpResponse = zStepUpResult;

/**
 * Turn the second factor off (needs a fresh code)
 */
export const zDisableTotpResponse = z.void();

/**
 * Replace the recovery codes with new ones, shown once
 */
export const zRegenerateRecoveryCodesResponse = zTotpEnabled;

export const zSearchConversationsQuery = z.object({
    q: z.string().min(2).max(200).optional()
});

/**
 * Chats whose title or messages hold the words
 */
export const zSearchConversationsResponse = zChatSearch;

export const zExportConversationPath = z.object({
    id: z.uuid()
});

/**
 * A chat as a Markdown file
 */
export const zExportConversationResponse = zChatExport;

export const zGetConversationContextPath = z.object({
    id: z.uuid()
});

/**
 * How full the context is and what the next message would cost
 */
export const zGetConversationContextResponse = zChatContext;

export const zListPendingToolCallsPath = z.object({
    id: z.uuid()
});

/**
 * Cards still waiting for the owner in a conversation
 */
export const zListPendingToolCallsResponse = zPendingToolCalls;

export const zDismissConversationPlanPath = z.object({
    id: z.uuid()
});

/**
 * Put away the plan of a conversation
 */
export const zDismissConversationPlanResponse = z.void();

export const zGetConversationPlanPath = z.object({
    id: z.uuid()
});

/**
 * The plan of the task in progress, if any
 */
export const zGetConversationPlanResponse = zConversationPlan;

export const zListConversationsQuery = z.object({
    archived: z.enum(['true', 'false']).optional().default('false')
});

/**
 * Chats of the owner, newest activity first
 */
export const zListConversationsResponse = zConversationList;

export const zCreateConversationBody2 = zCreateConversationBody;

/**
 * Start a new chat
 */
export const zCreateConversationResponse = zConversation;

export const zUpdateConversationBody2 = zUpdateConversationBody;

export const zUpdateConversationPath = z.object({
    id: z.uuid()
});

/**
 * Rename, pin, change the mode of, move between projects, archive or restore a chat
 */
export const zUpdateConversationResponse = zConversation;

export const zSetConversationConfirmationBody = zConfirmationBody;

export const zSetConversationConfirmationPath = z.object({
    id: z.uuid()
});

/**
 * Choose how much the agent asks before it writes in a conversation
 */
export const zSetConversationConfirmationResponse = zConversation;

/**
 * When the agent asks: before any write, before every plan
 */
export const zGetConfirmationSettingsResponse = zConfirmationSettings;

export const zSetConfirmationSettingsBody = zConfirmationSettingsBody;

/**
 * Change when the agent asks: before any write, before every plan
 */
export const zSetConfirmationSettingsResponse = zConfirmationSettings;

/**
 * The main conversation of the owner
 */
export const zGetMainConversationResponse = zMainConversation;

/**
 * When the main conversation starts a new part by itself
 */
export const zGetConversationPartSettingsResponse = zConversationPartSettings;

export const zSetConversationPartSettingsBody = zConversationPartSettingsInput;

/**
 * Change or switch off the silence that starts a new part
 */
export const zSetConversationPartSettingsResponse = zConversationPartSettings;

export const zStartConversationPartPath = z.object({
    id: z.uuid()
});

/**
 * Start a new part of the main conversation: the next answer gets no earlier history
 */
export const zStartConversationPartResponse = zStartedPart;

export const zContinueConversationPartBody = zContinuePartBody;

export const zContinueConversationPartPath = z.object({
    id: z.uuid()
});

/**
 * Go on with the part of the main conversation a message belongs to
 */
export const zContinueConversationPartResponse = zContinuedPart;

export const zRejoinConversationPartPath = z.object({
    partId: z.uuid(),
    id: z.uuid()
});

/**
 * Join the current part with the one before it
 */
export const zRejoinConversationPartResponse = z.void();

export const zListMessagesPath = z.object({
    id: z.uuid()
});

export const zListMessagesQuery = z.object({
    around: z.uuid().optional(),
    limit: z.int().gte(1).lte(200).optional().default(50)
});

/**
 * The newest messages of a conversation or those around one of them, oldest first
 */
export const zListMessagesResponse = zMessageList;

export const zSendMessageBody2 = zSendMessageBody;

export const zSendMessagePath = z.object({
    id: z.uuid()
});

/**
 * Send a message; the answer is a run that streams over SSE
 */
export const zSendMessageResponse = zSentMessage;

export const zMarkConversationReadPath = z.object({
    id: z.uuid()
});

/**
 * The owner has seen the conversation: it is no longer unread
 */
export const zMarkConversationReadResponse = z.void();

export const zRegenerateAnswerBody = zRegenerateBody.default({});

export const zRegenerateAnswerPath = z.object({
    id: z.uuid()
});

/**
 * Answer the last message again (the old answer stays as variant 1), or try a failed run once more
 */
export const zRegenerateAnswerResponse = zSentMessage;

export const zGetRunPath = z.object({
    id: z.uuid()
});

/**
 * State of a run and its tool calls
 */
export const zGetRunResponse = zAgentRun;

export const zStopRunPath = z.object({
    id: z.uuid()
});

/**
 * Stop a run; what already arrived is kept
 */
export const zStopRunResponse = z.void();

export const zDecideToolCallBody = zToolCallDecisionBody;

export const zDecideToolCallPath = z.object({
    id: z.uuid()
});

/**
 * Confirm or decline a write, approve or decline a plan, or skip a question
 */
export const zDecideToolCallResponse = zToolCallDecision;

export const zAnswerQuestionBody2 = zAnswerQuestionBody;

export const zAnswerQuestionPath = z.object({
    id: z.uuid()
});

/**
 * Answer a question of the agent with one of its options, or free text when it allowed that
 */
export const zAnswerQuestionResponse = zToolCallDecision;

export const zRunViewActionBody = zViewActionBody;

export const zRunViewActionPath = z.object({
    id: z.uuid()
});

/**
 * Press a button of the view a call showed, under the write policy of the agent
 */
export const zRunViewActionResponse = zViewActionResult;

export const zUndoToolCallPath = z.object({
    id: z.uuid()
});

/**
 * Undo a reversible write inside its ten-minute window
 */
export const zUndoToolCallResponse = zToolCall;

/**
 * Projects of chats, pinned first
 */
export const zListProjectsResponse = zProjectList;

export const zCreateProjectBody2 = zCreateProjectBody;

/**
 * Start a project
 */
export const zCreateProjectResponse = zProject;

export const zDeleteProjectPath = z.object({
    id: z.uuid()
});

/**
 * Delete a project; its chats, artifacts and memory file stay
 */
export const zDeleteProjectResponse = z.void();

export const zGetProjectPath = z.object({
    id: z.uuid()
});

/**
 * A project with its files, chats and memory file
 */
export const zGetProjectResponse = zProjectDetail;

export const zUpdateProjectBody2 = zUpdateProjectBody;

export const zUpdateProjectPath = z.object({
    id: z.uuid()
});

/**
 * Rename or pin a project, change its instruction, tag, mode or model
 */
export const zUpdateProjectResponse = zProject;

export const zRestoreProjectPath = z.object({
    id: z.uuid()
});

/**
 * Bring a deleted project back with its chats
 */
export const zRestoreProjectResponse = zProject;

export const zUnlinkProjectTopicPath = z.object({
    id: z.uuid()
});

/**
 * Unlink the Telegram topic from the project; the topic itself stays
 */
export const zUnlinkProjectTopicResponse = z.void();

export const zOpenProjectTopicPath = z.object({
    id: z.uuid()
});

/**
 * Create a topic for the project in the private chat with the Telegram bot
 */
export const zOpenProjectTopicResponse = zProject;

export const zAddProjectFilesBody = zProjectFilesBody;

export const zAddProjectFilesPath = z.object({
    id: z.uuid()
});

/**
 * Attach artifacts to the knowledge base of a project
 */
export const zAddProjectFilesResponse = zProject;

export const zRemoveProjectFilePath = z.object({
    artifactId: z.uuid(),
    id: z.uuid()
});

/**
 * Detach an artifact from a project; it stays in the library
 */
export const zRemoveProjectFileResponse = z.void();

/**
 * Whether a message would get an answer, and why not
 */
export const zGetAiStatusResponse = zAiStatus;

export const zSetAiEnabledBody = zAiSwitchBody;

/**
 * The main switch of AI; the hub keeps working without a model
 */
export const zSetAiEnabledResponse = zAiStatus;

export const zDeleteAiProviderPath = z.object({
    id: z.uuid()
});

/**
 * Disconnect a provider and the roles it served
 */
export const zDeleteAiProviderResponse = z.void();

export const zSetAiProviderLimitsBody = zAiProviderLimitsBody;

export const zSetAiProviderLimitsPath = z.object({
    id: z.uuid()
});

/**
 * How much a connection may ask at once
 */
export const zSetAiProviderLimitsResponse = zAiProvider;

export const zUpdateAiProviderBody2 = zUpdateAiProviderBody;

export const zUpdateAiProviderPath = z.object({
    id: z.uuid()
});

/**
 * Change a connection; a new key or address the provider refuses is not saved
 */
export const zUpdateAiProviderResponse = zAiProvider;

/**
 * Provider kinds this hub can connect: the core ones and those modules add
 */
export const zListAiProviderKindsResponse = zAiProviderKindList;

/**
 * What is left at the providers that report a balance
 */
export const zListAiBalancesResponse = zAiBalanceList;

/**
 * Connected AI providers; keys never leave the server
 */
export const zListAiProvidersResponse = zAiProviderList;

export const zCreateAiProviderBody2 = zCreateAiProviderBody;

/**
 * Connect an AI provider
 */
export const zCreateAiProviderResponse = zAiProvider;

export const zListAiModelsPath = z.object({
    id: z.uuid()
});

/**
 * Models of a provider with the capabilities it reports
 */
export const zListAiModelsResponse = zAiModelList;

export const zRefreshAiModelsPath = z.object({
    id: z.uuid()
});

/**
 * Ask the provider for its models again; a failure keeps the stored list
 */
export const zRefreshAiModelsResponse = zAiModelList;

/**
 * The models of the administrator offered to this account, its monthly cap and spending
 */
export const zGetAiSharedResponse = zAiShared;

/**
 * Which model answers for each role
 */
export const zListAiRolesResponse = zAiRoleList;

export const zSetAiRoleBody2 = zSetAiRoleBody;

export const zSetAiRolePath = z.object({
    role: z.enum([
        'chat',
        'fast',
        'search',
        'vision',
        'voice',
        'image',
        'tts'
    ])
});

/**
 * Choose the model of a role; capability switches by hand win over detection
 */
export const zSetAiRoleResponse = zAiRole;

/**
 * When the bot answers aloud, in which voice and how fast
 */
export const zGetVoiceRepliesResponse = zVoiceReplies;

export const zSetVoiceRepliesBody = zVoiceRepliesInput;

/**
 * Change the voice answers; they need a model on the `tts` role
 */
export const zSetVoiceRepliesResponse = zVoiceReplies;

export const zUploadAttachmentBody2 = zUploadAttachmentBody;

/**
 * Upload a file for a message; send its id with the message
 */
export const zUploadAttachmentResponse = zAttachment;

export const zTranscribeVoiceBody = zTranscribeBody;

/**
 * Turn a recording into text; the recording is not kept
 */
export const zTranscribeVoiceResponse = zTranscript;

/**
 * The built-in sources of web search and the owner's own feeds
 */
export const zListWebSourcesResponse = zWebSourceList;

export const zCreateWebSourceBody2 = zCreateWebSourceBody;

/**
 * Add an RSS or Atom feed the agent can read by name
 */
export const zCreateWebSourceResponse = zWebSource;

export const zDeleteWebSourcePath = z.object({
    id: z.uuid()
});

/**
 * Remove an own feed
 */
export const zDeleteWebSourceResponse = z.void();

export const zUpdateWebSourceBody2 = zUpdateWebSourceBody;

export const zUpdateWebSourcePath = z.object({
    id: z.uuid()
});

/**
 * Rename, re-address, switch off or on an own feed
 */
export const zUpdateWebSourceResponse = zWebSource;

/**
 * The version of the hub, the published ones and whether one of them is newer
 */
export const zGetAboutResponse = zAboutHub;

/**
 * Ask for a newer version of the hub now
 */
export const zCheckHubUpdateResponse = zAboutHub;

/**
 * Packages of the catalog against what is installed; read again when older than six hours
 */
export const zGetModuleCatalogResponse = zModuleCatalog;

/**
 * Read the catalog again now
 */
export const zCheckModuleCatalogResponse = zModuleCatalog;

export const zDownloadCatalogPackagePath = z.object({
    slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/)
});

/**
 * The package file of a module of the catalog, checked against its sum in the index
 */
export const zDownloadCatalogPackageResponse = zCatalogPackage;

/**
 * Whether the hub or its packages have newer versions
 */
export const zGetUpdatesResponse = zAvailableUpdates;

/**
 * Whether a question to the search would be answered, and why not
 */
export const zGetSearchAskStatusResponse = zSearchAskStatus;

export const zAskSearchBody = zSearchAskBody;

/**
 * Ask the search a question; a model that can only read answers it in the worker
 */
export const zAskSearchResponse = zSearchAskAccepted;

export const zCancelSearchQuestionPath = z.object({
    id: z.uuid()
});

/**
 * Take back a question that is not answered yet
 */
export const zCancelSearchQuestionResponse = z.void();

export const zGetSearchAnswerPath = z.object({
    id: z.uuid()
});

/**
 * The answer to a question, kept for a quarter of an hour
 */
export const zGetSearchAnswerResponse = zSearchAnswer;

/**
 * The sections a question looks through and which are kept from the model
 */
export const zListSearchSectionsResponse = zSearchSections;

export const zSetSearchSectionsBody2 = zSetSearchSectionsBody;

/**
 * Keep sections of the hub from the model of a question
 */
export const zSetSearchSectionsResponse = zSearchSections;

/**
 * The questions of the agent that still wait for the owner
 */
export const zListAsksResponse = zAskList;

/**
 * What the agent may ask by itself and how often
 */
export const zGetAskSettingsResponse = zAskSettings;

export const zSetAskSettingsBody = zAskSettingsBody;

/**
 * Change the switches, the daily cap and the evening talk
 */
export const zSetAskSettingsResponse = zAskSettings;

export const zGetAskPath = z.object({
    id: z.uuid()
});

/**
 * One question, such as while its answer is being sorted
 */
export const zGetAskResponse = zAsk;

export const zDecideAskBody = zAskDecision;

export const zDecideAskPath = z.object({
    id: z.uuid()
});

/**
 * Yes, no or never offer this again
 */
export const zDecideAskResponse = zAskResult;

export const zAnswerAskValueBody = zAskValue;

export const zAnswerAskValuePath = z.object({
    id: z.uuid()
});

/**
 * Answer a question about a missing field; the record gets it
 */
export const zAnswerAskValueResponse = zAskResult;

export const zRecordAskFormBody = zAskRecord;

export const zRecordAskFormPath = z.object({
    id: z.uuid()
});

/**
 * Record what a form of the question holds; no model is involved
 */
export const zRecordAskFormResponse = zAskResult;

export const zAnswerAskBody = zAskAnswer;

export const zAnswerAskPath = z.object({
    id: z.uuid()
});

/**
 * Answer in words; a model sorts the answer into a card in the background
 */
export const zAnswerAskResponse = zAsk;

export const zConfirmAskCardBody = zAskConfirm;

export const zConfirmAskCardPath = z.object({
    id: z.uuid()
});

/**
 * Write the items of the card as edited; the ones left out are dropped
 */
export const zConfirmAskCardResponse = zAskResult;

/**
 * The key to subscribe with and the browsers that did
 */
export const zGetPushStateResponse = zPushState;

export const zSubscribePushBody = zPushSubscription;

/**
 * Send critical notifications to this browser
 */
export const zSubscribePushResponse = zPushSaved;

export const zRemovePushSubscriptionPath = z.object({
    id: z.uuid()
});

/**
 * Stop sending to a browser
 */
export const zRemovePushSubscriptionResponse = z.void();

/**
 * How the bot and the Mini App are set up; never the token
 */
export const zGetTelegramConnectionResponse = zTelegramConnection;

/**
 * Whether the owner has the bot blocked
 */
export const zGetTelegramReachResponse = zTelegramReach;

/**
 * The name and the picture of the bot, asked from Telegram
 */
export const zGetTelegramProfileResponse = zTelegramProfile;

/**
 * Ask Telegram whether the bot and its webhook work
 */
export const zCheckTelegramResponse = zTelegramCheck;

/**
 * Forget the stored token and fall back to the environment
 */
export const zDropTelegramTokenResponse = zTelegramConnection;

export const zSetTelegramTokenBody = zTelegramToken;

/**
 * Replace the bot token; it is checked with Telegram, sealed and applied without a restart
 */
export const zSetTelegramTokenResponse = zTelegramConnection;

export const zSetTelegramModeBody = zTelegramModeChoice;

/**
 * Webhook, polling or off
 */
export const zSetTelegramModeResponse = zTelegramConnection;

/**
 * Start the bot again with the stored settings
 */
export const zReconnectTelegramResponse = zTelegramConnection;

export const zSetTelegramMiniAppBody = zTelegramMiniAppChoice;

/**
 * Switch the Mini App and its menu button; switching off ends the sessions it opened
 */
export const zSetTelegramMiniAppResponse = zTelegramConnection;

export const zSetTelegramMiniAppUrlBody = zTelegramMiniAppUrl;

/**
 * Change the address the Mini App opens; it is a place the owner signs in from
 */
export const zSetTelegramMiniAppUrlResponse = zTelegramConnection;

/**
 * Whether the address of the Mini App answers
 */
export const zCheckTelegramMiniAppResponse = zTelegramMiniAppCheck;

/**
 * Forget the list of strangers
 */
export const zClearTelegramStrangersResponse = zTelegramStrangers;

/**
 * People other than the owner who wrote to the bot; never what they wrote
 */
export const zListTelegramStrangersResponse = zTelegramStrangers;

/**
 * What can be saved without a model
 */
export const zGetCaptureOptionsResponse = zCaptureOptions;

export const zSaveCaptureBody = zCapture;

/**
 * Save a text as a note, a task or a reminder; a reminder without a date asks for one
 */
export const zSaveCaptureResponse = zCaptureResult;

export const zCheckInvitationBody = zInvitationBody;

/**
 * Whether the invitation the Mini App was opened with still works
 */
export const zCheckInvitationResponse = zInvitationCheck;

export const zAcceptInvitationBody = zInvitationBody;

/**
 * Make an account with the invitation and sign in
 */
export const zAcceptInvitationResponse = z.void();
