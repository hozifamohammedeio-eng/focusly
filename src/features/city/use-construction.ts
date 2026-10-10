"use client";
import { useEffect, useState } from "react";
import { constructionState, type ConstructionState } from "./construction";
export function useConstruction(initial: ConstructionState | null) {
  const [live, setLive] = useState<ConstructionState | null | undefined>(undefined);
  useEffect(() => {
    const timer = setTimeout(() => setLive(undefined), 0);
    const receive = (event: Event) => setLive(constructionState((event as CustomEvent<unknown>).detail));
    window.addEventListener("focusly-construction-state", receive);
    return () => { clearTimeout(timer); window.removeEventListener("focusly-construction-state", receive); };
  }, [initial]);
  return live === undefined ? initial : live;
}
