# Hosted-only migrations (read from hosted supabase_migrations.schema_migrations)

Project: focusly (lxlpnynpatnsfvvvxwwx). Each .sql file is byte-identical to the
statements stored on hosted (md5 verified). Version = file name prefix.

IMPORTANT: 20260923092531_scheduled_study_push_notifications.sql hardcodes the
PRODUCTION edge-function URL in cron.schedule(). Never apply it unchanged to a
TEST project: the TEST database would call production every minute. For TEST,
skip the cron.schedule block or change the URL to the TEST project.

Related sources in this repo:
- Edge Functions: `supabase/functions/` (exported from production).
- Tables that predate the migration history: `supabase/reconciliation/pre-history-tables.sql` (reference only).
- The 3 other hosted-only migrations: in `supabase/reconciliation/`.

These files are a record, not a migration chain: `supabase/migrations/` alone does not rebuild the whole hosted
database. Apply nothing here without reviewing it first.
