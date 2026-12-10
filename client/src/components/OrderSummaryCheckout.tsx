import React from "react";
import { CartSummaryItem } from "../types/checkout";
import { useLocalization } from "../localization/LocalizationProvider";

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

function translateItemTitle(
  title: string,
  translate: (sourceText: string) => string
): string {
  const menuMatch =
    /^(.*?) \((Small|Medium|Large), (Pan|Thin Crust|Stuffed Crust)\)$/.exec(
      title
    );
  if (menuMatch) {
    return `${translate(menuMatch[1])} ${translate("({size}, {crust})")
      .replace("{size}", translate(menuMatch[2]))
      .replace("{crust}", translate(menuMatch[3]))}`;
  }

  const customMatch = /^Custom Pizza \((\d+) veggie\(s\)\)$/.exec(title);
  if (customMatch) {
    return translate("Custom Pizza ({count} veggie(s))").replace(
      "{count}",
      customMatch[1]
    );
  }

  return translate(title);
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
  const { t } = useLocalization();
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
      aria-label={t("Order Summary and Checkout")}
      className="checkout-panel"
      data-reveal
    >
      <h2 style={{ margin: 0 }}>{t("Order Summary")}</h2>

      {!items.length ? (
        <p className="checkout-panel__empty">
          {t(
            "Your order is empty. Build a custom pizza or select a menu item first."
          )}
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
                  <strong>{translateItemTitle(item.title, t)}</strong>
                  <span>
                    {" "}
                    ({formatMoney(item.unitPrice)} {t("each")})
                  </span>
                </div>

                <div className="checkout-panel__qty">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={isSubmitting || item.quantity <= 1}
                    onClick={() =>
                      onQuantityChange(item.id, item.quantity - 1)
                    }
                    aria-label={t("Decrease quantity of {name}").replace(
                      "{name}",
                      t(item.title)
                    )}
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
                    aria-label={t("Increase quantity of {name}").replace(
                      "{name}",
                      t(item.title)
                    )}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={isSubmitting}
                    onClick={() => onRemoveItem(item.id)}
                  >
                    {t("Remove")}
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
          <label htmlFor="delivery-address">{t("Delivery Address")}</label>
          <input
            id="delivery-address"
            type="text"
            value={deliveryAddress}
            onChange={(e) => onDeliveryAddressChange(e.target.value)}
            placeholder={t("Street address, landmark, city")}
            disabled={isSubmitting}
            required
          />
        </div>

        <div className="checkout-panel__total">
          <span>{t("Order Total")}</span>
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
            ? t("Processing Checkout...")
            : t("Pay with Razorpay (Test)")}
        </button>
      </form>
    </section>
  );
};