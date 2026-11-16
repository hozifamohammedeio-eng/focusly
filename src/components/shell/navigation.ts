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
