"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";
import { mutate } from "@/features/planning/actions";
import { useArea } from "./area";
import { useTheme } from "@/features/theme/theme-provider";
import type { Theme } from "@/features/theme/theme-types";

const choices: readonly Theme[] = ["system", "light", "dark"];

/**
 * Auto, day or night. Optimistic local change, saved through the existing settings mutation and
 * rolled back, with a message, if the save fails.
 */
export function LightSwitch() {
  const { theme, setTheme } = useTheme();
  const { locale } = useLocale();
  const router = useRouter();
  const { trial } = useArea();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const t = shellCopy[locale];

  function choose(next: Theme) {
    if (pending || next === theme) return;
    const previous = theme;
    setTheme(next);
    setFailed(false);
    if (trial) return; // no account to save it to
    const form = new FormData();
    form.set("entity", "settings");
    form.set("action", "save");
    form.set("theme", next);
    startTransition(async () => {
      try {
        const response = await mutate(form);
        if (response.error) {
          setTheme(previous);
          setFailed(true);
          return;
        }
        router.refresh();
      } catch {
        setTheme(previous);
        setFailed(true);
      }
    });
  }

  return (
    <>
      <div className="lq-seg" data-seg="" role="group" aria-label={t.groups.light} aria-busy={pending}>
        <span className="lq-lens" data-lens="" aria-hidden="true" />
        {choices.map((value) => (
          <button key={value} type="button" data-on={theme === value ? "1" : "0"} aria-pressed={theme === value} onClick={() => choose(value)}>
            {t.lights[value]}
          </button>
        ))}
      </div>
      {failed && <p role="alert">{t.lightFailed}</p>}
    </>
  );
}
