"use client";
import { newId } from "@/lib/new-id";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/features/i18n/locale-provider";
import { city3dCopy } from "@/features/i18n/city3d";
import { markCitySeen, recoverCityRewards, upgradeCityBuilding } from "./actions";
import { CityView } from "./city-view";
import { BUILDINGS } from "./model";
import type { CityV2State } from "./state";
import frame from "@/styles/pages.module.css";
import styles from "./city3d-live.module.css";

export function City3DUnavailable() {
  const t = city3dCopy[useLocale().locale], router = useRouter();
  return <main id="main" className={`study-main ${frame.page}`}><h1 className={frame.title}>{t.title}</h1>
    <div className={`${frame.card} ${styles.missing}`} role="status"><p>{t.unavailable}</p><button type="button" className="lq-b" onClick={() => router.refresh()}>{t.retry}</button></div></main>;
}

/** The city page on real data. Every change is a server action; the page only shows what the server answered. */
export function City3DLive({ initial }: { initial: CityV2State }) {
  const { locale } = useLocale(), t = city3dCopy[locale], router = useRouter();
  const [state, setState] = useState(initial), [from, setFrom] = useState(initial);
  if (from !== initial) { setFrom(initial); setState(initial); }
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [noticeClosed, setNoticeClosed] = useState(false);
  // Shown once: saved as seen when it appears, and kept on screen for this visit until it is closed.
  const [notice] = useState(initial.showLegacyNotice);
  // The message for existing users waits for the intro to end, so the two never compete.
  const [introOver, setIntroOver] = useState(initial.introSeen);
  const lock = useRef(false), introSaved = useRef(initial.introSeen), noticeSaved = useRef(false);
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
    const id = `${b.id}:${tier}`, request = requests.current.get(id) ?? newId();
    requests.current.set(id, request);
    try {
      const reply = await upgradeCityBuilding(b.id, tier, request);
      if (reply.read?.kind === "v2") setState(reply.read.state);
      if (reply.result === "ok") { requests.current.delete(id); setMessage(t.upgraded(t.names[b.id], t.upgrades[tier - 1] ?? "")); router.refresh(); }
      else setMessage(reply.result === "not_enough_coins" ? t.notEnough : reply.result === "changed" ? t.changed : t.upgradeFailed);
    } catch { setMessage(t.upgradeFailed); }
    finally { lock.current = false; setBusy(false); }
  }, [state, router, t]);

  // The only thing the intro ever saves. It is saved when it appears, so leaving halfway does not bring it back.
  const introShown = useRef(false);
  const saveIntro = useCallback(() => {
    introShown.current = true;
    if (introSaved.current) return;
    introSaved.current = true;
    void markCitySeen("intro").then(r => { introSaved.current = r.ok; }, () => { introSaved.current = false; });
  }, []);
  const onIntroOver = useCallback(() => { setIntroOver(true); if (introShown.current) saveIntro(); }, [saveIntro]);
  const noticeOpen = introOver && notice && !noticeClosed;
  useEffect(() => {
    if (!noticeOpen || noticeSaved.current) return;
    noticeSaved.current = true;
    void markCitySeen("legacy_notice").then(r => { noticeSaved.current = r.ok; }, () => { noticeSaved.current = false; });
  }, [noticeOpen]);
  const closeNotice = () => { setNoticeClosed(true); if (!noticeSaved.current) { noticeSaved.current = true; void markCitySeen("legacy_notice").catch(() => {}); } };

  return (
    <main id="main" className={styles.page}>
      <div className={styles.notes}>
        {noticeOpen && <div className={`lq-glass ${styles.note}`} role="note"><p>{t.legacyNotice}</p>
          <button type="button" className="lq-b lq-s" onClick={closeNotice}>{t.gotIt}</button></div>}
        <div role="status">{message && <p className={`lq-glass ${styles.note}`}>{message}</p>}</div>
      </div>
      <CityView
        className={styles.city ?? ""} locale={locale} progress={state.progress} introSeen={state.introSeen} onIntroShown={saveIntro} onIntroOver={onIntroOver}
        focusHref={id => `/app/focus?building=${id}`} focusSeconds={state.focusSeconds}
        coins={state.coins} upgradeCosts={state.upgradeCosts} busy={busy} onUpgrade={k => void upgrade(k)}
      />
    </main>
  );
}
