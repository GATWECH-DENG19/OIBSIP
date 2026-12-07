export interface PricedLineInput {
  unitPrice: number;
  quantity: number;
}

export interface PricingStrategy {
  calculateTotal(items: PricedLineInput[]): number;
}

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

function calculateSubtotal(items: PricedLineInput[]): number {
  const raw = items.reduce((sum, item) => {
    if (
      !Number.isFinite(item.unitPrice) ||
      !Number.isFinite(item.quantity) ||
      item.unitPrice < 0 ||
      item.quantity < 0
    ) {
      throw new Error("Invalid pricing line item values.");
    }
    return sum + roundCurrency(item.unitPrice * item.quantity);
  }, 0);

  return roundCurrency(raw);
}

export class StandardPricingStrategy implements PricingStrategy {
  public calculateTotal(items: PricedLineInput[]): number {
    return calculateSubtotal(items);
  }
}

export class PercentageDiscountPricingStrategy implements PricingStrategy {
  private readonly discountRate: number;

  constructor(discountPercent: number) {
    if (!Number.isFinite(discountPercent)) {
      throw new Error("Discount percentage must be a finite number.");
    }
    const clampedPercent = Math.min(100, Math.max(0, discountPercent));
    this.discountRate = clampedPercent / 100;
  }

  public calculateTotal(items: PricedLineInput[]): number {
    const subtotal = calculateSubtotal(items);
    const discounted = subtotal * (1 - this.discountRate);
    return roundCurrency(Math.max(0, discounted));
  }
}