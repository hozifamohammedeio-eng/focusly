"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validName } from "@/features/auth/validation";
import { educationFrom, validEducation } from "@/features/education/config";
import { UUID, validZone } from "@/features/planning/logic";
import type { TimerReply } from "./logic";
import { confirmedFocusXp } from "./completion";
import { challengeAwardsFromClaim, type ChallengeAward } from "@/features/challenges/receipt";
import { cityGrowthFromClaim, type CityGrowth } from "@/features/city/receipt";
import { achievementAwardsFromEvaluation, type AchievementAward } from "@/features/progression/achievement-receipt";
import { constructionState, type ConstructionState, type ConstructionAward } from "@/features/city/construction";
import { cityConstructionEnabled } from "@/features/city/flag";
import { confirmedSessionMessage, type StudyMessage } from "@/features/study-continuity/motivation";
import { dayInZone } from "@/features/planning/logic";
import type { CityV2Read } from "@/features/city3d/state";
import type { Progress } from "./logic";
export async function focusAction(
  form: FormData,
): Promise<(TimerReply & { studyMessage?: StudyMessage; focusXp?: number | null; challengeAwards?: ChallengeAward[]; cityGrowth?: CityGrowth | null; achievementAwards?: AchievementAward[]; construction?: ConstructionState | null; cityPart?: ConstructionAward | null; cityV2?: CityV2Read; recoveredRewards?: number }) | { error: true }> {
  try {
    const action = String(form.get("action") ?? ""),
      id = String(form.get("id") ?? ""),
      subject = String(form.get("subject") ?? ""),
      task = String(form.get("task") ?? ""),
      revision = String(form.get("revision") ?? "");
    if (
      !["start", "recover", "pause", "resume", "finish", "discard"].includes(
        action,
      ) ||
      [id, subject, task].some((v) => v && !UUID.test(v)) ||
      (revision && !Number.isFinite(Date.parse(revision)))
    )
      return { error: true };
    const client = await createClient();
    const { data: auth, error } = await client.auth.getUser();
    if (error || !auth.user) return { error: true };
    // Living City 3D: its code is not even loaded while the flag is off (flag.ts also requires rewards to be on).
    const city = process.env.FOCUSLY_CITY_V2 === "true" ? await import("@/features/city3d/server") : null;
    if (city && action === "start") await city.chooseBuilding(client, form.get("building"));
    const r = await client.rpc("focus_transition", {
      p_action: action,
      ...(id ? { p_id: id } : {}),
      p_minutes: Number(form.get("minutes") ?? 25),
      ...(subject ? { p_subject: subject } : {}),
      ...(task ? { p_task: task } : {}),
      ...(revision ? { p_revision: revision } : {}),
    });
    if (r.error) {
      console.error("focus_transition_failed", { code: r.error.code });
      return { error: true };
    }
    // Recovery/pause/resume return authoritative timer state directly. Only a
    // terminal session can change dashboard/statistics aggregates.
    const reply = r.data as unknown as TimerReply;
    let challengeAwards: ChallengeAward[] = [];
    let cityGrowth: CityGrowth | null = null;
    let achievementAwards: AchievementAward[] = [];
    let focusXp: number | null = null;
    let newReward = false;
    // The server-only flag gates the trusted reward RPC; the reply never spends locally.
    if (process.env.FOCUSLY2_REWARDS_ENABLED === "true" && reply.session?.completed) {
      try {
        const reward = await client.rpc("claim_focus_progression_reward", {
          p_session_id: reply.session.id,
        });
        if (reward.error) console.error("focus_reward_failed", { code: reward.error.code });
        else {
          focusXp = confirmedFocusXp(reward.data);
          challengeAwards = challengeAwardsFromClaim(reward.data);
          cityGrowth = cityGrowthFromClaim(reward.data);
          if (reward.data && typeof reward.data === "object" && !Array.isArray(reward.data) && reward.data.awarded === true) {
            newReward = true;
            achievementAwards = achievementAwardsFromEvaluation(reward.data, reward.data.achievements);
          }
        }
      } catch {
        console.error("focus_reward_request_failed");
      }
    }
    if (reply.session?.timer_state === "completed" || reply.session?.timer_state === "discarded") {
      revalidatePath("/app");
      revalidatePath("/app/statistics");
      revalidatePath("/app/profile");
      revalidatePath("/app/challenges");
      revalidatePath("/app/city");
      revalidatePath("/app/achievements");
    }
    let construction: ConstructionState | null | undefined;
    let cityPart: ConstructionAward | null = null;
    // Frozen release: with the flag off the construction RPC is not called and `construction` stays undefined.
    if ((action === "start" || reply.session?.completed) && cityConstructionEnabled()) {
      try {
        const read = await client.rpc("get_city_construction");
        construction = read.error ? null : constructionState(read.data);
        if (newReward && reply.session) cityPart = construction?.activity.find(a => a.sessionId === reply.session!.id) ?? null;
      } catch { construction = null; }
    }
    let cityV2: CityV2Read | undefined;
    let recoveredRewards = 0;
    if (city && (action === "start" || action === "recover" || reply.session?.completed)) {
      const claimed = await city.claimMissedRewards(client, await city.readCityV2(client));
      if (claimed.read.kind !== "legacy") {
        cityV2 = claimed.read;
        // The new city is what grew (or did not): never also announce levels of the old one.
        cityGrowth = null; challengeAwards = challengeAwards.map(award => ({ ...award, cityGrew: false }));
      }
      recoveredRewards = claimed.recovered.filter(session => session !== reply.session?.id).length;
      if (claimed.recovered.length) revalidatePath("/app", "layout");
    }
    let studyMessage: StudyMessage = "session_completed";
    if (action === "finish" && reply.session?.completed && reply.session.ended_at) {
      try {
        const [read, profile] = await Promise.all([client.rpc("focus_progress"), client.from("profiles").select("daily_goal_minutes").eq("id", auth.user.id).single()]);
        const progress = read.error ? null : read.data as unknown as Progress;
        if (progress && validZone(progress.zone) && dayInZone(reply.session.ended_at, progress.zone) === progress.today) {
          const today = progress.days.find(day => day.day === progress.today);
          if (today) studyMessage = confirmedSessionMessage({ sessionsToday: today.sessions, secondsToday: today.seconds,
            sessionSeconds: reply.session.duration_seconds, goalMinutes: profile.error ? 0 : profile.data.daily_goal_minutes ?? 0 });
        }
      } catch { /* No evidence means a neutral session message, never invented progress. */ }
    }
    return { ...reply, studyMessage, focusXp, challengeAwards, cityGrowth, achievementAwards, ...(construction !== undefined ? { construction } : {}), cityPart, ...(cityV2 ? { cityV2, recoveredRewards } : {}) };
  } catch {
    return { error: true };
  }
}
export async function saveStudySettings(
  form: FormData,
): Promise<{ ok: boolean }> {
  try {
    const client = await createClient(),
      { data } = await client.auth.getUser();
    if (!data.user) return { ok: false };
    const zone = String(form.get("time_zone") ?? "");
    if (!validZone(zone)) return { ok: false };
    if (form.get("initialize") === "true") {
      const r = await client
        .from("user_settings")
        .update({ time_zone: zone })
        .eq("user_id", data.user.id)
        .is("time_zone", null);
      if (r.error) return { ok: false };
    } else {
      const focus = Number(form.get("focus_minutes")),
        short = Number(form.get("short_break_minutes")),
        long = Number(form.get("long_break_minutes"));
      if (
        ![focus, short, long].every(Number.isInteger) ||
        focus < 5 ||
        focus > 180 ||
        short < 1 ||
        short > 60 ||
        long < 1 ||
        long > 60
      )
        return { ok: false };
      const r = await client
        .from("user_settings")
        .update({
          focus_minutes: focus,
          short_break_minutes: short,
          long_break_minutes: long,
          time_zone: zone,
        })
        .eq("user_id", data.user.id)
        .select("user_id")
        .single();
      if (r.error) return { ok: false };
    }
    revalidatePath("/app", "layout");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function saveProfileSettings(form: FormData) {
  const name = String(form.get("name") ?? "").trim();
  const education = educationFrom(Object.fromEntries(form));
  const dailyGoal = Number(form.get("daily_goal_minutes"));
  if (
    !validName(name) ||
    !validEducation(education) ||
    !Number.isInteger(dailyGoal) ||
    dailyGoal < 5 ||
    dailyGoal > 720
  )
    return { ok: false as const };
  try {
    const client = await createClient();
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return { ok: false as const };
    const subjects = form.getAll("suggested_subject").map(String);
    if (subjects.length > 20 || subjects.some(name => !validName(name))) return { ok: false as const };
    const { error } = await client.rpc("save_education", {
      p_value: { ...education, display_name: name, daily_goal_minutes: dailyGoal },
      p_subjects: subjects,
    });
    if (error) return { ok: false as const };
    revalidatePath("/app", "layout");
    return { ok: true as const };
  } catch {
    return { ok: false as const };
  }
}
