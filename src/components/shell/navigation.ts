import { routeIsActive } from "@/features/planning/navigation-model";

export type DockKey = "home" | "tasks" | "focus" | "planner" | "city";

/**
 * The five dock destinations. `owns` lists the routes that highlight the item,
 * so secondary screens (subjects under Tasks, calendar and schedule under
 * Planner) keep their parent lit. Every pre-redesign route stays reachable:
 * see `interimRoutes` in tests/shell-navigation.test.ts.
 */
export const dockItems: ReadonlyArray<{ key: DockKey; href: string; owns: readonly string[] }> = [
  { key: "home", href: "/app", owns: ["/app"] },
  { key: "tasks", href: "/app/tasks", owns: ["/app/tasks", "/app/subjects"] },
  { key: "focus", href: "/app/focus", owns: ["/app/focus"] },
  { key: "planner", href: "/app/planner", owns: ["/app/planner", "/app/calendar", "/app/schedule"] },
  { key: "city", href: "/app/city", owns: ["/app/city"] },
];

/** Routes reached from the avatar ("Me"). */
export const meRoutes = ["/app/profile", "/app/statistics", "/app/challenges", "/app/achievements"] as const;

export function activeDock(path: string): DockKey | null {
  return dockItems.find((item) => item.owns.some((route) => routeIsActive(path, route)))?.key ?? null;
}

export function meActive(path: string): boolean {
  return meRoutes.some((route) => routeIsActive(path, route));
}

/** The pages the public trial has. */
export const trialRoutes: readonly string[] = ["/app", "/app/tasks", "/app/focus", "/app/planner", "/app/statistics", "/app/city"];

export type TabGroup = "tasks" | "planner" | "me";
export type TabKey = "tasks" | "subjects" | "planner" | "calendar" | "schedule" | "progress" | "challenges" | "achievements" | "profile";

/** Segmented tabs shown at the top of related screens (one dock destination, several screens). */
export const tabGroups: Record<TabGroup, ReadonlyArray<{ key: TabKey; href: string }>> = {
  tasks: [
    { key: "tasks", href: "/app/tasks" },
    { key: "subjects", href: "/app/subjects" },
  ],
  me: [
    { key: "progress", href: "/app/statistics" },
    { key: "challenges", href: "/app/challenges" },
    { key: "achievements", href: "/app/achievements" },
    { key: "profile", href: "/app/profile" },
  ],
  planner: [
    { key: "planner", href: "/app/planner" },
    { key: "calendar", href: "/app/calendar" },
    { key: "schedule", href: "/app/schedule" },
  ],
};

export type PageKey = Exclude<TabKey, "profile"> | "home" | "focus" | "city";
type PageIcon = "home" | "focus" | "tasks" | "subjects" | "week" | "planner" | "schedule" | "city" | "progress" | "challenges" | "achievements";

/** "All pages": every screen in three groups. The assistant is the plan group's fourth tile when it is enabled. */
export const pageGroups: ReadonlyArray<{ key: "day" | "plan" | "wins"; pages: ReadonlyArray<{ key: PageKey; href: string; icon: PageIcon }> }> = [
  { key: "day", pages: [
    { key: "home", href: "/app", icon: "home" },
    { key: "focus", href: "/app/focus", icon: "focus" },
    { key: "tasks", href: "/app/tasks", icon: "tasks" },
    { key: "subjects", href: "/app/subjects", icon: "subjects" },
  ] },
  { key: "plan", pages: [
    { key: "planner", href: "/app/planner", icon: "week" },
    { key: "calendar", href: "/app/calendar", icon: "planner" },
    { key: "schedule", href: "/app/schedule", icon: "schedule" },
  ] },
  { key: "wins", pages: [
    { key: "city", href: "/app/city", icon: "city" },
    { key: "progress", href: "/app/statistics", icon: "progress" },
    { key: "challenges", href: "/app/challenges", icon: "challenges" },
    { key: "achievements", href: "/app/achievements", icon: "achievements" },
  ] },
];
