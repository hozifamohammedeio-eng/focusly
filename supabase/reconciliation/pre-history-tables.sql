-- REFERENCE SNAPSHOT, NOT A MIGRATION. Never run this against production.
-- Definitions of the 8 public tables that existed before the migration history began (created by the old app).
-- Read-only export from the production catalog. They depend on auth.users, public.set_updated_at() and the
-- focusly_legacy tables. anon and authenticated have no privileges on them.

-- ---------- public.ai_usage ----------
create table public.ai_usage (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  request_type text not null,
  success boolean not null,
  created_at timestamp with time zone default now() not null
);
alter table public.ai_usage add constraint ai_usage_pkey PRIMARY KEY (id);
alter table public.ai_usage add constraint ai_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX ai_usage_user_created_idx ON public.ai_usage USING btree (user_id, created_at);
alter table public.ai_usage enable row level security;
create policy ai_usage_own on public.ai_usage as permissive for all to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
revoke all on public.ai_usage from anon, authenticated;

-- ---------- public.planner_items ----------
create table public.planner_items (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  subject_id uuid,
  task_id uuid,
  title text not null,
  scheduled_date date not null,
  start_time time without time zone,
  end_time time without time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.planner_items add constraint planner_items_pkey PRIMARY KEY (id);
alter table public.planner_items add constraint planner_items_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES focusly_legacy.subjects(id) ON DELETE SET NULL;
alter table public.planner_items add constraint planner_items_task_id_fkey FOREIGN KEY (task_id) REFERENCES focusly_legacy.tasks(id) ON DELETE SET NULL;
alter table public.planner_items add constraint planner_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.planner_items add constraint planner_items_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 200)));
CREATE INDEX planner_user_date_idx ON public.planner_items USING btree (user_id, scheduled_date);
CREATE TRIGGER planner_set_updated_at BEFORE UPDATE ON public.planner_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();
alter table public.planner_items enable row level security;
create policy planner_own on public.planner_items as permissive for all to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
revoke all on public.planner_items from anon, authenticated;

