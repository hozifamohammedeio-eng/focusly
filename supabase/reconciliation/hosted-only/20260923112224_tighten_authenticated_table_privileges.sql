
-- Least-privilege hardening for authenticated API users.
-- Keep only CRUD privileges needed by the app; RLS still scopes rows.

revoke truncate, references, trigger
on table public.study_push_subscriptions
from authenticated;

revoke truncate, references, trigger
on table public.study_schedule_items
from authenticated;

revoke truncate, references, trigger
on table public.weekly_ai_reports
from authenticated;

-- Internal delivery log remains server-only.
revoke all
on table public.study_notification_deliveries
from anon, authenticated;
