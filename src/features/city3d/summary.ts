import { BUILDINGS, TOTAL_FLOORS, UPGRADE_COUNT, buildingStatus, completedBuildings, type BuildingId } from "./model.ts";
import { buildingIndex, openBuildings, suggestedBuilding, type CityV2State } from "./state.ts";

/** The few city numbers other pages need. All of them come from the server's answer. */
export type CityV2Summary = {
  floors: number; totalFloors: number; completed: number; others: number; hero: number; heroNeed: number;
  coins: number; today: { floors: number; cap: number };
  /** Where the next floor goes: the building the student chose, else the one the timer suggests. */
  next: { id: BuildingId; floors: number; need: number } | null;
  /** Finished buildings with an upgrade left, cheapest first. */
  upgrades: { id: BuildingId; tier: number; cost: number }[];
};

export function cityV2Summary(s: CityV2State): CityV2Summary {
  const id = s.selected && openBuildings(s).includes(s.selected) ? s.selected : suggestedBuilding(s), k = id ? buildingIndex(id) : -1;
  return {
    floors: s.progress.floors.reduce((a, b) => a + b, 0), totalFloors: TOTAL_FLOORS,
    completed: completedBuildings(s.progress), others: BUILDINGS.length - 1, hero: s.progress.floors[0] ?? 0, heroNeed: BUILDINGS[0]!.need,
    coins: s.coins, today: s.today,
    next: id ? { id, floors: s.progress.floors[k] ?? 0, need: BUILDINGS[k]!.need } : null,
    upgrades: BUILDINGS.flatMap((b, i) => {
      const st = buildingStatus(s.progress, i);
      return st.kind === "upgrade" && st.next < UPGRADE_COUNT ? [{ id: b.id, tier: st.next, cost: s.upgradeCosts[b.difficulty][st.next]! }] : [];
    }).sort((a, b) => a.cost - b.cost),
  };
}
