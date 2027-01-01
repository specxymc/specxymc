# Store documentation

These pages describe only the Store app and its current integration with the separate root-level DatabaseServer. The checkout described here is a local test implementation, not a production payment or Minecraft inventory-delivery system.

- [Store.md](Store.md) — Store frontend responsibilities, routes, state, APIs, configuration, and test/production boundary.
- [Database.md](Database.md) — How the Store connects to the API, the data it needs and sends, the current SQLite test schema, and safe product administration.
- [workflow.md](workflow.md) — Player and gift checks, cart validation, Razorpay order/payment verification, what gets written after purchase, and current fulfillment limits.

Start with the [Store app README](../README.md) for local setup, scripts, and the folder/file map.
