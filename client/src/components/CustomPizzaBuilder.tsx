import React, { useMemo, useRef, useState } from "react";
import {
  CustomPizzaBuilder as PizzaBuilderEngine,
  PizzaDraftMemento,
} from "../patterns/pizzaBuilder";
import { CustomPizzaSelection, IngredientOption } from "../types/pizza";

interface CustomPizzaBuilderProps {
  bases: IngredientOption[];
  sauces: IngredientOption[];
  cheeses: IngredientOption[];
  vegetables: IngredientOption[];
  onConfirmSelection: (payload: {
    selection: CustomPizzaSelection;
    unitPrice: number;
    ingredientIds: string[];
  }) => void;
}

function formatEtb(amount: number): string {
  return `ETB ${amount.toFixed(2)}`;
}

function computeSelectionPrice(
  selection: {
    baseId: string | null;
    sauceId: string | null;
    cheeseId: string | null;
    vegetableIds: string[];
  },
  optionMap: Map<string, IngredientOption>
): number {
  const basePrice = selection.baseId
    ? optionMap.get(selection.baseId)?.unitPrice ?? 0
    : 0;
  const saucePrice = selection.sauceId
    ? optionMap.get(selection.sauceId)?.unitPrice ?? 0
    : 0;
  const cheesePrice = selection.cheeseId
    ? optionMap.get(selection.cheeseId)?.unitPrice ?? 0
    : 0;
  const vegPrice = selection.vegetableIds.reduce(
    (sum, id) => sum + (optionMap.get(id)?.unitPrice ?? 0),
    0
  );

  return Number((basePrice + saucePrice + cheesePrice + vegPrice).toFixed(2));
}

function formatSnapshotLabel(savedAt: string): string {
  const parsed = new Date(savedAt);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }
  return savedAt;
}

