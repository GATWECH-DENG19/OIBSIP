import React, { useState } from "react";
import { OrderSummaryCheckout } from "../components/OrderSummaryCheckout";
import {
  loadRazorpayCheckoutScript,
  openRazorpayTestCheckout,
} from "../services/razorpayCheckoutService";
import {
  CartSummaryItem,
  CreateOrderApiResponse,
  VerifyPaymentApiResponse,
} from "../types/checkout";
import { useLocalization } from "../localization/LocalizationProvider";

interface CheckoutPageProps {
  apiBaseUrl: string;
  authToken: string | null;
  razorpayKeyId: string;
  customerName?: string;
  customerEmail?: string;
  items: CartSummaryItem[];
  onUpdateQuantity: (itemId: string, nextQuantity: number) => void;
  onRemoveItem: (itemId: string) => void;
  onOrderConfirmed: (orderId: string) => void;
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, "");
}

function resolveCheckoutBaseUrl(apiBaseUrl: string): string {
  const explicit = stripTrailingSlashes(apiBaseUrl.trim());
  if (explicit) {
    return explicit;
  }

  if (typeof import.meta !== "undefined" && import.meta.env) {
    const envUrl =
      (import.meta.env.VITE_API_URL as string | undefined)?.trim() ||
      (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
    if (envUrl) {
      return stripTrailingSlashes(envUrl);
    }
    if (import.meta.env.DEV) {
      return "http://localhost:5000";
    }
  }

  if (typeof window !== "undefined" && window.location?.origin) {
    return stripTrailingSlashes(window.location.origin);
  }

  return "";
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  apiBaseUrl,
  authToken,
  razorpayKeyId,
  customerName,
  customerEmail,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onOrderConfirmed,
}) => {
  const { t } = useLocalization();
  const [deliveryAddress, setDeliveryAddress] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null
  );

  const handlePayNow = async (): Promise<void> => {
    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);
    setConfirmationMessage(null);

    if (!authToken) {
      setErrorMessage(
        t("Please sign in via Login in the top header before placing an order.")
      );
      return;
    }

    if (!deliveryAddress.trim()) {
      setErrorMessage(t("Please enter a valid delivery address."));
      return;
    }

    if (!items.length) {
      setErrorMessage(t("Add at least one pizza to place an order."));
      return;
    }

    if (!razorpayKeyId.trim()) {
      setErrorMessage(
        t("Payment gateway is not configured (missing VITE_RAZORPAY_KEY_ID).")
      );
      return;
    }

    try {
      setIsSubmitting(true);

      const scriptLoaded = await loadRazorpayCheckoutScript();
      if (!scriptLoaded) {
        throw new Error(
          t("Could not load Razorpay checkout script. Check your network connection.")
        );
      }

      const normalizedBase = resolveCheckoutBaseUrl(apiBaseUrl);
      const createResponse = await fetch(`${normalizedBase}/api/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          deliveryAddress: deliveryAddress.trim(),
          items: items.map((item) => ({
            itemType: item.itemType,
            title: item.title,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            ingredientIds: item.ingredientIds,
            ...(item.customSelection
              ? { customSelection: item.customSelection }
              : {}),
          })),
        }),
      });

      const createdOrder = await parseJsonSafe<
        CreateOrderApiResponse & { message?: string }
      >(createResponse);

      if (!createResponse.ok || !createdOrder || !createdOrder.orderId) {
        throw new Error(
          createdOrder?.message ??
            `Failed to initialize order (HTTP ${createResponse.status}).`
        );
      }

      const paymentPayload = await openRazorpayTestCheckout({
        keyId: razorpayKeyId,
        amountInSubunits: createdOrder.amountInSubunits,
        currency: createdOrder.currency,
        gatewayOrderId: createdOrder.gatewayOrderId,
        customerName,
        customerEmail,
      });

      const verifyResponse = await fetch(
        `${normalizedBase}/api/orders/verify-payment`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            orderId: createdOrder.orderId,
            razorpayOrderId: paymentPayload.razorpay_order_id,
            razorpayPaymentId: paymentPayload.razorpay_payment_id,
            razorpaySignature: paymentPayload.razorpay_signature,
          }),
        }
      );

      const verifyResult =
        await parseJsonSafe<VerifyPaymentApiResponse>(verifyResponse);

      if (!verifyResponse.ok || !verifyResult || !verifyResult.verified) {
        throw new Error(
          verifyResult?.message ??
            `Payment verification failed on server (HTTP ${verifyResponse.status}).`
        );
      }

      if (!verifyResult.paymentStatus) {
        throw new Error(
          t("Payment verification response is missing payment status.")
        );
      }

      setDeliveryAddress("");
      setConfirmationMessage(
        t("Order #{id} confirmed! Payment status: {status}.")
          .replace("{id}", createdOrder.orderId.slice(-6).toUpperCase())
          .replace("{status}", t(verifyResult.paymentStatus))
      );
      onOrderConfirmed(createdOrder.orderId);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? t(err.message)
          : t("Checkout could not be completed.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <OrderSummaryCheckout
      items={items}
      deliveryAddress={deliveryAddress}
      onDeliveryAddressChange={setDeliveryAddress}
      onQuantityChange={onUpdateQuantity}
      onRemoveItem={onRemoveItem}
      onPayNow={handlePayNow}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
      confirmationMessage={confirmationMessage}
    />
  );
};
