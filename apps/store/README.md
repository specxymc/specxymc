# SPECXY Store

The SPECXY Store is a React, TypeScript, and Vite browser application for browsing Minecraft server products and starting a checkout flow. It is scoped to the Store frontend; the API service, database, and game-server fulfillment systems are separate services.

## Features

- Product catalogue, category navigation, and product details.
- Cart and checkout interfaces with player and optional gift-recipient fields.
- Runtime configuration for the public API and Home application origins.
- Razorpay Checkout integration with payment verification delegated to the API.
- Responsive layouts, public product artwork, and application navigation.

Account, profile, and order-history screens are currently test UI/placeholders. A successful payment response records a test purchase through the API; this app does not deliver products to a live Minecraft inventory.

## Development

Requirements: Node.js and npm. Configure the public API origin for the environment before testing features that need catalogue or checkout data.

```powershell
cd apps/store
npm install
npm run dev
```

The Vite development server is available at `http://localhost:5173` by default. The application expects a separate API service implementing the [API contract](docs/Database.md); this repository directory does not provide or start that service.

## Configuration

The app reads public runtime origins from `public/TestRunServerURLs.json`:

```json
{
  "databaseServerUrl": "https://api.example.com",
  "homeServerUrl": "https://www.example.com"
}
```

Replace the example origins with the public origins for the target environment. The Store appends `/api` to `databaseServerUrl`; do not include `/api` in the configured origin. These values are fetched by the browser and must not contain credentials, private admin tokens, or payment-provider secrets.

Build-time browser settings may also be supplied with `VITE_DATABASE_SERVER_URL` and `VITE_RAZORPAY_KEY_ID`. Every `VITE_*` value is public once bundled. The Razorpay secret and database credentials belong only in the API service.

## Available scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Run TypeScript project builds and create the Vite test-mode bundle |
| `npm run lint` | Run ESLint |
| `npm run preview:test` | Preview the test-mode bundle |
| `npm run preview` | Preview a Vite build |

## Source layout

```text
apps/store/
├── docs/             Store architecture, API contract, and workflow guides
├── public/           Static assets and public runtime URL configuration
└── src/
    ├── components/   Shared layout, product, cart, and UI components
    ├── features/     Product API service and feature logic
    ├── pages/        Store, cart, checkout, account, and result pages
    ├── routes/       Client-side route definitions and UI guards
    ├── store/        Zustand cart, user, and UI state
    ├── styles/       Global and animation styles
    ├── types/        Frontend API, product, order, payment, and user types
    └── utils/        Runtime configuration and shared browser utilities
```

## Documentation

- [Documentation index](docs/README.md)
- [Frontend architecture and boundaries](docs/Store.md)
- [API contract and data requirements](docs/Database.md)
- [Checkout and payment workflow](docs/workflow.md)

## Production considerations

The API must independently authenticate players, authorize recipients, enforce product availability and prices, validate purchase limits, verify provider payments, and safely process fulfillment. Browser state and client-side checks are not authoritative. The current test API accepts browser-submitted prices and does not deliver items in-game; resolve these limitations before handling production payments.
