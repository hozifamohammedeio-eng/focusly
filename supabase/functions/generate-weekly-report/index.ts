import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const MODEL = "claude-haiku-4-5-20251001";

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function dateKey(input: Date | string, timeZone: string) {
  const date = input instanceof Date ? input : new Date(input);

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

  return values.year + "-" + values.month + "-" + values.day;
}

function safeJson(text: string) {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");

  return JSON.parse(cleaned);
}

// "5 دقايق" style agreement: the plural form is used only for 3–10.
function arCount(count: number, one: string, few: string) {
  return new Intl.PluralRules("ar").select(count) === "few" ? few : one;
}

function percentChange(current: number, previous: number) {
  if (previous <= 0) return current > 0 ? null : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function clampPercent(value: number) {
  return Math.max(0, Math.round(value));
}

function fallbackReport(summary: any, locale: string) {
  const ar = locale === "ar";
  const total = summary.total_study_minutes ?? 0;
  const previous = summary.previous_7_days_study_minutes ?? 0;
  const diff = summary.study_minutes_change ?? total - previous;
  const sessions = summary.focus_sessions ?? 0;
  const tasks = summary.completed_tasks ?? 0;
  const activeDays = summary.active_study_days ?? 0;
  const goalAchievement = summary.weekly_goal_achievement_percent ?? 0;
  const bestDay = summary.best_day;
  const leastDay = summary.least_day;
  const top = summary.subjects?.[0];

  const metrics = {
    total_minutes: total,
    previous_minutes: previous,
    change_minutes: diff,
    change_percent: summary.study_minutes_change_percent,
    focus_sessions: sessions,
    completed_tasks: tasks,
    active_days: activeDays,
    weekly_goal_minutes: summary.weekly_goal_minutes,
    goal_achievement_percent: goalAchievement,
    best_day: bestDay ?? null,
    least_day: leastDay ?? null,
    subjects: summary.subjects ?? [],
  };

  if (ar) {
    const trend =
      diff > 0
        ? `وقت المذاكرة زاد بمقدار ${diff} دقيقة مقارنة بالأسبوع السابق.`
        : diff < 0
          ? `وقت المذاكرة قل بمقدار ${Math.abs(diff)} دقيقة مقارنة بالأسبوع السابق.`
          : "وقت المذاكرة قريب من الأسبوع السابق.";

    return {
      headline: "تحليل أسبوع الدراسة",
      summary: `تم تسجيل ${total} ${arCount(total, "دقيقة", "دقايق")} مذاكرة خلال آخر 7 أيام عبر ${sessions} ${arCount(sessions, "جلسة", "جلسات")} تركيز، مع إنجاز ${tasks} ${arCount(tasks, "مهمة", "مهام")}. أيام المذاكرة: ${activeDays} من 7. ${trend}`,
      highlights: [
        `تم تحقيق ${goalAchievement}% من الهدف الأسبوعي المسجّل داخل Focusly.`,
        bestDay
          ? `أعلى يوم مذاكرة كان ${bestDay.date} بإجمالي ${bestDay.minutes} دقيقة.`
          : "لا توجد بيانات كافية لتحديد أعلى يوم مذاكرة.",
        top
          ? `أكثر مادة حصلت على وقت مذاكرة: ${top.name} بنسبة ${top.percent}% من وقت المذاكرة.`
          : "لا توجد بيانات كافية لتحديد أكثر مادة مذاكرة.",
      ],
      attention: [
        leastDay
          ? leastDay.minutes === 0
            ? `لم يتم تسجيل مذاكرة يوم ${leastDay.date}.`
            : `أقل يوم مذاكرة كان ${leastDay.date} بإجمالي ${leastDay.minutes} دقيقة.`
          : "لا توجد بيانات كافية لتحديد أقل يوم مذاكرة.",
        summary.subjects?.length > 1
          ? "راجع توزيع الوقت بين المواد حتى لا تتركز أغلب المذاكرة في مادة واحدة."
          : "اربط جلسات التركيز بالمواد للحصول على تحليل أدق لتوزيع وقت المذاكرة.",
      ],
      next_week: [
        "وزّع الهدف الأسبوعي على عدة أيام بدل الاعتماد على يوم أو يومين فقط.",
        "خصّص وقتًا واضحًا للمواد التي حصلت على نسبة قليلة من وقت المذاكرة.",
        "راجع المهام المتأخرة في بداية الأسبوع وحدد أهم 3 أولويات.",
      ],
      guardian_note:
        "يعرض التقرير اتجاهات المذاكرة المسجّلة داخل Focusly فقط. الأنسب استخدام الأرقام لمتابعة الانتظام وتوزيع الوقت وتشجيع الطالب، وليس للحكم على قدراته أو مقارنته بغيره.",
      metrics,
    };
  }

  const trend =
    diff > 0
      ? `Study time increased by ${diff} minutes compared with the previous week.`
      : diff < 0
        ? `Study time decreased by ${Math.abs(diff)} minutes compared with the previous week.`
        : "Study time was similar to the previous week.";

  return {
    headline: "Weekly study analysis",
    summary: `${total} study minutes were recorded across ${sessions} focus sessions, with ${tasks} completed tasks and activity on ${activeDays} of 7 days. ${trend}`,
    highlights: [
      `${goalAchievement}% of the weekly study goal was reached.`,
      bestDay
        ? `The strongest study day was ${bestDay.date} with ${bestDay.minutes} minutes.`
        : "There is not enough data to identify the strongest study day.",
      top
        ? `The most-studied subject was ${top.name}, representing ${top.percent}% of study time.`
        : "There is not enough subject data to identify a most-studied subject.",
    ],
    attention: [
      leastDay
        ? leastDay.minutes === 0
          ? `No study activity was recorded on ${leastDay.date}.`
          : `The lowest-study day was ${leastDay.date} with ${leastDay.minutes} minutes.`
        : "There is not enough data to identify the lowest-study day.",
      summary.subjects?.length > 1
        ? "Review the subject balance so study time does not become concentrated in one subject."
        : "Attach focus sessions to subjects for more accurate subject distribution.",
    ],
    next_week: [
      "Spread the weekly target across several days instead of relying on one or two days.",
      "Set aside time for subjects that received a small share of study time.",
      "Review overdue tasks at the start of the week and choose the top 3 priorities.",
    ],
    guardian_note:
      "This report reflects study activity recorded in Focusly only. It is best used to understand consistency and time distribution and to support the student, rather than judge ability or compare them with others.",
    metrics,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Missing authorization" }, 401);
  }

  const token = authHeader.slice("Bearer ".length);
  const { data: { user }, error: userError } = await admin.auth.getUser(token);

  if (userError || !user) return jsonResponse({ error: "Invalid user session" }, 401);

  const body = await req.json().catch(() => ({}));
  const force = body?.force === true;

  if (!force) {
    const { data: cached } = await admin
      .from("weekly_ai_reports")
      .select("*")
      .eq("user_id", user.id)
      .gte("generated_at", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString())
      .order("generated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (cached) return jsonResponse({ cached: true, report: cached });
  }

  // Per-user limit, counted in the database, for every report that is generated (force: true included). The call runs
  // as the signed-in user, so the counter cannot be charged to anyone else. No counter, no report.
  const asUser = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: quota, error: quotaError } = await asUser.rpc("consume_ai_quota", { p_feature: "weekly_report" });
  if (quotaError || !quota) return jsonResponse({ error: "Report limit unavailable" }, 503);
  if (quota.allowed !== true) return jsonResponse({ error: "limit", reason: quota.reason }, 429);

  const [settingsResult, profileResult, subjectsResult] = await Promise.all([
    admin.from("user_settings").select("locale, time_zone").eq("user_id", user.id).single(),
    admin.from("profiles").select("daily_goal_minutes").eq("id", user.id).single(),
    admin.from("subjects").select("id, name").eq("user_id", user.id).is("archived_at", null),
  ]);

  const locale = settingsResult.data?.locale === "ar" ? "ar" : "en";
  const timeZone = settingsResult.data?.time_zone || "UTC";
  const dailyGoalMinutes = profileResult.data?.daily_goal_minutes ?? 120;

  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000);
  const previousStart = new Date(periodEnd.getTime() - 14 * 24 * 60 * 60 * 1000);

  const [sessionsResult, tasksResult] = await Promise.all([
    admin
      .from("focus_sessions")
      .select("id, duration_seconds, ended_at, started_at, subject_id, completed")
      .eq("user_id", user.id)
      .eq("completed", true)
      .gte("ended_at", previousStart.toISOString())
      .lt("ended_at", periodEnd.toISOString()),
    admin
      .from("tasks")
      .select("id, completed_at, status, subject_id")
      .eq("user_id", user.id)
      .gte("completed_at", previousStart.toISOString())
      .lt("completed_at", periodEnd.toISOString()),
  ]);

  if (sessionsResult.error || tasksResult.error) {
    return jsonResponse({ error: "Could not load weekly study data" }, 500);
  }

  const subjects = new Map(
    (subjectsResult.data ?? []).map((subject) => [subject.id, subject.name]),
  );

  const currentSessions = (sessionsResult.data ?? []).filter(
    (session) => session.ended_at && new Date(session.ended_at) >= periodStart,
  );

  const previousSessions = (sessionsResult.data ?? []).filter(
    (session) => session.ended_at && new Date(session.ended_at) < periodStart,
  );

  const currentTasks = (tasksResult.data ?? []).filter(
    (task) => task.completed_at && new Date(task.completed_at) >= periodStart,
  );

  const previousTasks = (tasksResult.data ?? []).filter(
    (task) => task.completed_at && new Date(task.completed_at) < periodStart,
  );

  const totalMinutes = Math.round(
    currentSessions.reduce((sum, session) => sum + Math.max(0, session.duration_seconds || 0), 0) / 60,
  );

  const previousMinutes = Math.round(
    previousSessions.reduce((sum, session) => sum + Math.max(0, session.duration_seconds || 0), 0) / 60,
  );

  const subjectMinutes = new Map<string, number>();
  const dailyMinutes = new Map<string, number>();

  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(periodEnd.getTime() - offset * 24 * 60 * 60 * 1000);
    dailyMinutes.set(dateKey(day, timeZone), 0);
  }

  for (const session of currentSessions) {
    const minutes = Math.round(Math.max(0, session.duration_seconds || 0) / 60);
    const noSubject = locale === "ar" ? "بدون مادة" : "No subject";
    const subject = session.subject_id ? subjects.get(session.subject_id) ?? noSubject : noSubject;

    subjectMinutes.set(subject, (subjectMinutes.get(subject) ?? 0) + minutes);

    const sourceDate = session.ended_at || session.started_at;
    const day = dateKey(sourceDate, timeZone);

    if (dailyMinutes.has(day)) {
      dailyMinutes.set(day, (dailyMinutes.get(day) ?? 0) + minutes);
    }
  }

  const subjectBreakdown = [...subjectMinutes.entries()]
    .map(([name, minutes]) => ({
      name,
      minutes,
      percent: totalMinutes > 0 ? Math.round((minutes / totalMinutes) * 100) : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const dayBreakdown = [...dailyMinutes.entries()]
    .map(([date, minutes]) => ({ date, minutes }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const activeStudyDays = dayBreakdown.filter((day) => day.minutes > 0).length;

  const bestDay = dayBreakdown.length
    ? [...dayBreakdown].sort((a, b) => b.minutes - a.minutes)[0]
    : null;

  const leastDay = dayBreakdown.length
    ? [...dayBreakdown].sort((a, b) => a.minutes - b.minutes)[0]
    : null;

  const weeklyGoalMinutes = dailyGoalMinutes * 7;
  const weeklyGoalAchievementPercent =
    weeklyGoalMinutes > 0
      ? clampPercent((totalMinutes / weeklyGoalMinutes) * 100)
      : 0;

  const summary = {
    period_days: 7,
    total_study_minutes: totalMinutes,
    previous_7_days_study_minutes: previousMinutes,
    study_minutes_change: totalMinutes - previousMinutes,
    study_minutes_change_percent: percentChange(totalMinutes, previousMinutes),
    focus_sessions: currentSessions.length,
    completed_tasks: currentTasks.length,
    previous_7_days_completed_tasks: previousTasks.length,
    completed_tasks_change: currentTasks.length - previousTasks.length,
    daily_goal_minutes: dailyGoalMinutes,
    weekly_goal_minutes: weeklyGoalMinutes,
    weekly_goal_achievement_percent: weeklyGoalAchievementPercent,
    average_daily_study_minutes: Math.round(totalMinutes / 7),
    active_study_days: activeStudyDays,
    best_day: bestDay,
    least_day: leastDay,
    subjects: subjectBreakdown,
    days: dayBreakdown,
  };

  let report = fallbackReport(summary, locale);
  let model = "focusly-rules-v2";

  const usableAnthropicKey =
    ANTHROPIC_API_KEY &&
    ANTHROPIC_API_KEY !== "PASTE_KEY_HERE" &&
    !ANTHROPIC_API_KEY.includes("المفتاح");

  if (usableAnthropicKey) {
    const languageInstruction =
      locale === "ar"
        ? "Write every user-facing field in clear Modern Standard Arabic that feels natural for students and guardians."
        : "Write every user-facing field in clear, natural English for students and guardians.";

    const prompt = [
      "You are generating a weekly study-progress report for a student-facing education app.",
      "The same report may also be read by the student's guardian from the student's dashboard.",
      "",
      "Use ONLY the provided aggregated study data.",
      "Do not infer intelligence, mental health, personality, family circumstances, or school ranking.",
      "Do not compare the student with peers.",
      "Do not use labels such as lazy, weak, gifted, failure, or excellent student.",
      "Do not encourage all-nighters, sleep loss, excessive study, or unhealthy pressure.",
      "Be supportive, specific, practical, and concise.",
      "Mention weekly goal progress, active study days, strongest/lowest day, subject balance, and week-over-week change when supported by the data.",
      "If there is little data, say that the available data is limited rather than inventing conclusions.",
      "",
      languageInstruction,
      "",
      'Return ONLY valid JSON with keys: headline, summary, highlights, attention, next_week, guardian_note.',
      "",
      "Study data:",
      JSON.stringify(summary),
    ].join("\n");

    try {
      const claudeResponse = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 900,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (claudeResponse.ok) {
        const claudeJson = await claudeResponse.json();
        const text = claudeJson?.content?.find(
          (block: { type?: string; text?: string }) => block?.type === "text",
        )?.text ?? "";

        const aiReport = safeJson(text);
        report = { ...aiReport, metrics: fallbackReport(summary, locale).metrics };
        model = MODEL;
      }
    } catch (error) {
      console.error("AI provider failed; using Focusly fallback", error);
    }
  }

  const { data: saved, error: saveError } = await admin
    .from("weekly_ai_reports")
    .insert({
      user_id: user.id,
      period_start: periodStart.toISOString(),
      period_end: periodEnd.toISOString(),
      locale,
      model,
      source_summary: summary,
      report,
    })
    .select("*")
    .single();

  if (saveError) return jsonResponse({ error: "Could not save weekly report" }, 500);

  return jsonResponse({
    cached: false,
    report: saved,
    provider: model,
  });
});
