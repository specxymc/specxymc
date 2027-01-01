# Store, database, Razorpay, and player fulfillment workflow

## Components and trust boundaries

```text
Player's browser
  ├── Store React app
  ├── Razorpay Checkout (provider UI)
  └── HTTP requests ──> DatabaseServer API ──> SQLite test files
                                 └───────────> Razorpay server API

Minecraft server/player inventory: no integration is currently wired
```

The Store browser collects input and displays UI. It is not authoritative for identity, prices, purchase limits, payment status, or fulfillment. Razorpay handles payment UI/provider processing; the DatabaseServer creates orders and verifies payment responses. Current SQLite `purchased_items` rows are not a live game inventory update.

## 1. Load and display the catalogue

1. Store startup loads public runtime origins and then mounts React.
2. `HomePage` calls `GET /api/items` through `product.service.ts`.
3. DatabaseServer reads item rows and returns catalogue objects; the frontend renders loading, error, categories, and product cards.
4. Cards and product details show API-provided content and a client-side cart action.

Catalogue assets are static Store files in `public/images/` and `public/assets/`. The `image` value in the item record is a public path, not a database binary.

## 2. Select player, gift recipient, and cart

1. The player enters a username and selects Java or Bedrock. Java name/skin lookup is a visual convenience via external public services; it does not establish server membership or identity.
2. Optional gift fields collect a recipient IGN and edition.
3. Cart product snapshots and quantities live in the browser's in-memory Zustand store. The UI total is display-only and can be changed by a client.

The test DatabaseServer later checks a player record and its `server_joined` flag. That local test flag should not be treated as cryptographic proof of a real player's identity or a live server join.

## 3. Pre-checks and order creation

When Pay is selected, the current browser flow:

1. Requires a non-empty username/cart and an online browser.
2. Calls `GET /api/players/verify/:ign` for the purchaser and, when provided, the gift recipient.
3. Calls `POST /api/purchase-limits/check/:ign` with each item ID and quantity. For a gift, the browser checks against the recipient.
4. Calls `POST /api/payments/orders` with purchaser IGN, edition, optional gift recipient, and each cart item's ID, name, **browser-provided price**, and quantity.
5. The test server checks the purchaser's local `server_joined` record, cart presence, quantity range, and limit status; it totals the submitted prices, asks Razorpay to create an INR order, and stores the order/payment snapshot.

Important current test limitations:

- The order endpoint does not load products/prices from the Items database. A modified browser can submit a different price; do not use this API for real payments until it derives prices from the DB and rejects unknown items.
- Recipient verification is done by the browser before order creation, but the order route itself does not independently verify the recipient.
- The purchase-limit code parses a limited set of text formats; every product's limit must be checked against the exact supported server rules.

## 4. Razorpay Checkout and verification

1. The Store loads the hosted Razorpay Checkout script and opens it with the server-created order ID, amount, currency, and public key ID.
2. Razorpay Checkout returns the order ID, payment ID, and signature to the browser callback.
3. The Store sends those values to `POST /api/payments/verify`. It must not decide payment success based only on a callback or a closed modal.
4. The test DatabaseServer looks up the local order, verifies the HMAC signature with its server-side secret, fetches payment information from Razorpay, and checks order ID, amount, currency, and captured status.
5. On a successful verification response, the browser clears the in-memory cart and navigates to the success page. On an error it displays an error; if the request times out, status can be ambiguous and must be reconciled before another payment attempt.

Only the public Razorpay key ID belongs in browser settings. Database credentials, admin token, and Razorpay secret remain on the backend. The test app does not currently wire a webhook or a durable status-reconciliation screen/job.

## 5. What the current “inventory update” actually does

After provider verification, the current DatabaseServer:

1. Updates the local payment row to `paid`.
2. Selects `gift_recipient` when present, otherwise the purchaser IGN.
3. Requires that target to have a local player row with `server_joined = 1`.
4. Inserts one `purchased_items` row per order line with target IGN, item ID, quantity, payment ID, and timestamp. The special `claim-land-block` item is recorded as `quantity * 1000`.

This is a purchase/entitlement ledger in the test Players database. It **does not** give the player a rank/key, add shards/claim blocks to a Minecraft account balance, or update an actual player inventory. There is no player-browser-to-store inventory protocol in this repository. A production fulfillment path still needs an authenticated server/plugin API or queue consumer, safe player identity binding, idempotency by payment/order, delivery retry/reconciliation, and durable success/failure status.

There is also a correctness gap in the current test order: the payment is marked `paid` before recipient validation and entitlement inserts. If the recipient is invalid or a write fails, the provider can have captured money while there is no corresponding entitlement; the endpoint is not a transaction. The payment's already-paid retry path can return success without repairing missing rows. Production must validate all targets before capture/fulfillment, make payment state and fulfillment writes atomic/idempotent where possible, and reconcile provider state.

## 6. Purchase limits

The test API checks a product's configured `purchase_limit` against the player's existing `purchased_items` rows for a calendar month or Monday-based week where the limit string is recognized. It also has item-specific units for `claim-land-block`. Limits are checked in the preflight request and again when creating the order; the final check must be performed server-side using authoritative item configuration and the true delivery target.

Do not use the frontend label, frontend total, or client-preflight result as the final authorization decision.

## 7. Add or remove a product from the items database

For a local test instance:

1. Start the DatabaseServer and open its `/dbadmin` page, or call its protected admin item API from a trusted local/admin environment.
2. To add, send `POST /api/admin/items` with a unique ID, name, category, numeric price, description, feature/include arrays, optional image/badge, and purchase-limit text.
3. To edit, send `PATCH /api/admin/items/:id` with only the fields to change.
4. To remove, send `DELETE /api/admin/items/:id`. Before removing a historical item, consider existing payment and purchase references; production should generally archive/disable items instead.
5. Add artwork under `apps/store/public/images/` if needed and set the item's `image` to its public path. Reload the Store to fetch the changed catalogue.

These admin routes require a bearer admin token on the server. Keep that token out of the browser and source control. The `ItemsCatalog.mjs` seed command replaces the entire item table with the script's hard-coded list; it is not an incremental add/remove operation. See [Database.md](Database.md) for the schema and endpoint details.

## Production checklist

- Deploy a reachable HTTPS API, not a publicly exposed local test server.
- Validate authenticated player identity and recipient authorization server-side.
- Load product prices/status from the database and enforce quantity/limits on the backend.
- Use trusted admin roles, strict CORS, rate limits, secure secret storage, and audit records.
- Verify Razorpay responses and signed webhooks; make orders, payment state, and fulfillment idempotent and reconcile ambiguous outcomes.
- Connect to the game server through an authenticated, retryable fulfillment mechanism and record delivery status separately from payment status.
- Back up/migrate the production database and define handling for refunds, chargebacks, duplicate events, and failed delivery.
- Keep local `.env*` files, database/user/payment data, and secrets out of the app repository.
