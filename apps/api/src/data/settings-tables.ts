interface SettingsTable {
  name: string;
  key: readonly string[];
  user?: boolean;
  only?: readonly string[];
  omit?: readonly string[];
  sealed?: readonly string[];
  filter?: string;
}

export const APP_KEYS = [
  "audit.retentionDays",
  "interface-theme",
  "registration",
  "telegram.connection",
  "telegram.mini_app",
  "telemetry",
  "web_push.vapid",
];

// An allowlist keeps account credentials and runtime records out as the database grows
export const TABLES: readonly SettingsTable[] = [
  { name: "app_setting", key: ["key"] },
  { name: "module_setting", key: ["module_slug", "key"] },
  { name: "module_secret", key: ["module_slug", "name"], sealed: ["sealed"] },
  {
    name: "user",
    key: ["id"],
    only: [
      "id",
      "language",
      "timezone",
      "display_name",
      "name_edited",
      "profile_from_telegram",
      "new_part_after_hours",
      "chat_text_size",
      "ask_before_write",
      "plan_approval",
    ],
  },
  { name: "user_setting", key: ["user_id", "key"], user: true },
  { name: "module_user_setting", key: ["user_id", "module_slug", "key"], user: true },
  {
    name: "module_user_secret",
    key: ["user_id", "module_slug", "name"],
    user: true,
    sealed: ["sealed"],
  },
  {
    name: "module_vault",
    key: ["user_id", "module_slug", "name"],
    user: true,
    omit: ["revision", "lease_id", "lease_until"],
    sealed: ["sealed"],
  },
  { name: "account_rights", key: ["user_id"], user: true },
  { name: "rights_profile", key: ["id"], user: true },
  { name: "notification_setting", key: ["user_id"], user: true, omit: ["focus_until"] },
  { name: "ask_setting", key: ["user_id"], user: true },
  { name: "calendar_setting", key: ["user_id"], user: true },
  { name: "home_setting", key: ["user_id"], user: true },
  { name: "theme", key: ["id"], user: true },
  { name: "theme_setting", key: ["user_id"], user: true },
  {
    name: "ai_provider",
    key: ["id"],
    user: true,
    sealed: ["api_key_enc"],
    omit: ["models", "models_fetched_at", "models_checked_at", "models_error_code"],
  },
  { name: "ai_assignment", key: ["user_id", "role"], user: true },
  { name: "ai_fallback", key: ["user_id", "role", "position"], user: true },
  { name: "budget_limit", key: ["user_id"], user: true, omit: ["warned"] },
  { name: "spending_limit", key: ["user_id", "scope", "key"], user: true, omit: ["warned"] },
  { name: "search_setting", key: ["user_id"], user: true },
  { name: "web_source", key: ["user_id", "slug"], user: true },
  {
    name: "scheduled_fire",
    key: ["user_id", "source", "key"],
    user: true,
    filter:
      "rrule IS NOT NULL AND local_start IS NOT NULL AND (source = 'core' OR source LIKE 'automation:%')",
    omit: ["claimed_at", "done_at", "last_fired_at"],
  },
  {
    name: "mcp_server",
    key: ["user_id", "key"],
    user: true,
    sealed: ["values", "oauth"],
    omit: ["oauth_state", "oauth_state_at", "check_id", "check_queued_at"],
  },
  { name: "agent_skill", key: ["user_id", "name"], user: true, sealed: ["values"] },
];
