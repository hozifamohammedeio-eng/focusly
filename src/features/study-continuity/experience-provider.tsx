"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { experienceDefaults, type ExperiencePreferences } from "./preferences";

const Context = createContext<{ value: ExperiencePreferences; preview: (value: ExperiencePreferences) => void; commit: (value: ExperiencePreferences) => void; available: boolean }>({ value: experienceDefaults, preview: () => {}, commit: () => {}, available: false });
export const useExperience = () => useContext(Context);
export function ExperienceProvider({ initial, children }: { initial: ExperiencePreferences | null; children: ReactNode }) {
  const [value, setValue] = useState(initial ?? experienceDefaults);
  const dirty = useRef(false);
  const snapshot = useRef(JSON.stringify(initial));
  const preview = useCallback((next: ExperiencePreferences) => { dirty.current = true; setValue(next); }, []);
  const commit = useCallback((next: ExperiencePreferences) => { dirty.current = false; setValue(next); }, []);
  useEffect(() => {
    const signature = JSON.stringify(initial);
    if (signature === snapshot.current) return;
    snapshot.current = signature;
    if (dirty.current || initial === null) return; // Never overwrite unsaved inputs with a background refresh.
    const timer = setTimeout(() => setValue(initial), 0);
    return () => clearTimeout(timer);
  }, [initial]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.studyBackground = value.background;
    root.dataset.studyDensity = value.density;
    root.style.setProperty("--study-glass-opacity", `${value.glass_opacity}%`);
    return () => { delete root.dataset.studyBackground; delete root.dataset.studyDensity; root.style.removeProperty("--study-glass-opacity"); };
  }, [value]);
  return <Context.Provider value={{ value, preview, commit, available: initial !== null }}>{children}</Context.Provider>;
}
