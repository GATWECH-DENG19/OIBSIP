import { CustomPizzaSelection } from "../types/pizza";

export interface BuiltPizzaSelection {
  baseId: string;
  sauceId: string;
  cheeseId: string;
  vegetableIds: string[];
}

export class PizzaDraftMemento {
  private readonly snapshot: CustomPizzaSelection;
  public readonly savedAt: string;

  constructor(selection: CustomPizzaSelection) {
    this.snapshot = {
      baseId: selection.baseId ?? null,
      sauceId: selection.sauceId ?? null,
      cheeseId: selection.cheeseId ?? null,
      vegetableIds: Array.isArray(selection.vegetableIds)
        ? Array.from(new Set(selection.vegetableIds))
        : [],
    };
    this.savedAt = new Date().toLocaleTimeString();
  }

  public getState(): CustomPizzaSelection {
    return {
      baseId: this.snapshot.baseId,
      sauceId: this.snapshot.sauceId,
      cheeseId: this.snapshot.cheeseId,
      vegetableIds: [...this.snapshot.vegetableIds],
    };
  }
}

export class CustomPizzaBuilder {
  private baseId: string | null = null;
  private sauceId: string | null = null;
  private cheeseId: string | null = null;
  private vegetableIds: string[] = [];

  public setBase(baseId: string): this {
    this.baseId = this.baseId === baseId ? null : baseId;
    return this;
  }

  public setSauce(sauceId: string): this {
    this.sauceId = this.sauceId === sauceId ? null : sauceId;
    return this;
  }

  public setCheese(cheeseId: string): this {
    this.cheeseId = this.cheeseId === cheeseId ? null : cheeseId;
    return this;
  }

  public toggleVegetable(vegetableId: string): this {
    if (this.vegetableIds.includes(vegetableId)) {
      this.vegetableIds = this.vegetableIds.filter((id) => id !== vegetableId);
    } else {
      this.vegetableIds = Array.from(new Set([...this.vegetableIds, vegetableId]));
    }
    return this;
  }

  public saveMemento(): PizzaDraftMemento {
    return new PizzaDraftMemento(this.getDraft());
  }

  public restoreMemento(memento: PizzaDraftMemento): this {
    const restored = memento.getState();
    this.baseId = restored.baseId ?? null;
    this.sauceId = restored.sauceId ?? null;
    this.cheeseId = restored.cheeseId ?? null;
    this.vegetableIds = Array.isArray(restored.vegetableIds)
      ? Array.from(new Set(restored.vegetableIds))
      : [];
    return this;
  }

  public reset(): this {
    this.baseId = null;
    this.sauceId = null;
    this.cheeseId = null;
    this.vegetableIds = [];
    return this;
  }

  public getDraft(): CustomPizzaSelection {
    return {
      baseId: this.baseId,
      sauceId: this.sauceId,
      cheeseId: this.cheeseId,
      vegetableIds: [...this.vegetableIds],
    };
  }

  public isReadyToBuild(): boolean {
    return Boolean(this.baseId && this.sauceId && this.cheeseId);
  }

  public build(): BuiltPizzaSelection {
    if (!this.baseId || !this.sauceId || !this.cheeseId) {
      throw new Error(
        "Please select a pizza base, a sauce, and a cheese before continuing."
      );
    }

    return {
      baseId: this.baseId,
      sauceId: this.sauceId,
      cheeseId: this.cheeseId,
      vegetableIds: Array.from(new Set(this.vegetableIds)),
    };
  }
}