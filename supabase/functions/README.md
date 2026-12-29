# Edge Functions

Deno files; the Next.js app does not compile or bundle them. Secrets are set in Supabase, never in git.

| Function | verify_jwt | Called by | Secrets |
|---|---|---|---|
| `generate-weekly-report` | true | the Statistics page | `ANTHROPIC_API_KEY` (optional; without it the report is rule-based) |
| `send-test-push` | true | the Schedule page | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` |
| `send-scheduled-push` | false: it checks its own header | a database job, every minute | same as above |

`_shared/push-endpoint.ts` is used by both push functions; deploy it with each of them.

## Order

A function that counts requests in the database refuses to work while its counter is missing, so apply migrations first,
then deploy the functions, then the app.

- AI limits per user (`consume_ai_quota`): companion 50 a day / 8 a minute, planner 10 / 3, weekly report 5 / 2. Days are UTC.
- Notifications: up to 10 devices per user; test notifications 3 a minute / 20 a day (`consume_push_test_quota`).
- Age confirmation: `20261221140000_age_consent.sql`, then the app, then `20261221150000_age_consent_required.sql`.
