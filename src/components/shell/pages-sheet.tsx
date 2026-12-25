"use client";

import { useEffect, useRef } from "react";
import { AppLink as Link, appPath, useArea } from "./area";
import { usePathname } from "next/navigation";

import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";
import { routeIsActive } from "@/features/planning/navigation-model";
import { Icon } from "./icons";
import { LightSwitch } from "./light-switch";
import { pageGroups, trialRoutes } from "./navigation";

import styles from "./app-shell.module.css";

/**
 * "All pages": every screen in three groups, the account and the light. A modal dialog, so the
 * browser keeps the keyboard inside it, closes it on Escape and gives the focus back.
 */
export function PagesSheet({ name, initial, level, assistant, onClose }: {
  name: string; initial: string; level: number | null; assistant: boolean; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { base, trial } = useArea(), path = appPath(base, usePathname());
  const { locale } = useLocale();
  const t = shellCopy[locale];
  const labels = { ...t.tabs, ...t.tiles, home: t.home, city: t.city };

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, []);

  return (
    <dialog ref={dialog} id="shell-pages" className={`lq-sheet ${styles.sheet}`} aria-labelledby="shell-pages-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={styles.sheetBody}>
        <div className={styles.sheetHead}>
          <h2 id="shell-pages-title">{t.allPages}</h2>
          <button type="button" className="lq-b lq-i" aria-label={t.close} onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        {pageGroups.map((group) => (
          <section key={group.key} aria-labelledby={`shell-pages-${group.key}`}>
            <h3 id={`shell-pages-${group.key}`}>{t.groups[group.key]}</h3>
            <ul className={styles.tiles}>
              {group.pages.filter((page) => !trial || trialRoutes.includes(page.href)).map((page) => (
                <li key={page.key}>
                  <Link href={page.href} className="lq-b lq-tile" aria-current={routeIsActive(path, page.href) ? "page" : undefined} onClick={onClose}>
                    <Icon name={page.icon} /><span>{labels[page.key]}</span>
                  </Link>
                </li>
              ))}
              {group.key === "plan" && assistant && (
                <li>
                  <button type="button" className="lq-b lq-tile" aria-label={t.assistant}
                    onClick={() => { onClose(); window.dispatchEvent(new Event("focusly-companion-open")); }}>
                    <Icon name="assistant" /><span>{t.tiles.assistant}</span>
                  </button>
                </li>
              )}
            </ul>
          </section>
        ))}
        {!trial && <section aria-labelledby="shell-pages-account">
          <h3 id="shell-pages-account">{t.groups.account}</h3>
          <div className={styles.account}>
            <Link href="/app/profile" className="lq-b" aria-current={routeIsActive(path, "/app/profile") ? "page" : undefined} onClick={onClose}>
              <span className={styles.avatar} aria-hidden="true">{initial}</span>
              <span className={styles.accountName}>{name ? <bdi className={styles.accountText}>{name}</bdi> : t.tabs.profile}</span>
              <small>{level !== null ? `${t.level} ${level}` : t.tabs.profile}</small>
            </Link>
            <Link href="/app/settings" className="lq-b lq-i" aria-label={t.settings} aria-current={routeIsActive(path, "/app/settings") ? "page" : undefined} onClick={onClose}>
              <Icon name="settings" />
            </Link>
          </div>
        </section>}
        <section aria-labelledby="shell-pages-light">
          <h3 id="shell-pages-light">{t.groups.light}</h3>
          <LightSwitch />
        </section>
      </div>
    </dialog>
  );
}
