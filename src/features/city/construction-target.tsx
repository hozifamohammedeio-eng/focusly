"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/features/i18n/locale-provider";
import { cityCopy } from "@/features/i18n/city";
import type { BuildingKey } from "./domain";
import { CONSTRUCTION_KEYS, PART_STORAGE_KEY, constructionCopy, type ConstructionAward, type ConstructionState } from "./construction";
import { announceStudyChange } from "../planning/live-context";
import { useConstruction } from "./use-construction";
import styles from "./construction-city.module.css";

export function ConstructionTarget({ state, retryReward, chooseTarget }: { chooseTarget?: (key: string) => Promise<{ok: boolean}>; state: ConstructionState | null; retryReward: (sessionId: string) => Promise<{ ok: boolean; state?: ConstructionState; part?: ConstructionAward | null }> }) {
  const { locale } = useLocale(), t = constructionCopy[locale];
  const current = useConstruction(state);
  const [pending, setPending] = useState(false), [failed, setFailed] = useState(false);
  const lock = useRef(false), router = useRouter();
  const [choice, setChoice] = useState<BuildingKey | "">("");
  async function choose() {
    if (!choice || !chooseTarget || lock.current || current?.active) return;
    lock.current=true;setPending(true);setFailed(false);
    try { const result=await chooseTarget(choice);if(result.ok){router.refresh();announceStudyChange(true);}else setFailed(true); } catch { setFailed(true); } finally {lock.current=false;setPending(false);}
  }
  const target = current?.active ? current.active.key : current?.target;
  const complete = current && CONSTRUCTION_KEYS.every(key => current.parts[key] === 12);
  async function retry() {
    if (!current?.pending || lock.current) return;
    lock.current = true; setPending(true); setFailed(false);
    try {
      const result = await retryReward(current.pending);
      if (!result.ok || !result.state) { setFailed(true); return; }
      window.dispatchEvent(new CustomEvent("focusly-construction-state", { detail: result.state }));
      if (result.part) { try { sessionStorage.setItem(PART_STORAGE_KEY, JSON.stringify(result.part)); } catch { /* Optional hint. */ } }
      router.refresh(); announceStudyChange(true);
    } catch { setFailed(true); }
    finally { lock.current = false; setPending(false); }
  }
  return <aside className={styles.target} dir={locale === "ar" ? "rtl" : "ltr"}>
    <p>{!current ? cityCopy[locale].unavailable : complete ? t.allComplete : target
      ? `${current.active ? t.active : t.focus}: ${cityCopy[locale].names[target]} · ${t.next}: ${t.labels[current.parts[target]] ?? t.complete}` : t.choose}</p>
    {current && !complete && !current.active && chooseTarget && <div className="flex flex-wrap gap-2"><label>{t.focus}<select className="field" value={choice || current.target || ""} onChange={event => setChoice(event.target.value as BuildingKey)} disabled={pending}><option value="">{t.choose}</option>{CONSTRUCTION_KEYS.filter(key => current.parts[key] < 12).map(key => <option key={key} value={key}>{cityCopy[locale].names[key]}</option>)}</select></label><Button variant="secondary" disabled={pending || !choice || choice === current.target} onClick={() => void choose()}>{pending ? t.saving : t.target}</Button></div>}
    {failed && !current?.pending && <p role="alert">{t.failed}</p>}
    {!complete && <Link href="/app/city">{t.visit}</Link>}
    {current?.pending && <div role="status"><p>{locale === "ar" ? "لم تُحفظ مكافأة إحدى الجلسات المكتملة بعد. يمكنك إعادة المحاولة بأمان." : "A completed session reward has not been saved yet. You can retry safely."}</p><Button variant="secondary" disabled={pending} onClick={() => void retry()}>{pending ? t.saving : t.retry}</Button>{failed && <p role="alert">{t.failed}</p>}</div>}
  </aside>;
}
