# Store Checkout Workflow

This page describes the Store browser flow and its API boundary. It does not provide instructions for deploying or administering the API service.

## Components and trust boundaries

```text
Player's browser
  ├── Store React application
  ├── Razorpay Checkout UI
  └── HTTPS requests ──> Store API ──> payment provider

Minecraft inventory delivery: not integrated
```

The browser collects input and renders the experience. The API must be authoritative for identity, product data, prices, limits, payment state, and fulfillment. The payment provider's browser callback is not proof of successful payment.

## 1. Catalogue

1. The app initializes its public runtime origins and mounts React.
2. The catalogue requests `GET /api/items`.
3. The API returns product data; the app renders categories, product cards, and detail views.
4. Product artwork is served as public app assets. A product's `image` value is a public path, not a database binary.

When the API is unavailable, the app displays its loading/error states rather than reading a local database.

## 2. Player, gift, and cart

1. The player enters an IGN and selects Java or Bedrock.
2. Optional gift fields provide a recipient IGN and edition.
3. The cart stores product snapshots and quantities in browser memory.
4. The displayed subtotal is a convenience only and can be modified by the browser.

Java name/skin previews use external public services and are visual only. They do not establish player identity or server membership.

## 3. Pre-checks and order creation

When the player starts checkout, the app:

1. Requests `GET /api/players/verify/:ign` for the purchaser and, for a gift, the recipient.
2. Requests `POST /api/purchase-limits/check/:ign` with each product ID and quantity.
3. Requests `POST /api/payments/orders` with purchaser IGN, edition, optional gift recipient, and item ID/name/price/quantity.
4. Opens Razorpay Checkout with the API's returned order ID, amount, currency, and public key ID.

The pre-check improves the user experience but does not authorize the final purchase. The API must repeat identity, recipient, product, price, availability, quantity, and limit checks while creating the order.

**Current test API limitation:** order creation uses prices submitted by the browser rather than resolving authoritative values from the product catalog. Do not use this implementation for real-money purchases until fixed.

## 4. Payment verification

1. Razorpay Checkout returns the provider order ID, payment ID, and signature to the browser.
2. The app submits those values to `POST /api/payments/verify`.
3. The API verifies the signature and confirms the payment with the provider using server-side credentials.
4. The app navigates to `/order/success` and clears its in-memory cart only after a successful API response.

If the verification request fails or times out, payment status may be uncertain. Do not retry a charge based only on the browser state; reconcile the order with the API/provider first. The app currently has no durable order-history or status-reconciliation screen.

## 5. Purchase records and fulfillment

The test API may record a verified purchase or entitlement, but this app has no integration to issue ranks, keys, currency, claim blocks, or other items to a Minecraft player. A database row is not proof of game delivery.

A production fulfillment design should:

- Bind a verified account to a Minecraft identity.
- Process provider events and fulfillment idempotently.
- Record payment and delivery statuses separately.
- Retry and reconcile failed or ambiguous delivery.
- Expose fulfillment only through an authenticated server-side integration.

The current test API also has a failure window between marking payment paid and writing all purchase records. Production processing must be transactional where possible and have recovery/reconciliation for partial failures.

## Security requirements

- Keep database credentials, API admin tokens, and payment-provider secrets out of the browser bundle and public runtime JSON.
- Enforce authorization and product/price checks in the API; client-side checks are never sufficient.
- Use HTTPS, restricted CORS, rate limits, server-side secret storage, and audit records.
- Verify provider signatures/webhooks and reconcile payment state before retrying uncertain requests.

For request and response details, see the [API contract](Database.md).
