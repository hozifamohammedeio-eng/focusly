"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, type ComponentProps } from "react";

/**
 * Where the shared screens live: the app itself, or the public trial under /demo. Screens keep writing
 * "/app/…" links; only inside the trial do they lead somewhere else. Without a provider this is the app.
 */
export type Area = { base: string; trial: boolean };
const AreaContext = createContext<Area>({ base: "/app", trial: false });
export const AreaProvider = AreaContext.Provider;
export const useArea = () => useContext(AreaContext);

const swap = (path: string, from: string, to: string) => from !== to && new RegExp(`^${from}(?=[/?#]|$)`).test(path) ? to + path.slice(from.length) : path;
/** "/app/tasks" as a link of this area. Anything outside the app stays as it is. */
export const areaHref = (base: string, href: string) => swap(href, "/app", base);
/** The page of the app a path of this area stands for, for the menus. */
export const appPath = (base: string, path: string) => swap(path, base, "/app");

export function useAppHref() {
  const { base } = useArea();
  return useCallback((href: string) => areaHref(base, href), [base]);
}

export function AppLink({ href, ...props }: ComponentProps<typeof Link>) {
  const to = useAppHref();
  return <Link href={typeof href === "string" ? to(href) : href} {...props} />;
}

/** The trial has no server data: nothing to refresh there. */
export function useAppRouter() {
  const router = useRouter(), { base, trial } = useArea();
  return useMemo(() => trial ? { ...router, push: (href: string) => router.push(areaHref(base, href)), refresh: () => {} } : router, [router, base, trial]);
}
