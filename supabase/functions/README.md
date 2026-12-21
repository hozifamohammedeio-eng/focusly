# Edge Functions (source exported from production)

Read-only export from the `focusly` project (lxlpnynpatnsfvvvxwwx). Nothing was deployed from here.
These are Deno files; the Next.js app does not compile or bundle them.

| Function | Deployed version at export | verify_jwt | Who calls it | Secrets it reads (set in Supabase, never in git) |
|---|---|---|---|---|
| `generate-weekly-report` | 5 | true | the Statistics page | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` (optional; without it the report is rule-based) |
| `send-test-push` | 4 | true | the Schedule page | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` |
| `send-scheduled-push` | 3 | **false** | pg_cron, every minute; protected by the `x-focusly-cron-secret` header checked against Vault | same as above |

Deploying any of these changes a live service; do it on the TEST project first and only with approval.
## AI limits (order matters)

Per-user limits live in the database function `consume_ai_quota` (migrations `20261221120000_ai_rate_limits.sql` and `20261221130000_ai_rate_usage_retention.sql`; the
second deletes counters 30 days old every night through pg_cron):
companion 50 a day / 8 a minute, planner 10 / 3, weekly report 5 / 2 (days are UTC). A cached report is free; every
generated report counts, `force: true` included. The app and the report function refuse AI requests when the function
is missing, so on each project: **1. apply the two migrations, 2. deploy `generate-weekly-report`, 3. deploy the app.**
