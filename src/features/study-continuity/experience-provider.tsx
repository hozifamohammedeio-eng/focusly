"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { experienceDefaults, type ExperiencePreferences } from "./preferences";

type PreferenceKey = keyof ExperiencePreferences;
const keys = Object.keys(experienceDefaults) as PreferenceKey[];
const Context = createContext<{ value: ExperiencePreferences; preview: (value: ExperiencePreferences) => void; previewField: <K extends PreferenceKey>(key: K, value: ExperiencePreferences[K]) => number; acknowledgeField: (key: PreferenceKey, revision: number) => boolean; commit: (value: ExperiencePreferences) => void; available: boolean }>({ value: experienceDefaults, preview: () => {}, previewField: () => 0, acknowledgeField: () => false, commit: () => {}, available: false });
export const useExperience = () => useContext(Context);
export function ExperienceProvider({ initial, children }: { initial: ExperiencePreferences | null; children: ReactNode }) {
  const [value, setValue] = useState(initial ?? experienceDefaults);
  const current = useRef(value);
  const dirty = useRef(new Set<PreferenceKey>());
  const revisions = useRef<Partial<Record<PreferenceKey, number>>>({});
  const snapshot = useRef(JSON.stringify(initial));
  const preview = useCallback((next: ExperiencePreferences) => {
    for (const key of keys) if (next[key] !== current.current[key]) {
      dirty.current.add(key);
      revisions.current[key] = (revisions.current[key] ?? 0) + 1;
    }
    current.current = next;
    setValue(next);
  }, []);
  const previewField = useCallback(<K extends PreferenceKey,>(key: K, next: ExperiencePreferences[K]) => {
    // Read the latest draft, not the snapshot held by a consumer's last render.
    dirty.current.add(key);
    const revision = (revisions.current[key] ?? 0) + 1;
    revisions.current[key] = revision;
    current.current = { ...current.current, [key]: next };
    setValue(current.current);
    return revision;
  }, []);
  const acknowledgeField = useCallback((key: PreferenceKey, revision: number) => {
    if (revisions.current[key] !== revision) {
      // An older write may have reached the server last. Keep the newer draft
      // pending rather than allowing a refresh to silently replace it.
      dirty.current.add(key);
      return false;
    }
    dirty.current.delete(key);
    revisions.current[key] = revision + 1;
    return true;
  }, []);
  const commit = useCallback((next: ExperiencePreferences) => {
    dirty.current.clear();
    for (const key of keys) revisions.current[key] = (revisions.current[key] ?? 0) + 1;
    current.current = next;
    setValue(next);
  }, []);
  useEffect(() => {
    const signature = JSON.stringify(initial);
    if (signature === snapshot.current) return;
    snapshot.current = signature;
    if (initial === null) return;
    const receivedRevisions = { ...revisions.current };
    const timer = setTimeout(() => {
      const next = { ...current.current };
      for (const key of keys) {
        if (!dirty.current.has(key) && receivedRevisions[key] === revisions.current[key]) {
          Object.assign(next, { [key]: initial[key] });
        }
      }
      current.current = next;
      setValue(next);
    }, 0);
    return () => clearTimeout(timer);
  }, [initial]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.studyBackground = value.background;
    root.dataset.studyDensity = value.density;
    root.style.setProperty("--study-glass-opacity", `${value.glass_opacity}%`);
    return () => { delete root.dataset.studyBackground; delete root.dataset.studyDensity; root.style.removeProperty("--study-glass-opacity"); };
  }, [value]);
  return <Context.Provider value={{ value, preview, previewField, acknowledgeField, commit, available: initial !== null }}>{children}</Context.Provider>;
}
