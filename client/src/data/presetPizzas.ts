import { createPresetTemplate } from "../patterns/prototypeClone";
import { CustomPizzaSelection, PresetPizzaTemplate } from "../types/pizza";

const EMPTY_PRESET_SELECTION: CustomPizzaSelection = {
  baseId: null,
  sauceId: null,
  cheeseId: null,
  vegetableIds: [],
};

export const PRESET_PIZZA_TEMPLATES: readonly PresetPizzaTemplate[] = [
  createPresetTemplate(
    "preset-margherita",
    "Classic Margherita",
    "Hand-tossed base, San Marzano marinara, and fresh mozzarella.",
    { ...EMPTY_PRESET_SELECTION, vegetableIds: [] }
  ),
  createPresetTemplate(
    "preset-garden-veggie",
    "Garden Veggie Supreme",
    "Crisp vegetables over mozzarella and marinara with a draft ready to tweak.",
    { ...EMPTY_PRESET_SELECTION, vegetableIds: [] }
  ),
];