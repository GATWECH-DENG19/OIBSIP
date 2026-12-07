import { CustomPizzaSelection, PresetPizzaTemplate } from "../types/pizza";

function normalizeVegetables(ids: string[] | undefined): string[] {
  if (!Array.isArray(ids)) {
    return [];
  }
  return Array.from(new Set(ids));
}

function copySelection(source: CustomPizzaSelection): CustomPizzaSelection {
  return {
    baseId: source.baseId ?? null,
    sauceId: source.sauceId ?? null,
    cheeseId: source.cheeseId ?? null,
    vegetableIds: normalizeVegetables(source.vegetableIds),
  };
}

export function createPresetTemplate(
  id: string,
  title: string,
  description: string,
  initialSelection: CustomPizzaSelection
): PresetPizzaTemplate {
  const baseSelection = copySelection(initialSelection);

  return {
    id,
    title,
    description,
    selection: copySelection(baseSelection),
    cloneSelection(): CustomPizzaSelection {
      return copySelection(baseSelection);
    },
  };
}