-- ---------- public.prayer_logs ----------
create table public.prayer_logs (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  prayer_date date not null,
  prayer_name text not null,
  scheduled_time timestamp with time zone,
  completed boolean default false not null,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.prayer_logs add constraint prayer_logs_user_id_prayer_date_prayer_name_key UNIQUE (user_id, prayer_date, prayer_name);
alter table public.prayer_logs add constraint prayer_logs_pkey PRIMARY KEY (id);
alter table public.prayer_logs add constraint prayer_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.prayer_logs add constraint prayer_logs_prayer_name_check CHECK ((prayer_name = ANY (ARRAY['Fajr'::text, 'Dhuhr'::text, 'Asr'::text, 'Maghrib'::text, 'Isha'::text])));
CREATE INDEX prayer_logs_user_date_idx ON public.prayer_logs USING btree (user_id, prayer_date);
CREATE INDEX prayer_logs_user_prayer_date_idx ON public.prayer_logs USING btree (user_id, prayer_name, prayer_date);
CREATE TRIGGER prayer_logs_set_updated_at BEFORE UPDATE ON public.prayer_logs FOR EACH ROW EXECUTE FUNCTION set_updated_at();
alter table public.prayer_logs enable row level security;
create policy prayer_logs_own on public.prayer_logs as permissive for all to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
revoke all on public.prayer_logs from anon, authenticated;

-- ---------- public.prayer_preferences ----------
create table public.prayer_preferences (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  enabled boolean default false not null,
  country_code text,
  city text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  timezone text default 'UTC'::text not null,
  calculation_method integer default 3 not null,
  madhab_preference text,
  notify_before_minutes integer default 0 not null,
  prayer_notifications_enabled boolean default false not null,
  enabled_prayers text[] default ARRAY['Fajr'::text, 'Dhuhr'::text, 'Asr'::text, 'Maghrib'::text, 'Isha'::text] not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.prayer_preferences add constraint prayer_preferences_user_id_key UNIQUE (user_id);
alter table public.prayer_preferences add constraint prayer_preferences_pkey PRIMARY KEY (id);
alter table public.prayer_preferences add constraint prayer_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.prayer_preferences add constraint prayer_preferences_calculation_method_check CHECK (((calculation_method >= 0) AND (calculation_method <= 99)));
alter table public.prayer_preferences add constraint prayer_preferences_city_check CHECK (((city IS NULL) OR ((char_length(city) >= 1) AND (char_length(city) <= 120))));
alter table public.prayer_preferences add constraint prayer_preferences_country_code_check CHECK (((country_code IS NULL) OR ((char_length(country_code) >= 2) AND (char_length(country_code) <= 3))));
alter table public.prayer_preferences add constraint prayer_preferences_madhab_preference_check CHECK ((madhab_preference = ANY (ARRAY['standard'::text, 'hanafi'::text])));
alter table public.prayer_preferences add constraint prayer_preferences_notify_before_minutes_check CHECK (((notify_before_minutes >= 0) AND (notify_before_minutes <= 60)));
CREATE TRIGGER prayer_preferences_set_updated_at BEFORE UPDATE ON public.prayer_preferences FOR EACH ROW EXECUTE FUNCTION set_updated_at();
alter table public.prayer_preferences enable row level security;
create policy prayer_preferences_own on public.prayer_preferences as permissive for all to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
revoke all on public.prayer_preferences from anon, authenticated;

-- ---------- public.push_subscriptions ----------
create table public.push_subscriptions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.push_subscriptions add constraint push_subscriptions_endpoint_key UNIQUE (endpoint);
alter table public.push_subscriptions add constraint push_subscriptions_pkey PRIMARY KEY (id);
alter table public.push_subscriptions add constraint push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions USING btree (user_id);
CREATE TRIGGER push_subscriptions_set_updated_at BEFORE UPDATE ON public.push_subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
alter table public.push_subscriptions enable row level security;
create policy push_subscriptions_own on public.push_subscriptions as permissive for all to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
revoke all on public.push_subscriptions from anon, authenticated;

-- ---------- public.reminders ----------
create table public.reminders (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  entity_type text not null,
  entity_id uuid,
  notification_key text,
  remind_at timestamp with time zone not null,
  type text not null,
  payload jsonb default '{}'::jsonb not null,
  sent_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);
alter table public.reminders add constraint reminders_notification_key_key UNIQUE (notification_key);
alter table public.reminders add constraint reminders_user_id_entity_type_entity_id_remind_at_type_key UNIQUE (user_id, entity_type, entity_id, remind_at, type);
alter table public.reminders add constraint reminders_pkey PRIMARY KEY (id);
alter table public.reminders add constraint reminders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.reminders add constraint reminders_entity_type_check CHECK ((entity_type = ANY (ARRAY['task'::text, 'planner_item'::text, 'prayer'::text, 'focus'::text])));
CREATE INDEX reminders_due_idx ON public.reminders USING btree (remind_at) WHERE (sent_at IS NULL);
CREATE INDEX reminders_user_due_idx ON public.reminders USING btree (user_id, remind_at);
alter table public.reminders enable row level security;
create policy reminders_own on public.reminders as permissive for all to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
revoke all on public.reminders from anon, authenticated;

-- ---------- public.study_sessions ----------
create table public.study_sessions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  subject_id uuid,
  task_id uuid,
  duration_minutes integer not null,
  session_type text not null,
  started_at timestamp with time zone not null,
  completed_at timestamp with time zone,
  completed boolean default false not null
);
alter table public.study_sessions add constraint study_sessions_pkey PRIMARY KEY (id);
alter table public.study_sessions add constraint study_sessions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES focusly_legacy.subjects(id) ON DELETE SET NULL;
alter table public.study_sessions add constraint study_sessions_task_id_fkey FOREIGN KEY (task_id) REFERENCES focusly_legacy.tasks(id) ON DELETE SET NULL;
alter table public.study_sessions add constraint study_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.study_sessions add constraint study_sessions_duration_minutes_check CHECK ((duration_minutes > 0));
alter table public.study_sessions add constraint study_sessions_session_type_check CHECK ((session_type = ANY (ARRAY['focus'::text, 'short_break'::text, 'long_break'::text])));
CREATE INDEX sessions_user_started_idx ON public.study_sessions USING btree (user_id, started_at);
alter table public.study_sessions enable row level security;
create policy sessions_own on public.study_sessions as permissive for all to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
revoke all on public.study_sessions from anon, authenticated;

-- ---------- public.user_preferences ----------
create table public.user_preferences (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  theme_mode text default 'system'::text not null,
  accent_color text default '#4f6fbd'::text not null,
  radius_style text default 'rounded'::text not null,
  interface_density text default 'comfortable'::text not null,
  pomodoro_focus_minutes integer default 25 not null,
  pomodoro_break_minutes integer default 5 not null,
  pomodoro_long_break_minutes integer default 15 not null,
  sessions_before_long_break integer default 4 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  task_notifications_enabled boolean default false not null,
  planner_notifications_enabled boolean default false not null,
  pomodoro_notifications_enabled boolean default false not null,
  timezone text default 'UTC'::text not null
);
alter table public.user_preferences add constraint user_preferences_user_id_key UNIQUE (user_id);
alter table public.user_preferences add constraint user_preferences_pkey PRIMARY KEY (id);
alter table public.user_preferences add constraint user_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_preferences add constraint user_preferences_accent_color_check CHECK ((accent_color ~ '^#[0-9A-Fa-f]{6}$'::text));
alter table public.user_preferences add constraint user_preferences_interface_density_check CHECK ((interface_density = ANY (ARRAY['comfortable'::text, 'compact'::text])));
alter table public.user_preferences add constraint user_preferences_pomodoro_break_minutes_check CHECK (((pomodoro_break_minutes >= 1) AND (pomodoro_break_minutes <= 60)));
alter table public.user_preferences add constraint user_preferences_pomodoro_focus_minutes_check CHECK (((pomodoro_focus_minutes >= 5) AND (pomodoro_focus_minutes <= 120)));
alter table public.user_preferences add constraint user_preferences_pomodoro_long_break_minutes_check CHECK (((pomodoro_long_break_minutes >= 1) AND (pomodoro_long_break_minutes <= 90)));
alter table public.user_preferences add constraint user_preferences_radius_style_check CHECK ((radius_style = ANY (ARRAY['soft'::text, 'rounded'::text, 'extra-rounded'::text])));
alter table public.user_preferences add constraint user_preferences_sessions_before_long_break_check CHECK (((sessions_before_long_break >= 1) AND (sessions_before_long_break <= 10)));
alter table public.user_preferences add constraint user_preferences_theme_mode_check CHECK ((theme_mode = ANY (ARRAY['light'::text, 'dark'::text, 'system'::text])));
CREATE TRIGGER preferences_set_updated_at BEFORE UPDATE ON public.user_preferences FOR EACH ROW EXECUTE FUNCTION set_updated_at();
alter table public.user_preferences enable row level security;
create policy preferences_own on public.user_preferences as permissive for all to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
revoke all on public.user_preferences from anon, authenticated;
