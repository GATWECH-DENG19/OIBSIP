import React from "react";
import { OrderLifecycleStatus, TrackedOrder } from "../types/pizza";
import { useLocalization } from "../localization/LocalizationProvider";

const STAGES: OrderLifecycleStatus[] = [
  "Order Received",
  "In Kitchen",
  "Sent to Delivery",
  "Delivered",
];

interface LiveOrderTrackerProps {
  orders: TrackedOrder[];
  isLoading: boolean;
  error: string | null;
  connectionMode: "websocket" | "polling" | "disconnected";
  onRefresh: () => void;
}

function formatTotal(amount: number): string {
  return Number.isFinite(amount) ? `ETB ${amount.toFixed(2)}` : "ETB 0.00";
}

export const LiveOrderTracker: React.FC<LiveOrderTrackerProps> = ({
  orders,
  isLoading,
  error,
  connectionMode,
  onRefresh,
}) => {
  const { t } = useLocalization();
  return (
    <section
      aria-label={t("Live Order Status Tracker")}
      className="order-tracker"
      data-reveal
    >
      <header className="order-tracker__header">
        <div>
          <h2>{t("Live Order Status")}</h2>
          <span className="order-tracker__badge">
            {t("Sync mode:")} {t(connectionMode)}
          </span>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            if (!isLoading) {
              onRefresh();
            }
          }}
          disabled={isLoading}
        >
          {isLoading ? t("Syncing...") : t("Refresh Now")}
        </button>
      </header>

      {error && (
        <p role="alert" className="order-tracker__error">
          {error}
        </p>
      )}

      {isLoading && orders.length === 0 ? (
        <p role="status" className="order-tracker__loading">
          {t("Loading your orders...")}
        </p>
      ) : !orders.length ? (
        <p className="order-tracker__empty">
          {t("No active or recent orders yet.")}
        </p>
      ) : (
        <ul
          className="order-tracker__list"
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "0.9rem",
          }}
        >
          {orders.map((order) => {
            const currentIndex = STAGES.indexOf(order.status);
            return (
              <li key={order.id} className="order-tracker__card">
                <div
                  className="order-tracker__meta"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                  }}
                >
                  <strong>
                    {t("Order #{id}").replace(
                      "{id}",
                      order.id.slice(-6).toUpperCase()
                    )}
                  </strong>
                  <span>
                    {t("Total:")} {formatTotal(order.totalAmount)}
                  </span>
                  <span className="order-tracker__badge">
                    {t("Payment:")} {t(order.paymentStatus)}
                  </span>
                </div>

                <ol
                  className="order-tracker__steps"
                  style={{ listStyle: "none", margin: 0, padding: 0 }}
                >
                  {STAGES.map((stage, idx) => {
                    const reached = currentIndex >= 0 && idx <= currentIndex;
                    const active = currentIndex >= 0 && idx === currentIndex;
                    return (
                      <li
                        key={stage}
                        className={`order-tracker__step${
                          reached ? " order-tracker__step--active" : ""
                        }`}
                        data-active={active ? "true" : "false"}
                        data-reached={reached ? "true" : "false"}
                      >
                        {t(stage)}
                      </li>
                    );
                  })}
                </ol>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};