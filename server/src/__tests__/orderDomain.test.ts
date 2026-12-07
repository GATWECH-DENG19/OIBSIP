import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ORDER_STATUSES } from "../constants/orderStatus";
import { assertValidOrderTransition } from "../patterns/orderState";
import {
  PercentageDiscountPricingStrategy,
  StandardPricingStrategy,
} from "../patterns/pricingStrategy";

describe("Order Status State Machine", () => {
  it("allows valid sequential transitions from Received to Delivered", () => {
    assert.doesNotThrow(() =>
      assertValidOrderTransition(
        ORDER_STATUSES.RECEIVED,
        ORDER_STATUSES.IN_KITCHEN
      )
    );
    assert.doesNotThrow(() =>
      assertValidOrderTransition(
        ORDER_STATUSES.IN_KITCHEN,
        ORDER_STATUSES.SENT_TO_DELIVERY
      )
    );
    assert.doesNotThrow(() =>
      assertValidOrderTransition(
        ORDER_STATUSES.SENT_TO_DELIVERY,
        ORDER_STATUSES.DELIVERED
      )
    );
  });

  it("rejects skipping stages or moving backward", () => {
    assert.throws(
      () =>
        assertValidOrderTransition(
          ORDER_STATUSES.RECEIVED,
          ORDER_STATUSES.SENT_TO_DELIVERY
        ),
      /Invalid order status transition/
    );
    assert.throws(
      () =>
        assertValidOrderTransition(
          ORDER_STATUSES.IN_KITCHEN,
          ORDER_STATUSES.RECEIVED
        ),
      /Invalid order status transition/
    );
    assert.throws(
      () =>
        assertValidOrderTransition(
          ORDER_STATUSES.DELIVERED,
          ORDER_STATUSES.IN_KITCHEN
        ),
      /Invalid order status transition/
    );
  });
});

describe("Pricing Strategies", () => {
  const sampleLines = [
    { unitPrice: 10.5, quantity: 2 },
    { unitPrice: 4.25, quantity: 1 },
  ];

  it("calculates exact subtotal with StandardPricingStrategy", () => {
    const strategy = new StandardPricingStrategy();
    assert.equal(strategy.calculateTotal(sampleLines), 25.25);
  });

  it("applies percentage discounts cleanly with PercentageDiscountPricingStrategy", () => {
    const strategy = new PercentageDiscountPricingStrategy(20);
    assert.equal(strategy.calculateTotal(sampleLines), 20.2);
  });

  it("clamps discount percentages below 0% or above 100%", () => {
    const negativeDiscount = new PercentageDiscountPricingStrategy(-15);
    const fullDiscount = new PercentageDiscountPricingStrategy(150);

    assert.equal(negativeDiscount.calculateTotal(sampleLines), 25.25);
    assert.equal(fullDiscount.calculateTotal(sampleLines), 0);
  });
});