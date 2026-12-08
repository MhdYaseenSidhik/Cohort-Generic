import type { MaterialType, PlantId } from "../data/types";

export type ScreenId = "health" | "reorder";
export type PlantChoice = "1" | "2" | "compare";
export type TypeChoice = "all" | MaterialType;

export interface Selection {
  screen: ScreenId;
  plant: PlantChoice;
  type: TypeChoice;
  material: string; // "" = all materials
}

export const DEFAULT_SELECTION: Selection = { screen: "health", plant: "1", type: "all", material: "" };

export function parseSelection(search: string): Selection {
  const q = new URLSearchParams(search);
  const screen = q.get("screen");
  const plant = q.get("plant");
  const type = q.get("type");
  return {
    screen: screen === "reorder" ? "reorder" : "health",
    plant: plant === "2" || plant === "compare" ? plant : "1",
    type: type === "ZSPR" || type === "ZSPN" ? type : "all",
    material: q.get("material") ?? "",
  };
}

/** Only non-default values are written, so a default view has a clean URL. */
export function serializeSelection(s: Selection): string {
  const q = new URLSearchParams();
  if (s.screen !== DEFAULT_SELECTION.screen) q.set("screen", s.screen);
  if (s.plant !== DEFAULT_SELECTION.plant) q.set("plant", s.plant);
  if (s.type !== DEFAULT_SELECTION.type) q.set("type", s.type);
  if (s.material) q.set("material", s.material);
  const str = q.toString();
  return str ? `?${str}` : "";
}

export function plantsInScope(s: Selection): PlantId[] {
  if (s.plant === "1") return ["HZL_DEMO_01"];
  if (s.plant === "2") return ["HZL_DEMO_02"];
  return ["HZL_DEMO_01", "HZL_DEMO_02"];
}

export function scopeLabel(s: Selection): string {
  const plant = s.plant === "1" ? "Plant 1" : s.plant === "2" ? "Plant 2" : "Plant 1 vs Plant 2";
  const type = s.type === "all" ? "ZSPR, ZSPN" : s.type;
  return `${plant} · ${type} · ${s.material ? s.material : "All materials"}`;
}
