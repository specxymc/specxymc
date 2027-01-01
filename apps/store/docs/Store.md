# Store Frontend

## Overview

`apps/store/` is the SPECXY Store browser client, built with React, TypeScript, Vite, React Router, Zustand, and Tailwind CSS. It renders the storefront and sends catalogue, player, limit, and payment requests to a separate API service.

The frontend does not contain a backend, durable account system, or direct database connection. Browser state and client-side guards are not security controls.

## Responsibilities

- Render the catalogue, product details, cart, checkout, payment result, and supporting pages.
- Fetch product data and show loading, error, category, and product states.
- Maintain cart lines and the displayed subtotal in an in-memory Zustand store.
- Collect player edition and optional gift information.
- Request player and purchase-limit checks, create a payment order, and submit the payment response for server verification.
- Display success only after a positive API verification response.

The authentication store and account pages are test UI. Login/profile behavior is not backed by a real identity service; registration, order history, and order details are placeholders. Java player/skin imagery uses public third-party endpoints and does not authenticate a player.

## Routes

| Route | Purpose |
|---|---|
| `/` | Store landing page and catalogue |
| `/store` | Store alias that currently renders the landing page |
| `/product/:productId` | Product detail |
| `/cart` | Cart contents and displayed subtotal |
| `/checkout` | Player/gift inputs and Razorpay Checkout |
| `/order/success`, `/order/failed` | Payment result pages |
| `/login`, `/register`, `/profile` | Test account UI and placeholders |
| `/orders`, `/orders/:orderId` | Protected placeholder pages; no order API is wired |
| `/terms`, `/privacy`, `/support` | Legal placeholders and support information |

Routes are defined in `src/routes/AppRouter.tsx`. `StoreLayout` provides the shared navigation, cart drawer, toast, scroll progress, and sound behavior.

## Catalogue and cart

`src/features/products/product.service.ts` fetches the product list from `GET /api/items`. The landing page groups products into All, Ranks, Keys, and Game Items. Product details currently use the fetched list and select an item by ID.

The cart stores product snapshots and quantities in browser memory. Its subtotal is for display only; the API must independently resolve product data, price, availability, and permitted quantities when creating an order.

## Checkout integration

The checkout page currently performs these calls:

1. `GET /api/players/verify/:ign` for the purchaser and, when present, the gift recipient.
2. `POST /api/purchase-limits/check/:ign` with product IDs and quantities.
3. `POST /api/payments/orders` with player details and cart lines.
4. Opens Razorpay Checkout using the returned order information.
5. `POST /api/payments/verify` with the provider order ID, payment ID, and signature.

The app clears its cart and navigates to the success route only after the verification request succeeds. If a request fails after a payment attempt, status may be uncertain; reconcile with the API/provider before retrying.

The current test API accepts browser-submitted item prices and has no live Minecraft fulfillment integration. These are production blockers; see the [API contract](Database.md) and [checkout workflow](workflow.md).

## Runtime configuration

`src/main.tsx` awaits runtime configuration before mounting React. `src/utils/constants.ts`:

1. Starts with the `VITE_DATABASE_SERVER_URL` fallback, or a loopback development fallback.
2. Fetches `/TestRunServerURLs.json` without caching.
3. Uses non-empty `databaseServerUrl` and `homeServerUrl` values from the file when available.
4. Appends `/api` to the configured database origin for API calls.

The JSON file and all `VITE_*` values are public to browser users. Configure only public service origins and a public payment key ID there. Keep database credentials, admin tokens, and payment secrets in the API service. Production browsers must use reachable HTTPS service origins; `localhost` in a deployed browser refers to the visitor's device.

## Production boundary

Before production use, the separate API must provide authenticated player identity, recipient authorization, server-owned prices and availability, authoritative purchase-limit enforcement, secure provider verification, idempotent payment/fulfillment processing, and reconciliation for uncertain outcomes. A successful Store result page or API purchase record is not proof of in-game delivery.
