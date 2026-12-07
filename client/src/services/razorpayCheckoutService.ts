import { RazorpaySuccessPayload } from "../types/checkout";

const RAZORPAY_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
const PRIMARY_ORANGE_HEX = "#ea580c";

interface RazorpayModalOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessPayload) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open(): void;
}

interface RazorpayConstructor {
  new (options: RazorpayModalOptions): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      resolve(false);
      return;
    }

    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_URL}"]`
    );

    if (existingScript) {
      const onLoad = () => {
        cleanup();
        resolve(Boolean(window.Razorpay));
      };
      const onError = () => {
        cleanup();
        resolve(false);
      };
      const cleanup = () => {
        existingScript.removeEventListener("load", onLoad);
        existingScript.removeEventListener("error", onError);
      };

      existingScript.addEventListener("load", onLoad, { once: true });
      existingScript.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    (document.body ?? document.head).appendChild(script);
  });
}

export interface OpenRazorpayCheckoutInput {
  keyId: string;
  amountInSubunits: number;
  currency: string;
  gatewayOrderId: string;
  customerName?: string;
  customerEmail?: string;
}

export function openRazorpayTestCheckout(
  input: OpenRazorpayCheckoutInput
): Promise<RazorpaySuccessPayload> {
  return new Promise((resolve, reject) => {
    let settled = false;

    const resolveOnce = (payload: RazorpaySuccessPayload) => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(payload);
    };

    const rejectOnce = (error: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      reject(error);
    };

    const RazorpayClass = window.Razorpay;
    if (!RazorpayClass) {
      rejectOnce(new Error("Razorpay checkout SDK is not available."));
      return;
    }

    if (!input.keyId.trim()) {
      rejectOnce(new Error("Razorpay key ID is missing."));
      return;
    }

    if (!input.gatewayOrderId.trim()) {
      rejectOnce(new Error("Gateway order ID is missing."));
      return;
    }

    if (
      !Number.isFinite(input.amountInSubunits) ||
      input.amountInSubunits <= 0
    ) {
      rejectOnce(new Error("Invalid payment amount."));
      return;
    }

    const trimmedName = input.customerName?.trim();
    const trimmedEmail = input.customerEmail?.trim();
    const currency = input.currency?.trim() || "ETB";

    const instance = new RazorpayClass({
      key: input.keyId.trim(),
      amount: Math.round(input.amountInSubunits),
      currency,
      name: "PizzaPulse Delivery",
      description: "Test-Mode Pizza Order Checkout",
      order_id: input.gatewayOrderId.trim(),
      prefill: {
        ...(trimmedName ? { name: trimmedName } : {}),
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
      },
      theme: {
        color: PRIMARY_ORANGE_HEX,
      },
      handler: (response: RazorpaySuccessPayload) => {
        if (
          !response?.razorpay_order_id ||
          !response?.razorpay_payment_id ||
          !response?.razorpay_signature
        ) {
          rejectOnce(new Error("Incomplete payment response from Razorpay."));
          return;
        }
        resolveOnce(response);
      },
      modal: {
        ondismiss: () => {
          rejectOnce(
            new Error("Payment checkout was closed before completion.")
          );
        },
      },
    });

    try {
      instance.open();
    } catch (err) {
      rejectOnce(
        err instanceof Error
          ? err
          : new Error("Failed to open Razorpay checkout modal.")
      );
    }
  });
}