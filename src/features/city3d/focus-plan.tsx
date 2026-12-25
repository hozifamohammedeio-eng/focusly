"use client";
import { AppLink as Link } from "@/components/shell/area";
import { city3dCopy } from "@/features/i18n/city3d";
import { BUILDINGS, type BuildingId } from "./model";
import { buildingIndex, floorForecast, openBuildings, suggestedBuilding, type CityV2Read, type CityV2State } from "./state";
import styles from "./focus-plan.module.css";

/** "none" = the student chose to start without building. null = no choice made on this page yet. */
export type BuildingChoice = BuildingId | "none" | null;

export function chosenBuilding(s: CityV2State, choice: BuildingChoice): BuildingId | null {
  const open = (id: BuildingId | null) => id !== null && s.states[buildingIndex(id)] === "open";
  if (choice === "none") return null;
  return open(choice) ? choice : open(s.selected) ? s.selected : suggestedBuilding(s);
}

/** One line under the start button: what this session will build, or why it won't. Nothing when the city is off or can't be read. */
export function FocusNote({ locale, read, choice, minutes }: { locale: "ar" | "en"; read: CityV2Read; choice: BuildingChoice; minutes: number | null }) {
  if (read.kind !== "v2") return null;
  const t = city3dCopy[locale], n = t.plan.note, building = chosenBuilding(read.state, choice), f = floorForecast(read.state, building, minutes);
  return <p className={styles.note} role="status" data-builds={f.kind === "floor"}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 21V11h5v10M9 21V3h6v18M15 21v-7h5v7M3 21h18" /></svg>
    <span>{f.kind === "floor" ? minutes === null ? n.open(f.minMinutes) : n.floor(f.floor, building ? t.names[building] : "") : f.kind === "too_short" ? n.short(f.minMinutes)
      : f.kind === "daily_cap" ? n.cap(f.cap) : f.kind === "all_complete" ? n.complete : n.none}</span>
  </p>;
}

/**
 * The building field of the session settings: the menu, will this session build a floor, where, and how many floors are left today.
 * When the city is off or can't be read the field is hidden: the session itself works as usual.
 */
export function FocusPlan({ locale, read, choice, onChoice, minutes, disabled }: {
  locale: "ar" | "en"; read: CityV2Read; choice: BuildingChoice; onChoice: (c: BuildingChoice) => void; minutes: number | null; disabled: boolean;
}) {
  const t = city3dCopy[locale], p = t.plan;
  if (read.kind !== "v2") return null;
  const s = read.state, building = chosenBuilding(s, choice), f = floorForecast(s, building, minutes);
  const asked = choice !== null && choice !== "none" ? s.states[buildingIndex(choice)] : "open";
  const name = building ? t.names[building] : "";
  return <div className={styles.field}>
    {f.kind !== "all_complete" && <label className={styles.pick}><span>{p.pick}</span>
      <select className="field" value={building ?? "none"} disabled={disabled} onChange={e => onChoice(e.target.value as BuildingChoice)}>
        {openBuildings(s).map(id => <option key={id} value={id}>{`${t.names[id]} · ${t.of(s.progress.floors[buildingIndex(id)] ?? 0, BUILDINGS[buildingIndex(id)]!.need)}`}</option>)}
        <option value="none">{p.without}</option>
      </select>
    </label>}
    <div className={styles.plan} role="status" data-builds={f.kind === "floor"}>
      {choice !== null && choice !== "none" && asked !== "open" && <p className={styles.asked}>{asked === "building_complete" ? p.wasComplete(t.names[choice]) : p.wasLocked(t.names[choice])}</p>}
      <strong>{f.kind === "floor" ? minutes === null ? p.willOpen(f.minMinutes) : p.will : p.wont}</strong>
      <p>{f.kind === "floor" ? p.floor(name, f.floor, f.need, f.minMinutes) : f.kind === "too_short" ? p.tooShort(f.minMinutes)
        : f.kind === "daily_cap" ? p.cap(f.cap) : f.kind === "all_complete" ? p.allComplete : p.none}</p>
      <p className={styles.left}>{p.left(f.leftToday, f.cap)}</p>
    </div>
  </div>;
}

/** While the session runs: the building the server fixed when it started. */
export function FocusBuilding({ locale, read, sessionId }: { locale: "ar" | "en"; read: CityV2Read; sessionId: string }) {
  const t = city3dCopy[locale];
  if (read.kind !== "v2" || read.state.active?.sessionId !== sessionId) return null;
  const a = read.state.active;
  return <p className={styles.line}>{a.key ? t.plan.activeIn(t.names[a.key], Math.ceil(read.state.minFloorSeconds / 60)) : a.tracked ? t.plan.activeNone : t.plan.outcome.started_before_v2}</p>;
}

/** After the session: what the server saved, never a guess. */
export function FocusOutcome({ locale, read, sessionId, pending, onRetry }: { locale: "ar" | "en"; read: CityV2Read; sessionId: string; pending: boolean; onRetry: () => void }) {
  const t = city3dCopy[locale], p = t.plan;
  if (read.kind === "legacy") return null;
  if (read.kind === "error") return <p className={styles.line} role="status">{p.unavailableAfter}</p>;
  const s = read.state;
  if (s.pendingReward === sessionId) return <div className={styles.line} role="status"><p>{p.waiting}</p><button type="button" className="lq-b lq-s" disabled={pending} onClick={onRetry}>{t.retry}</button></div>;
  const last = s.lastSession;
  if (last?.sessionId !== sessionId) return null;
  const built = s.recent.find(r => r.sessionId === sessionId);
  if (last.outcome !== "floor" || !built) return <p className={styles.line} role="status">{p.outcome[last.outcome]}</p>;
  return <div className={styles.grew} role="status"><div><strong>{p.grew}</strong>
    <p>{p.built(t.names[built.key], built.floor, BUILDINGS[buildingIndex(built.key)]!.need)}</p></div><Link className="lq-b" href="/app/city">{p.see}</Link></div>;
}
