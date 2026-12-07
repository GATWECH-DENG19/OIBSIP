# PizzaPulse — Level 3 Full-Stack Pizza Delivery & Inventory Platform

A full-stack pizza ordering, real-time order tracking, inventory management, and automated low-stock alert application built for the **Oasis Infobyte (OIBSIP) Web Development & Designing Internship (Level 3)**.

## Tech Stack
- **Frontend:** React, Vite, TypeScript
- **Backend:** Node.js, Express, TypeScript, `ws` (WebSockets), `node-cron`, `nodemailer`, `bcryptjs`, `jsonwebtoken`, `razorpay`
- **Database:** MongoDB with Mongoose

## Architecture & Design Patterns
To keep the codebase modular, testable, and easy to extend across both customer and administrator workflows:
- **Builder & Memento:** `CustomPizzaBuilder` constructs base, sauce, cheese, and vegetable selections step by step while `PizzaDraftMemento` snapshots and restores drafts.
- **Prototype:** Preset pizza templates clone ingredient selections without mutating base menu definitions.
- **State:** Order lifecycle transitions (`Order Received` -> `In Kitchen` -> `Sent to Delivery` -> `Delivered`) are enforced by state objects so invalid status jumps are rejected.
- **Strategy:** Swappable pricing rules (`StandardPricingStrategy`, `PercentageDiscountPricingStrategy`) isolate total calculation from order creation.
- **Adapter:** `RazorpayTestAdapter` encapsulates test-mode order creation and HMAC-SHA256 payment signature verification.
- **Facade & Chain of Responsibility:** `OrderPlacementFacade` runs input and stock checks, computes totals, atomically decrements inventory, creates the order, and initializes Razorpay checkout.
- **Command:** `SetInventoryStockCommand` and `AdvanceOrderStatusCommand` encapsulate stock updates and order status transitions.
- **Observer & Singleton:** `domainEventBus` (`EventEmitter`) decouples order/status events from `OrderStatusHub` WebSocket broadcasts.
- **Bridge:** `LowStockAlertChannel` (`EmailLowStockChannel` and `ConsoleLowStockChannel`) decouples the `node-cron` low-stock scheduler from delivery transport.

## Project Structure
```text
OIBSIP/WebDev-L3-PizzaDeliveryApp/
├── README.md
├── client/
│   └── src/
│       ├── components/
│       ├── hooks/
│       ├── pages/
│       ├── patterns/
│       ├── services/
│       └── types/
└── server/
    └── src/
        ├── adapters/
        ├── channels/
        ├── commands/
        ├── config/
        ├── constants/
        ├── controllers/
        ├── events/
        ├── jobs/
        ├── middleware/
        ├── models/
        ├── patterns/
        ├── realtime/
        ├── repositories/
        ├── routes/
        ├── seed/
        ├── services/
        └── server.ts