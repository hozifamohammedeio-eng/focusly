"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/features/i18n/locale-provider";
import { cityCopy } from "@/features/i18n/city";
import { CONSTRUCTION_KEYS, PART_STORAGE_KEY, constructionCopy, constructionState, type ConstructionAward, type ConstructionState } from "./construction";
import styles from "./construction-city.module.css";

export function ConstructionTarget({ state, retryReward }: { state: ConstructionState | null; retryReward: (sessionId: string) => Promise<{ ok: boolean; state?: ConstructionState; part?: ConstructionAward | null }> }) {
  const { locale } = useLocale(), t = constructionCopy[locale];
  const [live, setLive] = useState<ConstructionState | null | undefined>(undefined);
  const [pending, setPending] = useState(false), [failed, setFailed] = useState(false);
  const lock = useRef(false), router = useRouter();
  useEffect(() => {
    const receive = (event: Event) => setLive(constructionState((event as CustomEvent<unknown>).detail));
    window.addEventListener("focusly-construction-state", receive);
    return () => window.removeEventListener("focusly-construction-state", receive);
  }, []);
  const current = live === undefined ? state : live;
  const target = current?.active ? current.active.key : current?.target;
  const complete = current && CONSTRUCTION_KEYS.every(key => current.parts[key] === 12);
  async function retry() {
    if (!current?.pending || lock.current) return;
    lock.current = true; setPending(true); setFailed(false);
    try {
      const result = await retryReward(current.pending);
      if (!result.ok || !result.state) { setFailed(true); return; }
      setLive(result.state);
      if (result.part) { try { sessionStorage.setItem(PART_STORAGE_KEY, JSON.stringify(result.part)); } catch { /* Optional hint. */ } }
      router.refresh();
    } catch { setFailed(true); }
    finally { lock.current = false; setPending(false); }
  }
  return <aside className={styles.target} dir={locale === "ar" ? "rtl" : "ltr"}>
    <p>{!current ? cityCopy[locale].unavailable : complete ? t.allComplete : target
      ? `${current.active ? t.active : t.focus}: ${cityCopy[locale].names[target]} · ${t.next}: ${t.labels[current.parts[target]] ?? t.complete}` : t.choose}</p>
    {!complete && <Link href="/app/city">{t.visit}</Link>}
    {current?.pending && <div role="status"><p>{locale === "ar" ? "مكافأة جلسة مكتملة لسه ما اتحفظتش. تقدر تعيد المحاولة بأمان." : "A completed session reward has not been saved yet. You can retry safely."}</p><Button variant="secondary" disabled={pending} onClick={() => void retry()}>{pending ? t.saving : t.retry}</Button>{failed && <p role="alert">{t.failed}</p>}</div>}
  </aside>;
}
