import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ORDER_STATUSES } from "../constants/orderStatus";
import {
  assertValidOrderTransition,
  canTransitionOrderStatus,
} from "../patterns/orderState";
import {
  OrderLinePricingInput,
  PercentageDiscountPricingStrategy,
  StandardPricingStrategy,
} from "../patterns/pricingStrategy";

describe("Order Status State Machine", () => {
  it("allows valid sequential transitions from Order Received to Delivered", () => {
    assert.equal(
      canTransitionOrderStatus(
        ORDER_STATUSES.ORDER_RECEIVED,
        ORDER_STATUSES.IN_KITCHEN
      ),
      true
    );
    assert.equal(
      canTransitionOrderStatus(
        ORDER_STATUSES.IN_KITCHEN,
        ORDER_STATUSES.SENT_TO_DELIVERY
      ),
      true
    );
    assert.equal(
      canTransitionOrderStatus(
        ORDER_STATUSES.SENT_TO_DELIVERY,
        ORDER_STATUSES.DELIVERED
      ),
      true
    );
  });

  it("rejects skipping stages, moving backward, or transitioning out of Delivered", () => {
    assert.equal(
      canTransitionOrderStatus(
        ORDER_STATUSES.ORDER_RECEIVED,
        ORDER_STATUSES.SENT_TO_DELIVERY
      ),
      false
    );
    assert.equal(
      canTransitionOrderStatus(
        ORDER_STATUSES.IN_KITCHEN,
        ORDER_STATUSES.ORDER_RECEIVED
      ),
      false
    );
    assert.equal(
      canTransitionOrderStatus(
        ORDER_STATUSES.DELIVERED,
        ORDER_STATUSES.IN_KITCHEN
      ),
      false
    );
    assert.equal(
      canTransitionOrderStatus(
        ORDER_STATUSES.DELIVERED,
        ORDER_STATUSES.DELIVERED
      ),
      false
    );

    assert.throws(
      () =>
        assertValidOrderTransition(
          ORDER_STATUSES.ORDER_RECEIVED,
          ORDER_STATUSES.DELIVERED
        ),
      /Invalid order status transition/
    );
  });
});

describe("Pricing Strategies", () => {
  const sampleLines: OrderLinePricingInput[] = [
    { unitPrice: 10.5, quantity: 2 },
    { unitPrice: 4.25, quantity: 1 },
  ];

  it("calculates exact subtotal with StandardPricingStrategy", () => {
    const strategy = new StandardPricingStrategy();
    assert.equal(strategy.calculateTotal(sampleLines), 25.25);
    assert.equal(strategy.calculateTotal([]), 0);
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