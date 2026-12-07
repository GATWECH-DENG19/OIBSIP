import React from "react";
import { AdminOrderRecord, getNextOrderStatus } from "../types/admin";
import { OrderLifecycleStatus } from "../types/pizza";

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
  return (
    <section aria-label="Incoming Orders" className="admin-panel">
      <h3>Incoming Customer Orders</h3>
      {!orders.length ? (
        <p>No orders placed yet.</p>
      ) : (
        <ul className="admin-orders__list">
          {orders.map((order) => {
            const nextStatus = getNextOrderStatus(order.status);
            const isUpdating = busyId === order.id;

            return (
              <li key={order.id} className="admin-orders__card">
                <div className="admin-orders__top">
                  <strong>Order #{order.id.slice(-6).toUpperCase()}</strong>
                  <span className="order-tracker__badge">
                    Stage: {order.status}
                  </span>
                  <span>Payment: {order.paymentStatus}</span>
                  <span>Total: {formatCurrency(order.totalAmount)}</span>
                </div>

                <p className="admin-orders__customer">
                  Customer: {order.customerName ?? "Guest"} (
                  {order.customerEmail ?? "N/A"}) — Deliver to:{" "}
                  {order.deliveryAddress}
                </p>

                <ul className="admin-orders__items">
                  {order.items.map((line, index) => (
                    <li
                      key={`${order.id}-${line.title}-${line.quantity}-${index}`}
                    >
                      {line.quantity}x {line.title} ({formatCurrency(line.unitPrice)}{" "}
                      each)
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
                      {isUpdating ? "Updating..." : `Move to "${nextStatus}"`}
                    </button>
                  ) : (
                    <span>Order completed</span>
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