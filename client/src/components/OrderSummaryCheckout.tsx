import React from "react";
import { CartSummaryItem } from "../types/checkout";

interface OrderSummaryCheckoutProps {
  items: CartSummaryItem[];
  deliveryAddress: string;
  onDeliveryAddressChange: (value: string) => void;
  onQuantityChange: (itemId: string, nextQuantity: number) => void;
  onRemoveItem: (itemId: string) => void;
  onPayNow: () => Promise<void>;
  isSubmitting: boolean;
  errorMessage: string | null;
  confirmationMessage: string | null;
}

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(value * 100) / 100;
}

function formatMoney(value: number): string {
  return `ETB ${roundMoney(value).toFixed(2)}`;
}

function hasDeliveryAddress(address: string): boolean {
  return address.trim().length > 0;
}

export const OrderSummaryCheckout: React.FC<OrderSummaryCheckoutProps> = ({
  items,
  deliveryAddress,
  onDeliveryAddressChange,
  onQuantityChange,
  onRemoveItem,
  onPayNow,
  isSubmitting,
  errorMessage,
  confirmationMessage,
}) => {
  const subtotal = roundMoney(
    items.reduce(
      (sum, item) => sum + roundMoney(item.unitPrice) * item.quantity,
      0
    )
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !items.length || !hasDeliveryAddress(deliveryAddress)) {
      return;
    }
    await onPayNow();
  };

  return (
    <section
      aria-label="Order Summary and Checkout"
      className="checkout-panel"
    >
      <h2 style={{ margin: 0 }}>Order Summary</h2>

      {!items.length ? (
        <p className="checkout-panel__empty">
          Your order is empty. Build a custom pizza or select a menu item first.
        </p>
      ) : (
        <ul
          className="checkout-panel__list"
          style={{ listStyle: "none", margin: 0, padding: 0 }}
        >
          {items.map((item) => {
            const lineTotal = roundMoney(item.unitPrice * item.quantity);
            return (
              <li key={item.id} className="checkout-panel__row">
                <div>
                  <strong>{item.title}</strong>
                  <span> ({formatMoney(item.unitPrice)} each)</span>
                </div>

                <div className="checkout-panel__qty">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={isSubmitting || item.quantity <= 1}
                    onClick={() =>
                      onQuantityChange(item.id, item.quantity - 1)
                    }
                    aria-label={`Decrease quantity of ${item.title}`}
                  >
                    -
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={isSubmitting}
                    onClick={() =>
                      onQuantityChange(item.id, item.quantity + 1)
                    }
                    aria-label={`Increase quantity of ${item.title}`}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={isSubmitting}
                    onClick={() => onRemoveItem(item.id)}
                  >
                    Remove
                  </button>
                </div>

                <strong>{formatMoney(lineTotal)}</strong>
              </li>
            );
          })}
        </ul>
      )}

      <form
        onSubmit={handleSubmit}
        className="checkout-panel__form"
        style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}
      >
        <div className="auth-panel__field">
          <label htmlFor="delivery-address">Delivery Address</label>
          <input
            id="delivery-address"
            type="text"
            value={deliveryAddress}
            onChange={(e) => onDeliveryAddressChange(e.target.value)}
            placeholder="Street address, landmark, city"
            disabled={isSubmitting}
            required
          />
        </div>

        <div className="checkout-panel__total">
          <span>Order Total</span>
          <strong>{formatMoney(subtotal)}</strong>
        </div>

        {errorMessage && (
          <p role="alert" style={{ color: "var(--danger)", margin: 0 }}>
            {errorMessage}
          </p>
        )}

        {confirmationMessage && (
          <p role="status" style={{ color: "var(--accent-dark)", margin: 0 }}>
            {confirmationMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={
            isSubmitting || !items.length || !hasDeliveryAddress(deliveryAddress)
          }
        >
          {isSubmitting
            ? "Processing Checkout..."
            : "Pay with Razorpay (Test)"}
        </button>
      </form>
    </section>
  );
};