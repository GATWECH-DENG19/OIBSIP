import React, { useEffect, useState } from "react";
import { AdminInventoryItem } from "../types/admin";

interface InventoryRowEditorProps {
  item: AdminInventoryItem;
  isSaving: boolean;
  onSave: (
    itemId: string,
    quantity: number,
    threshold: number
  ) => Promise<void> | Promise<unknown>;
}

const InventoryRowEditor: React.FC<InventoryRowEditorProps> = ({
  item,
  isSaving,
  onSave,
}) => {
  const [quantityInput, setQuantityInput] = useState<string>(
    String(item.quantity)
  );
  const [thresholdInput, setThresholdInput] = useState<string>(
    String(item.lowStockThreshold)
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setQuantityInput(String(item.quantity));
    setThresholdInput(String(item.lowStockThreshold));
    setValidationError(null);
  }, [item.quantity, item.lowStockThreshold]);

  const isLowStock = item.quantity < item.lowStockThreshold;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) {
      return;
    }

    const parsedQty = Number(quantityInput);
    const parsedThreshold = Number(thresholdInput);

    if (
      quantityInput.trim() === "" ||
      thresholdInput.trim() === "" ||
      !Number.isFinite(parsedQty) ||
      parsedQty < 0 ||
      !Number.isFinite(parsedThreshold) ||
      parsedThreshold < 0
    ) {
      setValidationError(
        "Enter valid non-negative numbers for stock and threshold."
      );
      return;
    }

    setValidationError(null);
    await onSave(item.id, Math.floor(parsedQty), Math.floor(parsedThreshold));
  };

  return (
    <tr data-low-stock={isLowStock ? "true" : "false"}>
      <td>{item.name}</td>
      <td>{item.category}</td>
      <td>ETB {item.unitPrice.toFixed(2)}</td>
      <td className={isLowStock ? "admin-dashboard__low-stock" : undefined}>
        {isLowStock ? "Low Stock" : "Healthy"}
      </td>
      <td>
        <form onSubmit={handleSubmit} className="inventory-row__form">
          <label>
            <span className="sr-only">Quantity for {item.name}</span>
            <input
              type="number"
              min={0}
              step={1}
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              disabled={isSaving}
            />
          </label>
          <label>
            <span className="sr-only">Low-stock threshold for {item.name}</span>
            <input
              type="number"
              min={0}
              step={1}
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              disabled={isSaving}
            />
          </label>
          <button type="submit" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save"}
          </button>
          {validationError && (
            <span role="alert" className="inventory-row__error">
              {validationError}
            </span>
          )}
        </form>
      </td>
    </tr>
  );
};

interface AdminInventoryPanelProps {
  items: AdminInventoryItem[];
  busyId: string | null;
  onSaveItem: (
    itemId: string,
    quantity: number,
    threshold: number
  ) => Promise<void> | Promise<unknown>;
}

export const AdminInventoryPanel: React.FC<AdminInventoryPanelProps> = ({
  items,
  busyId,
  onSaveItem,
}) => {
  return (
    <section aria-label="Ingredient Inventory" className="admin-panel">
      <h3>Ingredient Stock &amp; Low-Stock Thresholds</h3>
      {!items.length ? (
        <p>No inventory items found.</p>
      ) : (
        <div className="admin-dashboard__table-wrap">
          <table className="admin-dashboard__table">
            <thead>
              <tr>
                <th>Ingredient</th>
                <th>Category</th>
                <th>Unit Price</th>
                <th>Status</th>
                <th>Stock / Threshold / Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <InventoryRowEditor
                  key={item.id}
                  item={item}
                  isSaving={busyId === item.id}
                  onSave={onSaveItem}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};