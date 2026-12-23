"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import type { LandingCopy } from "@/features/i18n/landing";
import { LiquidBadge } from "@/features/liquid/badge";
import styles from "./landing.module.css";

/* Both demos live in this page only: they read nothing, save nothing and send nothing. */

const SLOTS = [["emerald", 62, "16:00"], ["violet", 45, "17:00"], ["amber", 30, "18:30"], ["rose", 50, "18:00"]] as const;

export function PlannerDemo({ t }: { t: LandingCopy["plan"] }) {
  // The server sends the finished week, so it can be read without JavaScript.
  const ref = useRef<HTMLDivElement>(null), [state, setState] = useState<"wait" | "done">("done");
  // It plays once by itself when the visitor reaches it.
  useEffect(() => {
    if (!ref.current || !window.IntersectionObserver || matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce") return;
    const watch = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { watch.disconnect(); setState("wait"); } }, { threshold: .12 });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (state !== "wait") return;
    const timer = setTimeout(() => setState("done"), 950);
    return () => clearTimeout(timer);
  }, [state]);
  return <div ref={ref} className={styles.plan}>
    <div className={styles.planHead}><h3>{t.head}</h3>
      <button type="button" className="lq-b" aria-disabled={state === "wait"} onClick={() => setState("wait")}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.9 7.1L21 12l-7.1 1.9L12 21l-1.9-7.1L3 12l7.1-1.9z" /></svg>{t.make}
      </button></div>
    <ul className={styles.slots} data-state={state}>{t.rows.map(([day, name], i) => <li key={name}>
      <span>{day}</span>
      <div className={styles.slot}><div><LiquidBadge percent={SLOTS[i]![1]} tint={SLOTS[i]![0]} size={46} /><b>{name}</b><time dir="ltr">{SLOTS[i]![2]}</time></div></div>
    </li>)}</ul>
    <p className={styles.note} role="status">{state === "wait" ? t.wait : t.done}</p>
  </div>;
}

export function CompanionDemo({ t }: { t: LandingCopy["chat"] }) {
  const [answer, setAnswer] = useState<"yes" | "no" | null>(null);
  return <div className={styles.talk}>
    <p className={styles.mine}>{t.request}</p>
    <p className={styles.reply} role="status">{answer === "yes" ? t.added : answer === "no" ? t.refused : t.offer}</p>
    <div className={styles.answers}>
      {answer === null ? <>
        <button type="button" className={`lq-b lq-p ${styles.yes}`} onClick={() => setAnswer("yes")}>{t.yes}</button>
        <button type="button" className="lq-b" onClick={() => setAnswer("no")}>{t.no}</button>
      </> : <button type="button" className="lq-b" onClick={() => setAnswer(null)}>{t.again}</button>}
    </div>
  </div>;
}

/** Content is visible in the server HTML; motion is an optional, one-time enhancement. */
export function Reveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !window.IntersectionObserver || matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce") return;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.animate([{ opacity: 0, transform: "translateY(38px)" }, { opacity: 1, transform: "none" }], { duration: 800, easing: "cubic-bezier(.2,.9,.25,1)" });
      observer.unobserve(entry.target);
    }), { threshold: .12 });
    // The companion's face is the live drop, so its own place is never animated.
    root.querySelectorAll("section > :not([data-liquid-face], :has([data-liquid-stage]))").forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, []);
  return <div ref={ref}>{children}</div>;
}
