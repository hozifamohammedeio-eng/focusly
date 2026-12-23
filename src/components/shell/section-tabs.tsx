"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";
import { routeIsActive } from "@/features/planning/navigation-model";
import { tabGroups, type TabGroup } from "./navigation";

import styles from "./section-tabs.module.css";

/** Segmented tabs linking the related screens behind one destination of the bar; the glass lens slides between them. */
export function SectionTabs({ group }: { group: TabGroup }) {
  const path = usePathname();
  const { locale } = useLocale();
  const t = shellCopy[locale];
  return (
    <nav className={styles.tabs} aria-label={t.tabs[tabGroups[group][0]!.key]}>
      <div className="lq-seg" data-seg="">
        <span className="lq-lens" data-lens="" aria-hidden="true" />
        <ul>
          {tabGroups[group].map((tab) => {
            const active = routeIsActive(path, tab.href);
            return (
              <li key={tab.key}>
                <Link href={tab.href} data-on={active ? "1" : "0"} aria-current={active ? "page" : undefined} draggable={false}>
                  {t.tabs[tab.key]}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
