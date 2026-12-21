# Edge Functions (source exported from production)

Read-only export from the `focusly` project (lxlpnynpatnsfvvvxwwx). Nothing was deployed from here.
These are Deno files; the Next.js app does not compile or bundle them.

| Function | Deployed version at export | verify_jwt | Who calls it | Secrets it reads (set in Supabase, never in git) |
|---|---|---|---|---|
| `generate-weekly-report` | 5 | true | the Statistics page | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` (optional; without it the report is rule-based) |
| `send-test-push` | 4 | true | the Schedule page | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` |
| `send-scheduled-push` | 3 | **false** | pg_cron, every minute; protected by the `x-focusly-cron-secret` header checked against Vault | same as above |

Deploying any of these changes a live service; do it on the TEST project first and only with approval.
Known issues are tracked outside git (audit): the weekly report accepts `force: true` without a limit.