export const CustomPizzaBuilder: React.FC<CustomPizzaBuilderProps> = ({
  bases,
  sauces,
  cheeses,
  vegetables,
  onConfirmSelection,
}) => {
  const builderRef = useRef<PizzaBuilderEngine>(new PizzaBuilderEngine());
  const [draft, setDraft] = useState<CustomPizzaSelection>(() =>
    builderRef.current.getDraft()
  );
  const [savedMemento, setSavedMemento] = useState<PizzaDraftMemento | null>(
    null
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  const optionMap = useMemo(() => {
    const map = new Map<string, IngredientOption>();
    for (const item of [...bases, ...sauces, ...cheeses, ...vegetables]) {
      map.set(item.id, item);
    }
    return map;
  }, [bases, sauces, cheeses, vegetables]);

  const unitPrice = useMemo(
    () => computeSelectionPrice(draft, optionMap),
    [draft, optionMap]
  );

  const syncDraft = () => {
    setValidationError(null);
    setAddedNotice(null);
    setDraft(builderRef.current.getDraft());
  };

  const handleSelectBase = (id: string) => {
    const item = optionMap.get(id);
    if (!item || item.quantityAvailable <= 0) {
      return;
    }
    builderRef.current.setBase(id);
    syncDraft();
  };

  const handleSelectSauce = (id: string) => {
    const item = optionMap.get(id);
    if (!item || item.quantityAvailable <= 0) {
      return;
    }
    builderRef.current.setSauce(id);
    syncDraft();
  };

  const handleSelectCheese = (id: string) => {
    const item = optionMap.get(id);
    if (!item || item.quantityAvailable <= 0) {
      return;
    }
    builderRef.current.setCheese(id);
    syncDraft();
  };

  const handleToggleVegetable = (id: string) => {
    const item = optionMap.get(id);
    if (!item || item.quantityAvailable <= 0) {
      return;
    }
    builderRef.current.toggleVegetable(id);
    syncDraft();
  };

  const handleSaveSnapshot = () => {
    const memento = builderRef.current.saveMemento();
    setSavedMemento(memento);
    setValidationError(null);
    setAddedNotice(
      `Snapshot saved at ${formatSnapshotLabel(memento.savedAt)}.`
    );
  };

  const handleRestoreSnapshot = () => {
    if (!savedMemento) {
      return;
    }
    builderRef.current.restoreMemento(savedMemento);
    setValidationError(null);
    setAddedNotice(null);
    setDraft(builderRef.current.getDraft());
  };

  const handleReset = () => {
    builderRef.current.reset();
    syncDraft();
  };

  const handleProceedToSummary = () => {
    try {
      const built = builderRef.current.build();
      const ingredientIds = [
        built.baseId!,
        built.sauceId!,
        built.cheeseId!,
        ...built.vegetableIds,
      ];

      const unavailableId = ingredientIds.find((id) => {
        const option = optionMap.get(id);
        return !option || option.quantityAvailable <= 0;
      });
      if (unavailableId) {
        const unavailableName =
          optionMap.get(unavailableId)?.name ?? "Selected ingredient";
        throw new Error(`${unavailableName} is currently out of stock.`);
      }

      const finalPrice = computeSelectionPrice(built, optionMap);
      onConfirmSelection({
        selection: built,
        unitPrice: finalPrice,
        ingredientIds,
      });
      setValidationError(null);
      setAddedNotice(`Custom pizza added to cart (${formatEtb(finalPrice)}).`);
    } catch (err) {
      setAddedNotice(null);
      setValidationError(
        err instanceof Error ? err.message : "Incomplete pizza configuration."
      );
    }
  };

  return (
    <section aria-label="Custom Pizza Builder" className="pizza-builder">
      <header className="pizza-builder__header">
        <h2>Build Your Custom Pizza</h2>
        <div className="pizza-builder__memento-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleSaveSnapshot}
          >
            Save Draft Snapshot
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleRestoreSnapshot}
            disabled={!savedMemento}
          >
            Restore Draft{" "}
            {savedMemento ? `(${formatSnapshotLabel(savedMemento.savedAt)})` : ""}
          </button>
          <button type="button" className="btn-secondary" onClick={handleReset}>
            Clear
          </button>
        </div>
      </header>

      {validationError && (
        <p role="alert" className="pizza-builder__error">
          {validationError}
        </p>
      )}

      {addedNotice && (
        <p role="status" className="pizza-builder__status">
          {addedNotice}
        </p>
      )}

      <div className="pizza-builder__step">
        <h3>Step 1: Choose a Base</h3>
        <div className="pizza-builder__options">
          {bases.map((base) => {
            const outOfStock = base.quantityAvailable <= 0;
            const selected = draft.baseId === base.id;
            return (
              <button
                key={base.id}
                type="button"
                className={`pizza-builder__option${
                  selected ? " pizza-builder__option--selected" : ""
                }`}
                disabled={outOfStock}
                aria-pressed={selected}
                onClick={() => handleSelectBase(base.id)}
              >
                <span>{base.name}</span>
                <span>+{formatEtb(base.unitPrice)}</span>
                {outOfStock ? <span>Out of Stock</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pizza-builder__step">
        <h3>Step 2: Choose a Sauce</h3>
        <div className="pizza-builder__options">
          {sauces.map((sauce) => {
            const outOfStock = sauce.quantityAvailable <= 0;
            const selected = draft.sauceId === sauce.id;
            return (
              <button
                key={sauce.id}
                type="button"
                className={`pizza-builder__option${
                  selected ? " pizza-builder__option--selected" : ""
                }`}
                disabled={outOfStock}
                aria-pressed={selected}
                onClick={() => handleSelectSauce(sauce.id)}
              >
                <span>{sauce.name}</span>
                <span>+{formatEtb(sauce.unitPrice)}</span>
                {outOfStock ? <span>Out of Stock</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pizza-builder__step">
        <h3>Step 3: Choose Cheese</h3>
        <div className="pizza-builder__options">
          {cheeses.map((cheese) => {
            const outOfStock = cheese.quantityAvailable <= 0;
            const selected = draft.cheeseId === cheese.id;
            return (
              <button
                key={cheese.id}
                type="button"
                className={`pizza-builder__option${
                  selected ? " pizza-builder__option--selected" : ""
                }`}
                disabled={outOfStock}
                aria-pressed={selected}
                onClick={() => handleSelectCheese(cheese.id)}
              >
                <span>{cheese.name}</span>
                <span>+{formatEtb(cheese.unitPrice)}</span>
                {outOfStock ? <span>Out of Stock</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pizza-builder__step">
        <h3>Step 4: Choose Vegetables</h3>
        <div className="pizza-builder__options">
          {vegetables.map((veg) => {
            const outOfStock = veg.quantityAvailable <= 0;
            const selected = draft.vegetableIds.includes(veg.id);
            return (
              <button
                key={veg.id}
                type="button"
                className={`pizza-builder__option${
                  selected ? " pizza-builder__option--selected" : ""
                }`}
                disabled={outOfStock}
                aria-pressed={selected}
                onClick={() => handleToggleVegetable(veg.id)}
              >
                <span>{veg.name}</span>
                <span>+{formatEtb(veg.unitPrice)}</span>
                {outOfStock ? <span>Out of Stock</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <footer className="pizza-builder__footer">
        <strong>Configured Pizza Price: {formatEtb(unitPrice)}</strong>
        <button type="button" onClick={handleProceedToSummary}>
          Add to Order Summary
        </button>
      </footer>
    </section>
  );
};