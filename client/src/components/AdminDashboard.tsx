import React from "react";
import { useAdminDashboard } from "../hooks/useAdminDashboard";
import { useLocalization } from "../localization/LocalizationProvider";
import { AdminInventoryPanel } from "./AdminInventoryPanel";
import { AdminOrdersPanel } from "./AdminOrdersPanel";

interface AdminDashboardProps {
  apiBaseUrl: string;
  authToken: string | null;
  onDataChanged?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  apiBaseUrl,
  authToken,
  onDataChanged,
}) => {
  const { t } = useLocalization();
  const {
    inventory,
    orders,
    lowStockItems,
    isLoading,
    busyId,
    error,
    feedbackMessage,
    refresh,
    saveInventoryItem,
    transitionOrderStatus,
  } = useAdminDashboard({ apiBaseUrl, authToken });

  if (!authToken) {
    return (
      <section
        aria-label={t("Admin Access Required")}
        className="admin-dashboard"
        data-reveal
      >
        <h2>{t("Admin Operations Dashboard")}</h2>
        <p>
          {t(
            "Please sign in with an administrator account to manage PizzaPulse inventory and orders."
          )}
        </p>
      </section>
    );
  }

  const isBusy = isLoading || busyId !== null;

  const handleSaveItem: typeof saveInventoryItem = async (
    itemId,
    quantity,
    lowStockThreshold
  ) => {
    const updated = await saveInventoryItem(itemId, quantity, lowStockThreshold);
    onDataChanged?.();
    return updated;
  };

  const handleAdvanceStatus: typeof transitionOrderStatus = async (
    orderId,
    nextStatus
  ) => {
    const updated = await transitionOrderStatus(orderId, nextStatus);
    onDataChanged?.();
    return updated;
  };

  return (
    <section
      aria-label={t("Admin Dashboard")}
      className="admin-dashboard"
      data-reveal
    >
      <header className="admin-dashboard__header">
        <div>
          <h2>{t("Admin Operations Dashboard")}</h2>
          <p>
            {t("Low-stock ingredients:")}{" "}
            <strong>{lowStockItems.length}</strong> {t("below threshold")}
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => void refresh()}
          disabled={isBusy}
        >
          {isLoading ? t("Refreshing...") : t("Refresh Data")}
        </button>
      </header>

      {lowStockItems.length > 0 && (
        <div role="status" aria-live="polite" className="admin-dashboard__alert">
          {t("Low stock warning:")}{" "}
          {lowStockItems
            .map(
              (item) =>
                `${item.name} (${item.quantity}/${item.lowStockThreshold})`
            )
            .join(", ")}
        </div>
      )}

      {error && (
        <p role="alert" className="admin-dashboard__error">
          {error}
        </p>
      )}

      {feedbackMessage && (
        <p
          role="status"
          aria-live="polite"
          className="admin-dashboard__feedback"
        >
          {feedbackMessage}
        </p>
      )}

      {isLoading && inventory.length === 0 && orders.length === 0 ? (
        <p role="status" className="admin-dashboard__loading">
          {t("Loading inventory and orders...")}
        </p>
      ) : (
        <div className="admin-dashboard__grid">
          <AdminInventoryPanel
            items={inventory}
            busyId={busyId}
            onSaveItem={handleSaveItem}
          />

          <AdminOrdersPanel
            orders={orders}
            busyId={busyId}
            onAdvanceStatus={handleAdvanceStatus}
          />
        </div>
      )}
    </section>
  );
};