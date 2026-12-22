"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/features/i18n/locale-provider";
import { city3dCopy } from "@/features/i18n/city3d";
import { markCitySeen, recoverCityRewards, upgradeCityBuilding } from "./actions";
import { City3DExperience } from "./city3d-experience";
import { BUILDINGS } from "./model";
import type { CityV2State } from "./state";
import styles from "./city3d-live.module.css";

export function City3DUnavailable() {
  const t = city3dCopy[useLocale().locale], router = useRouter();
  return <main id="main" className="study-main"><h1>{t.title}</h1>
    <div className={styles.note} role="status"><p>{t.unavailable}</p><button type="button" onClick={() => router.refresh()}>{t.retry}</button></div></main>;
}

/** The city page on real data. Every change is a server action; the page only shows what the server answered. */
export function City3DLive({ initial }: { initial: CityV2State }) {
  const { locale } = useLocale(), t = city3dCopy[locale], router = useRouter();
  const [state, setState] = useState(initial), [from, setFrom] = useState(initial);
  if (from !== initial) { setFrom(initial); setState(initial); }
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [noticeClosed, setNoticeClosed] = useState(false);
  // The message for existing users waits for the intro to end, so the two never compete.
  const [introOver, setIntroOver] = useState(initial.introSeen);
  const lock = useRef(false), introDone = useRef(initial.introSeen);
  // One request id per building and tier, kept until the server answers: a lost reply and a retry can never charge twice.
  const requests = useRef(new Map<string, string>());

  const pending = state.pendingReward, claimed = useRef("");
  useEffect(() => {
    if (!pending || claimed.current === pending) return;
    claimed.current = pending;
    void recoverCityRewards().then(reply => {
      if (reply?.read.kind === "v2") setState(reply.read.state);
      if (reply?.recovered) { setMessage(t.recovered(reply.recovered)); router.refresh(); }
    }).catch(() => { /* Still pending on the server: the next visit tries again. */ });
  }, [pending, router, t]);

  const upgrade = useCallback(async (k: number) => {
    const b = BUILDINGS[k], tier = (state.progress.upgrades[k] ?? 0) + 1;
    if (!b || lock.current) return;
    lock.current = true; setBusy(true); setMessage("");
    const id = `${b.id}:${tier}`, request = requests.current.get(id) ?? crypto.randomUUID();
    requests.current.set(id, request);
    try {
      const reply = await upgradeCityBuilding(b.id, tier, request);
      if (reply.read?.kind === "v2") setState(reply.read.state);
      if (reply.result === "ok") { requests.current.delete(id); setMessage(t.upgraded(t.names[b.id], t.upgrades[tier - 1] ?? "")); router.refresh(); }
      else setMessage(reply.result === "not_enough_coins" ? t.notEnough : reply.result === "changed" ? t.changed : t.upgradeFailed);
    } catch { setMessage(t.upgradeFailed); }
    finally { lock.current = false; setBusy(false); }
  }, [state, router, t]);

  const onIntroSeen = useCallback(() => {
    setIntroOver(true);
    if (introDone.current) return;
    introDone.current = true;
    void markCitySeen("intro").catch(() => { introDone.current = false; });
  }, []);

  return (
    <main id="main" className={styles.page}>
      {introOver && state.showLegacyNotice && !noticeClosed && <div className={styles.note} role="note"><p>{t.legacyNotice}</p>
        <button type="button" onClick={() => { setNoticeClosed(true); void markCitySeen("legacy_notice").catch(() => {}); }}>{t.gotIt}</button></div>}
      <div role="status" className={styles.live}>{message && <p className={styles.note}>{message}</p>}</div>
      <City3DExperience
        className={styles.city ?? ""} locale={locale} progress={state.progress} introSeen={state.introSeen} onIntroSeen={onIntroSeen}
        focusHref={id => `/app/focus?building=${id}`} focusSeconds={state.focusSeconds}
        coins={state.coins} upgradeCosts={state.upgradeCosts} busy={busy} onUpgrade={k => void upgrade(k)}
      />
    </main>
  );
}
