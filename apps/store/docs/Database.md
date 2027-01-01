# Store API Contract

The Store is a browser client. It communicates with a separate HTTP API and never connects directly to a database. This page documents the API data and operations used by the frontend; it does not prescribe the API service's database or deployment.

## API origin

The app loads `databaseServerUrl` from `public/TestRunServerURLs.json` or uses the `VITE_DATABASE_SERVER_URL` build-time fallback. It appends `/api` to the configured origin. Configure an origin such as `https://api.example.com`, without a trailing `/api`.

`homeServerUrl` is used only for Home navigation. Both settings are public browser configuration and must not contain credentials or private tokens.

## Catalogue

### `GET /api/items`

Returns the list of products consumed by the catalogue and product detail views. Each product has these fields:

| Field | Store use |
|---|---|
| `id` | Stable product identifier and route/cart key |
| `name`, `category` | Product title and category |
| `price` | Displayed price |
| `description` | Product detail content |
| `features`, `includes` | Product details; expected as arrays |
| `image` | Optional public asset path |
| `badge` | Optional product label |
| `purchase_limit` | Optional display text; enforcement must be performed by the API |

The frontend groups products into `All`, `Ranks`, `Keys`, and `Game Items`. The product detail route currently retrieves the full list and selects a product by `id`.

## Player and purchase checks

### `GET /api/players/verify/:ign`

The Store calls this for the purchaser and, for a gift, the recipient. A successful response currently has the form:

```json
{
  "verified": true,
  "player": {
    "ign": "PLAYER_NAME",
    "edition": "Java",
    "server_joined": 1
  }
}
```

The endpoint's meaning depends on the API's player verification system. A browser-provided IGN or a local test record alone is not proof of identity or live server membership.

### `POST /api/purchase-limits/check/:ign`

Request body:

```json
{
  "items": [
    { "id": "product-id", "quantity": 1 }
  ]
}
```

The response includes an `ok` boolean and may include a user-facing `message`. This is a pre-check for user experience only; the API must repeat authoritative limit checks when creating the order.

## Payment endpoints

### `POST /api/payments/orders`

The current frontend sends:

```json
{
  "ign": "PLAYER_NAME",
  "edition": "Java",
  "giftRecipient": null,
  "items": [
    {
      "id": "product-id",
      "name": "Product name",
      "price": 100,
      "quantity": 1
    }
  ]
}
```

The app expects the API response to contain `orderId`, `amount`, `currency`, and `keyId`. The API's order amount is returned in the payment provider's smallest currency unit; the frontend passes it to Razorpay Checkout.

**Production blocker:** The current test API calculates the order using the `price` values supplied by the browser instead of loading authoritative prices by product ID. Treat all browser fields as untrusted. A production API must validate each product, derive price and availability server-side, validate the purchaser and recipient, and enforce quantities and limits before creating an order.

### `POST /api/payments/verify`

After Razorpay Checkout, the browser sends:

```json
{
  "razorpayOrderId": "provider-order-id",
  "razorpayPaymentId": "provider-payment-id",
  "razorpaySignature": "provider-signature"
}
```

The Store proceeds to the success route only when the API responds successfully with `verified: true`. The browser callback alone is not payment confirmation. The API must verify the signature and provider-side payment/order state using server-side credentials.

## Security and fulfillment boundaries

- API URLs and all frontend environment variables are visible to users; never expose database credentials, admin tokens, or Razorpay secrets in the app.
- Client-side player, recipient, quantity, and purchase-limit checks are not authorization.
- Payment verification and fulfillment must be idempotent and recoverable after network failures.
- The current test flow records a purchase through the API but does not deliver a rank, key, currency, or item to a Minecraft player.
- The API should expose only the public operations needed by the Store. Administration belongs in a separately authenticated trusted interface, not in the Store browser.

See [Store.md](Store.md) for the frontend call flow and [workflow.md](workflow.md) for the end-to-end checkout behavior.
