import { isBuildingKey, PART_COUNT } from "./construction";
import type { BuildingKey } from "./domain";
export type Contribution = { session_id: string; part: number; duration_seconds: number; session_started_at: string; session_ended_at: string; task_id: string | null; task_title: string | null; subject_id: string | null; subject_name: string | null; awarded_at: string };
export type BuildingStory = { key: BuildingKey; recordedSessions: number; recordedSeconds: number; historyComplete: boolean; firstRecordedAt: string | null; completedAt: string | null; contributions: Contribution[] };
const date = (v: unknown) => typeof v === "string" && Number.isFinite(Date.parse(v));
const nullable = (v: unknown) => v === null || typeof v === "string";
export function buildingStory(value: unknown): BuildingStory | null {
 if (!value || typeof value !== "object") return null;
 const v=value as Partial<BuildingStory>;
 if (!isBuildingKey(v.key) || !Number.isInteger(v.recordedSessions) || v.recordedSessions!<0 || !Number.isFinite(v.recordedSeconds) || v.recordedSeconds!<0 || typeof v.historyComplete!=="boolean" || (v.firstRecordedAt!==null&&!date(v.firstRecordedAt)) || (v.completedAt!==null&&!date(v.completedAt)) || !Array.isArray(v.contributions) || v.contributions.length>20) return null;
 if (v.contributions.some(a=>!a || typeof a.session_id!=="string" || !Number.isInteger(a.part) || a.part<1 || a.part>PART_COUNT || !Number.isInteger(a.duration_seconds) || a.duration_seconds<60 || !date(a.session_started_at) || !date(a.session_ended_at) || !date(a.awarded_at) || ![a.task_id,a.task_title,a.subject_id,a.subject_name].every(nullable))) return null;
 if(new Set(v.contributions.map(a=>a.session_id)).size!==v.contributions.length) return null;
 return v as BuildingStory;
}