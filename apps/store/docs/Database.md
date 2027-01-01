# Store database connection and data contract

## Architecture

The browser Store talks to an HTTP API. It does not open a database connection. In this repository the test API is the separate root-level `DatabaseServer/` Express process, which uses SQL.js with local SQLite files. Those files and that local server are not part of `apps/store/` and are not an appropriate public production database tier.

```text
Store browser (apps/store)
  └── HTTP / JSON ──> DatabaseServer API (local test Express service)
                         ├── Items.sqlite
                         ├── Players.sqlite
                         └── Payments.sqlite
```

The test server listens on `127.0.0.1` by default, so it is reachable only from the same machine. A deployed Store needs an intentionally deployed, reachable HTTPS API service; changing a URL alone does not deploy or secure a database server.

## Connecting the Store

1. Start the local API from the repository root:

   ```powershell
   cd DatabaseServer
   npm install
   npm run db:server
   ```

2. In another terminal, start the Store:

   ```powershell
   cd apps/store
   npm install
   npm run dev
   ```

3. Set the public API origin using `VITE_DATABASE_SERVER_URL` in the Store's local environment, or use `public/TestRunServerURLs.json` for the runtime `databaseServerUrl`. The frontend appends `/api` to the origin at its call sites. Do not include `/api` twice.

4. For a real deployment, provide the browser only with the public HTTPS API origin. Configure server-side database access and credentials on the backend using the backend's deployment environment/secret manager. Never put them in the Store source, `public/`, HTML, or `VITE_*` values.

The DatabaseServer reads its local test `.env.test` if present. Its supported server-side configuration names are `DB_SERVER_PORT`, `DB_ADMIN_TOKEN`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`. The test server also has a built-in local fallback admin token if none is configured; do not rely on that fallback, expose the test admin routes publicly, or reuse a test token in production. Keep actual values outside Git. `.env.example` is a names-only template. Do not copy secrets into this document.

## Data the Store needs from the API

The product listing endpoint is `GET /api/items`. Each item returned to the frontend has this shape:

| Field | Use in Store |
|---|---|
| `id` | Stable catalogue key, product route, and cart/order reference |
| `name`, `category` | Catalogue labels and filtering |
| `price` | Displayed price in the test Store currency (currently INR) |
| `description` | Product detail copy |
| `features`, `includes` | Product card/detail content; the API decodes these JSON columns to arrays |
| `image` | Public asset path, if configured |
| `badge` | Optional product-card marker |
| `purchase_limit` | Display label; authoritative enforcement belongs on the server |

The current UI expects the arrays and required display fields in `product.types.ts`. The API also returns a public Razorpay key ID as part of the order response. The Store does not need or receive SQL credentials, database file paths, admin tokens, or the Razorpay secret.

## Data the Store sends to the API

| Operation | Store sends | Server-side purpose |
|---|---|---|
| Player check | Username/IGN in URL path | Checks the local player record and `server_joined` flag |
| Purchase-limit check | Item IDs and quantities | Checks the player's existing test purchase rows against each item's configured limit |
| Order create | IGN, edition, optional gift recipient, item ID/name/price/quantity | Creates provider order and a local payment/order record |
| Payment verify | Razorpay order ID, payment ID, and signature returned by Checkout | Verifies the payment and records the payment result and purchase entitlements |

Treat every field from the browser as untrusted. In particular, the current test `POST /api/payments/orders` calculates the amount from the `price` submitted by the browser instead of loading the authoritative item and price by ID. The endpoint must be changed to reject unknown/disabled products and derive all prices server-side before it can be used for production payments.

## Current test database records

The DatabaseServer owns three local test databases:

- **Items** — `id`, `name`, `category`, `price`, `description`, JSON `features` and `includes`, `image`, `badge`, and `purchase_limit`.
- **Players** — `ign`, `edition`, `server_joined`, and `created_at`.
- **Purchased items** — `ign`, `item_id`, `quantity`, payment ID, and purchase time. This is a test entitlement/purchase ledger, not the live Minecraft player inventory.
- **Payments** — provider order/payment IDs and signature, purchaser/edition, optional gift recipient, serialized cart snapshot, amount/currency/status, and verification/refund timestamps.

The Store currently calls these read/check/order/verify APIs:

| Method and path | Store use |
|---|---|
| `GET /api/items` | Read catalogue |
| `GET /api/players/verify/:ign` | Check purchaser/recipient against local test player records |
| `POST /api/purchase-limits/check/:ign` | Preflight requested item quantities |
| `POST /api/payments/orders` | Request provider order and local payment record |
| `POST /api/payments/verify` | Verify completed provider payment and write purchase records |

The server also has admin item routes (`GET/POST /api/admin/items`, `PATCH/DELETE /api/admin/items/:id`) protected by a bearer admin token. The generic admin data endpoints can also access the `items` table. These are test routes, not an externally safe administration interface.

## Add or remove catalogue products

Prefer the authenticated DatabaseServer admin API for local database changes:

1. Prepare a unique stable `id`, item `name`, `category`, numeric `price`, `description`, `features` array, optional `includes` array, optional public `image` path and `badge`, and a `purchase_limit` string.
2. Add any artwork to the Store's `public/images/` tree and use a root-relative public path such as `/images/products/example.svg`.
3. With the local DatabaseServer running, use `POST /api/admin/items` to add an item. Send a bearer token held only in trusted local/server environment configuration; never put the token into a browser bundle or checked-in command.
4. Use `PATCH /api/admin/items/:id` to update an existing item. The Store gets new catalogue data on its next fetch/reload.
5. Use `DELETE /api/admin/items/:id` to remove it. Consider the effect on existing cart snapshots and payment/order history before deletion; a production system should normally deactivate/archive a product instead of erasing historical references.

The local DatabaseServer admin page is at `/dbadmin` and includes item management, but its shared-token setup is only suitable for local testing.

`DatabaseServer/scripts/ItemsCatalog.mjs` is a seed/reset script, not a safe incremental editor: it deletes all rows from the items table and inserts its hard-coded catalog. If changing seed data for a disposable local database, edit that script and run `npm run db:update-catalog` from `DatabaseServer/` only after backing up and understanding that it replaces the full table. Do not use it to add one item to a database containing admin-managed/custom rows.

## Data and security boundaries

- The API must own product pricing, quantity bounds, player/gift authorization, purchase-limit checks, and payment state transitions. Browser checks improve UX but cannot authorize a purchase.
- Payment verification must be idempotent and transactional with entitlement creation. The current test implementation has a failure window between marking a payment paid and creating all purchase rows.
- The current app/DatabaseServer do not contact a game server to apply ranks, keys, shards, claim blocks, or other player inventory balances. An authenticated, auditable fulfillment integration is still required.
- Use TLS, a production database with migrations and backups, restricted CORS, real admin identities/roles, server-side secrets, audit logging, provider webhooks, and reconciliation before production.
