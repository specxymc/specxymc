# Store frontend and backend boundary

## What this app is

`apps/store/` is the SPECXY Store browser client, built with React, TypeScript, Vite, React Router, Zustand, and Tailwind CSS. It renders the storefront and calls the separate root-level `DatabaseServer/` Express API for catalogue, player, purchase-limit, and payment operations.

There is **no Store backend in this directory**. In the current repository, `DatabaseServer/` is a local test server backed by SQL.js/SQLite. A production deployment needs a properly hosted and secured backend; the frontend must never connect directly to a database file or hold database/payment-provider secrets.

## Frontend responsibilities

- Render the landing/store page, product details, cart, checkout, support, legal placeholders, and order/profile placeholder routes.
- Fetch catalogue data from `GET /api/items` and display item name, category, price, description, features, included items, image, badge, and purchase-limit label.
- Keep cart lines and the displayed total in an in-memory Zustand store. Cart contents are not durable across reloads.
- Collect a Minecraft username, edition, and optional gift recipient. Java player-name/skin previews use public third-party services; that preview is not server authentication.
- Call the DatabaseServer to verify recorded players and purchase limits, request a payment order, and submit Razorpay's browser callback values for server verification.
- Display a success route only when the payment verification request returns success, then clear the in-memory cart.

The `authStore` and login/profile pages are test UI state only. The login button accepts a typed name without authenticating it against a service. Registration, order history, and order details are placeholders; the `ProtectedRoute` gate is only a client-side UI check.

## Main routes

| Route | Current purpose |
|---|---|
| `/` | Landing page and catalogue |
| `/store` | Store alias that currently renders the landing page |
| `/product/:productId` | Fetches catalogue items and renders one matching product |
| `/cart` | Cart contents and displayed subtotal |
| `/checkout` | Player/gift fields, checks, and Razorpay test checkout |
| `/order/success`, `/order/failed` | Payment result UI; success copy explicitly says no in-game delivery occurred |
| `/login`, `/register`, `/profile` | Test login, registration placeholder, and test profile |
| `/orders`, `/orders/:orderId` | Protected placeholder pages; no order API is currently wired |
| `/terms`, `/privacy`, `/support` | Legal placeholders and support-policy UI |

`AppRouter.tsx` defines these paths. `StoreLayout` supplies the navbar, cart drawer, scroll bar, toast, and click sound around the route content.

## Catalogue and cart behavior

`features/products/product.service.ts` requests `${databaseServerUrl}/api/items` without caching. `fetchProduct` currently fetches the complete list and searches by ID in the browser. The landing page groups/filter items as `All`, `Ranks`, `Keys`, and `Game Items`; the detail route and product cards use the typed catalogue shape.

The Zustand cart stores the complete product snapshot and quantity in browser memory. Its total is for presentation only. The current checkout submits item IDs, names, prices, and quantities to the test API; as documented in [Database.md](Database.md), the test backend currently trusts the submitted prices when creating an order. This must be corrected before any real-money deployment: prices and item availability must be looked up and validated server-side.

## Checkout API calls

The checkout calls the configured DatabaseServer API:

1. `GET /players/verify/:ign` for the purchaser, and for a non-empty gift recipient.
2. `POST /purchase-limits/check/:ign` with item IDs and quantities.
3. `POST /payments/orders` with purchaser/edition, optional recipient, and cart lines.
4. Opens Razorpay Checkout in the browser using the order response's key ID, amount, currency, and order ID.
5. On Razorpay's handler, `POST /payments/verify` with the Razorpay order ID, payment ID, and signature.

The frontend treats the last API response—not the modal callback alone—as the signal to navigate to `/order/success`. A network interruption can leave payment status uncertain; do not make a new charge attempt until the backend/provider status is reconciled.

## Runtime configuration

At startup `main.tsx` awaits `initializeRuntimeConfig()` before mounting the app. `utils/constants.ts` starts with:

- `VITE_DATABASE_SERVER_URL`, or the local test default `http://127.0.0.1:3001`;
- a local fallback Home origin.

It then tries to load `public/TestRunServerURLs.json`. Valid non-empty `databaseServerUrl` and `homeServerUrl` entries override those defaults. The DatabaseServer origin is combined with `/api` by the caller. The file is public static content; use only public origins in it. A deployed browser cannot reach a developer's `127.0.0.1`; set a reachable HTTPS API origin when deploying.

The Razorpay checkout script is loaded from Razorpay's hosted URL. Checkout uses the `keyId` returned by order creation, with `VITE_RAZORPAY_KEY_ID` as a fallback. Only a public key ID can be exposed in a browser. The Razorpay key secret, admin token, and database connection credentials must remain server-side.

## Test limitations and production boundary

- No standalone backend, server session, real user authentication, or persistent cart exists in this app.
- The database origin is public client configuration; CORS is not an authorization mechanism.
- Test order creation accepts client-supplied prices instead of deriving all order lines from the database.
- A successful test payment writes rows to the test `purchased_items` table. There is no Minecraft plugin/API delivery in this app or in the current DatabaseServer flow.
- Order history, cancellation/reconciliation UX, webhook handling, and production account flows are not implemented here.

Before production, use HTTPS and authenticated server sessions, enforce product and price validation on the backend, lock down CORS/admin authorization, make payment fulfillment idempotent and transactional, add verified webhooks/reconciliation, and connect an authenticated fulfillment service to the game server. Do not treat a frontend success route or a database entitlement row as proof that an in-game inventory was updated.
