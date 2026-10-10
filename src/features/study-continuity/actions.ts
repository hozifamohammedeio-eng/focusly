"use server";

import { revalidatePath } from "next/cache";
import { companionStudent } from "@/features/study-companion/data";
import { UUID } from "@/features/planning/logic";
import type { Assessment, Reflection } from "./model";
import type { Database } from "@/types/database";

export async function sessionReflection(sessionId: string): Promise<{ note: string; assessment: Assessment } | null> {
  if (!UUID.test(sessionId)) return null;
  try {
    const student = await companionStudent(); if (!student) return null;
    const canonical = await student.client.from("focus_sessions").select("id").eq("user_id", student.user.id).eq("id", sessionId).eq("completed", true).maybeSingle();
    if (canonical.error || !canonical.data) return null;
    const result = await student.client.from("study_reflections").select("note,assessment").eq("user_id", student.user.id).eq("session_id", sessionId).maybeSingle();
    return result.error ? null : result.data ?? { note: "", assessment: null };
  } catch { return null; }
}

export async function studyReflections(): Promise<Reflection[] | null> {
  try {
    const student = await companionStudent(); if (!student) return null;
    const rows: Database["public"]["Tables"]["study_reflections"]["Row"][] = [];
    for (let page = 0; ; page++) {
      const result = await student.client.from("study_reflections").select("*").eq("user_id", student.user.id).order("session_id").range(page * 500, page * 500 + 499);
      if (result.error) return null;
      rows.push(...result.data); if (result.data.length < 500) break;
    }
    if (!rows.length) return [];
    const sessions: Pick<Database["public"]["Tables"]["focus_sessions"]["Row"], "id" | "task_id" | "subject_id" | "ended_at">[] = [];
    for (let offset = 0; offset < rows.length; offset += 100) {
      const result = await student.client.from("focus_sessions").select("id,task_id,subject_id,ended_at").eq("user_id", student.user.id).in("id", rows.slice(offset, offset + 100).map(row => row.session_id));
      if (result.error) return null; sessions.push(...result.data);
    }
    const taskIds = [...new Set(sessions.flatMap(row => row.task_id ? [row.task_id] : []))];
    const tasks: { id: string; title: string; status: string }[] = [];
    for (let offset = 0; offset < taskIds.length; offset += 100) {
      const result = await student.client.from("tasks").select("id,title,status").eq("user_id", student.user.id).in("id", taskIds.slice(offset, offset + 100));
      if (result.error) return null; tasks.push(...result.data);
    }
    return rows.flatMap(row => {
      const session = sessions.find(item => item.id === row.session_id);
      return session ? [{ sessionId: row.session_id, note: row.note, assessment: row.assessment, taskId: session.task_id, subjectId: session.subject_id,
        endedAt: session.ended_at, title: tasks.find(task => task.id === session.task_id)?.title ?? null,
        taskCompleted: tasks.find(task => task.id === session.task_id)?.status === "completed" }] : [];
    });
  } catch { return null; }
}

export async function saveReflection(sessionId: string, note: string, assessment: Assessment, remove = false): Promise<boolean> {
  if (!UUID.test(sessionId) || typeof note !== "string" || note.length > 1200 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u.test(note) || ![null, "understood", "practice", "revisit"].includes(assessment)) return false;
  try {
    const student = await companionStudent(); if (!student) return false;
    const canonical = await student.client.from("focus_sessions").select("id").eq("user_id", student.user.id).eq("id", sessionId).eq("completed", true).eq("timer_state", "completed").maybeSingle();
    if (canonical.error || !canonical.data) return false;
    const result = remove ? await student.client.from("study_reflections").delete().eq("user_id", student.user.id).eq("session_id", sessionId)
      : await student.client.from("study_reflections").upsert({ user_id: student.user.id, session_id: sessionId, note: note.trim(), assessment, updated_at: new Date().toISOString() }, { onConflict: "user_id,session_id" });
    if (result.error) return false;
    revalidatePath("/app", "layout"); return true;
  } catch { return false; }
}
