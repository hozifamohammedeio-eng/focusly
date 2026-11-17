"use client";

import { useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/features/i18n/locale-provider";
import { announceStudyChange } from "@/features/planning/live-context";
import { useExperience } from "./experience-provider";
import { experienceDefaults } from "./preferences";
import { saveExperience } from "./preference-actions";
import { reflectionCopy } from "./model";

/** `cityControls` comes from the server flag FOCUSLY_CITY_CONSTRUCTION; the three City options are hidden while the City is frozen. */
export function ExperienceSettings({ cityControls = false }: { cityControls?: boolean } = {}) {
  const { locale } = useLocale(); const ar = locale === "ar", t = reflectionCopy[locale];
  const { value, preview, commit, available } = useExperience();
  const [state, setState] = useState<"ready" | "saving" | "saved" | "failed" | "offline">("ready");
  const busy = useRef(false);
  async function save(reset = false) {
    if (busy.current) return;
    if (!navigator.onLine) { setState("offline"); return; }
    busy.current = true; setState("saving");
    try {
      const ok = await saveExperience(reset ? experienceDefaults : value, reset);
      setState(ok ? "saved" : "failed");
      if (ok) { commit(reset ? experienceDefaults : value); announceStudyChange(); window.dispatchEvent(new Event("focusly-companion-settings")); }
    } catch { setState("failed"); } finally { busy.current = false; }
  }
  const select = (key: "background" | "density" | "response_length" | "motivation", label: string, options: [string, string][]) =>
    <label className="grid gap-2">{label}<select className="field" value={value[key]} onChange={event => { preview({ ...value, [key]: event.target.value }); setState("ready"); }}>
      {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select></label>;
  return <Card><h2 className="mb-4 text-lg font-semibold">{ar ? "المظهر وأسلوب المساعد" : "Appearance and companion style"}</h2>
    <p className="muted mb-4 text-sm">{ar ? "معاينة مباشرة. تفضيلاتك فقط، بدون حفظ محتوى المحادثة أو استنتاج حالتك." : "Live preview. Only your preferences are saved, not conversation content or inferred feelings."}</p>
    {!available && <p role="status">{ar ? "حفظ التفضيلات مش متاح دلوقتي. تقدر تجرب المعاينة." : "Saving preferences is unavailable right now. You can try the preview."}</p>}
    <fieldset className="grid gap-4" disabled={state === "saving"}>
      <label className="grid gap-2">{ar ? "عتامة الزجاج (وضوح محفوظ)" : "Glass opacity (readability bounded)"}<input type="range" min={88} max={100} value={value.glass_opacity}
        onChange={event => { preview({ ...value, glass_opacity: Number(event.target.value) }); setState("ready"); }} /><output><bdi>{value.glass_opacity}%</bdi></output></label>
      {select("background", ar ? "الخلفية" : "Background", [["plain", ar ? "سادة" : "Plain"], ["gradient", ar ? "تدرّج هادي" : "Soft gradient"]])}
      {select("density", ar ? "العرض" : "Display", [["compact", ar ? "مختصر" : "Compact"], ["detailed", ar ? "تفاصيل أكثر" : "Detailed"]])}
      {select("response_length", ar ? "طول رد المساعد" : "Companion response length", [["short", ar ? "مختصر" : "Short"], ["detailed", ar ? "تفاصيل مفيدة" : "More detail"]])}
      {select("motivation", ar ? "الرسائل التحفيزية" : "Motivational messages", [["gentle", ar ? "خفيفة" : "Gentle"], ["off", ar ? "إيقاف" : "Off"]])}
      <label className="choice"><input type="checkbox" checked={value.proactive} onChange={event => { preview({ ...value, proactive: event.target.checked }); setState("ready"); }} />{ar ? "السماح بمبادرات المساعد خارج جلسات التركيز" : "Allow proactive companion messages outside focus sessions"}</label>
      {cityControls && (["city_preview", "city_preview_motion", "city_life"] as const).map(key => <label key={key} className="choice"><input type="checkbox" checked={value[key]} onChange={event => { preview({ ...value, [key]: event.target.checked }); setState("ready"); }} />{key === "city_preview" ? ar ? "إظهار معاينة البناء مع المؤقت" : "Show construction preview with Focus" : key === "city_preview_motion" ? ar ? "نمو المعاينة المؤقتة" : "Temporary preview growth" : ar ? "سكان وحركة خفيفة في المدينة الكاملة فقط" : "Light city life in full City only"}</label>)}
      <div className="flex flex-wrap gap-3"><Button type="button" disabled={!available} onClick={() => void save()}>{t.save}</Button>
        <Button type="button" variant="ghost" disabled={!available} onClick={() => void save(true)}>{ar ? "مسح التفضيلات والرجوع للافتراضي" : "Delete preferences and restore defaults"}</Button></div>
    </fieldset>{state !== "ready" && <p role="status" className="mt-3">{t[state]}</p>}
  </Card>;
}
