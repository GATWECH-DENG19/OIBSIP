import { CustomPizzaSelection } from "../types/pizza";

export interface BuiltPizzaSelection {
  baseId: string;
  sauceId: string;
  cheeseId: string;
  vegetableIds: string[];
}

export interface PizzaDraftMemento {
  draft: CustomPizzaSelection;
  savedAt: string;
}

function createEmptyDraft(): CustomPizzaSelection {
  return {
    baseId: null,
    sauceId: null,
    cheeseId: null,
    vegetableIds: [],
  };
}

function cloneDraft(draft: CustomPizzaSelection): CustomPizzaSelection {
  return {
    baseId: draft.baseId ?? null,
    sauceId: draft.sauceId ?? null,
    cheeseId: draft.cheeseId ?? null,
    vegetableIds: Array.isArray(draft.vegetableIds)
      ? [...draft.vegetableIds]
      : [],
  };
}

export class CustomPizzaBuilder {
  private draft: CustomPizzaSelection = createEmptyDraft();

  setBase(baseId: string): this {
    this.draft = {
      ...this.draft,
      baseId: this.draft.baseId === baseId ? null : baseId,
    };
    return this;
  }

  setSauce(sauceId: string): this {
    this.draft = {
      ...this.draft,
      sauceId: this.draft.sauceId === sauceId ? null : sauceId,
    };
    return this;
  }

  setCheese(cheeseId: string): this {
    this.draft = {
      ...this.draft,
      cheeseId: this.draft.cheeseId === cheeseId ? null : cheeseId,
    };
    return this;
  }

  toggleVegetable(vegetableId: string): this {
    const exists = this.draft.vegetableIds.includes(vegetableId);
    const nextVegetables = exists
      ? this.draft.vegetableIds.filter((id) => id !== vegetableId)
      : Array.from(new Set([...this.draft.vegetableIds, vegetableId]));

    this.draft = {
      ...this.draft,
      vegetableIds: nextVegetables,
    };
    return this;
  }

  isEmpty(): boolean {
    return (
      this.draft.baseId === null &&
      this.draft.sauceId === null &&
      this.draft.cheeseId === null &&
      this.draft.vegetableIds.length === 0
    );
  }

  isReadyToBuild(): boolean {
    return Boolean(
      this.draft.baseId && this.draft.sauceId && this.draft.cheeseId
    );
  }

  getDraft(): CustomPizzaSelection {
    return cloneDraft(this.draft);
  }

  saveMemento(): PizzaDraftMemento {
    return {
      draft: cloneDraft(this.draft),
      savedAt: new Date().toISOString(),
    };
  }

  restoreMemento(memento: PizzaDraftMemento): this {
    this.draft = cloneDraft(memento.draft);
    return this;
  }

  reset(): this {
    this.draft = createEmptyDraft();
    return this;
  }

  build(): BuiltPizzaSelection {
    if (!this.draft.baseId) {
      throw new Error(
        "Please select a pizza base before adding to your order."
      );
    }
    if (!this.draft.sauceId) {
      throw new Error("Please select a sauce before adding to your order.");
    }
    if (!this.draft.cheeseId) {
      throw new Error("Please select a cheese before adding to your order.");
    }

    return {
      baseId: this.draft.baseId,
      sauceId: this.draft.sauceId,
      cheeseId: this.draft.cheeseId,
      vegetableIds: Array.from(new Set(this.draft.vegetableIds)),
    };
  }
}