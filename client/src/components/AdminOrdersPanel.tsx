import React from "react";
import { AdminOrderRecord, getNextOrderStatus } from "../types/admin";
import { OrderLifecycleStatus } from "../types/pizza";
import { useLocalization } from "../localization/LocalizationProvider";

interface AdminOrdersPanelProps {
  orders: AdminOrderRecord[];
  busyId: string | null;
  onAdvanceStatus: (
    orderId: string,
    nextStatus: OrderLifecycleStatus
  ) => Promise<void> | Promise<unknown>;
}

function formatCurrency(amount: number): string {
  return Number.isFinite(amount) ? `ETB ${amount.toFixed(2)}` : "ETB 0.00";
}

export const AdminOrdersPanel: React.FC<AdminOrdersPanelProps> = ({
  orders,
  busyId,
  onAdvanceStatus,
}) => {
  const { t } = useLocalization();
  return (
    <section aria-label={t("Incoming Orders")} className="admin-panel">
      <h3>{t("Incoming Customer Orders")}</h3>
      {!orders.length ? (
        <p>{t("No orders placed yet.")}</p>
      ) : (
        <ul className="admin-orders__list">
          {orders.map((order) => {
            const nextStatus = getNextOrderStatus(order.status);
            const isUpdating = busyId === order.id;

            return (
              <li key={order.id} className="admin-orders__card">
                <div className="admin-orders__top">
                  <strong>
                    {t("Order #{id}").replace(
                      "{id}",
                      order.id.slice(-6).toUpperCase()
                    )}
                  </strong>
                  <span className="order-tracker__badge">
                    {t("Stage:")} {t(order.status)}
                  </span>
                  <span>
                    {t("Payment:")} {t(order.paymentStatus)}
                  </span>
                  <span>
                    {t("Total:")} {formatCurrency(order.totalAmount)}
                  </span>
                </div>

                <p className="admin-orders__customer">
                  {t("Customer:")} {order.customerName ?? t("Guest")} (
                  {order.customerEmail ?? t("N/A")}) — {t("Deliver to:")}{" "}
                  {order.deliveryAddress}
                </p>

                <ul className="admin-orders__items">
                  {order.items.map((line, index) => (
                    <li
                      key={`${order.id}-${line.title}-${line.quantity}-${index}`}
                    >
                      {line.quantity}x {t(line.title)} (
                      {formatCurrency(line.unitPrice)} {t("each")})
                    </li>
                  ))}
                </ul>

                <div className="admin-orders__actions">
                  {nextStatus ? (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => {
                        if (!isUpdating) {
                          void onAdvanceStatus(order.id, nextStatus);
                        }
                      }}
                    >
                      {isUpdating
                        ? t("Updating...")
                        : t('Move to "{status}"').replace(
                            "{status}",
                            t(nextStatus)
                          )}
                    </button>
                  ) : (
                    <span>{t("Order completed")}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};