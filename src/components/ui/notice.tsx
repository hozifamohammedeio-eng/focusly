"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const NOTICES_ID = "focusly-notices";
const never = () => () => {};

/** One per app shell. Notices stack here, so they are on the screen and never cover each other. */
export function NoticeHost() { return <div id={NOTICES_ID} className="study-toasts" />; }

/** A small temporary message. It leaves the page it is written in: the page's entrance animation
 * would pin a fixed element to the end of the page instead of the screen. */
export function Notice({ children }: { children: ReactNode }) {
  const host = useSyncExternalStore(never, () => document.getElementById(NOTICES_ID), () => null);
  const notice = <div className="study-toast flex items-center justify-between gap-3" role="status" aria-live="polite">{children}</div>;
  return host ? createPortal(notice, host) : notice;
}
