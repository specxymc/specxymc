# SPECXY Store app

This directory contains the Store browser application and its app-specific documentation. The application is a React 18, TypeScript, and Vite frontend; it does not contain a standalone Store backend. In the current local test setup, it communicates with the separate, root-level `DatabaseServer/` API.

## Run locally

Prerequisites: Node.js and npm. Start the local DatabaseServer in a separate terminal before testing catalogue or checkout behavior.

```powershell
cd DatabaseServer
npm install
npm run db:server
```

```powershell
cd apps/store
npm install
npm run dev
```

The Vite development server uses port `5173`. Run `npm run build` for the TypeScript/Vite production build and `npm run lint` for ESLint.

The API origin defaults to `http://127.0.0.1:3001` and can be set with `VITE_DATABASE_SERVER_URL`. At startup, the app also attempts to read `public/TestRunServerURLs.json`; its public `databaseServerUrl` and `homeServerUrl` values override the corresponding defaults when valid. These are public browser settings, not secret storage. Razorpay's browser key ID can be supplied as `VITE_RAZORPAY_KEY_ID`; never put a Razorpay secret or database credential in a `VITE_*` setting.

The local checkout UI is explicitly a test flow. The browser sends the cart, player/gift details, and payment response to the DatabaseServer; the server must be treated as the authority for payment verification. See the workflow doc for limitations in the current test implementation, including the absence of live in-game delivery.

## Folder and file guide

Generated `node_modules/`, `dist/`, caches, and TypeScript build metadata are omitted from this guide; they are not source-of-truth files.

```text
apps/store/
├── docs/                         Store-specific integration and workflow docs
│   ├── README.md                 Documentation index and short scope summary
│   ├── Store.md                  Frontend architecture, routes, state, and API use
│   ├── Database.md               Database connection and data contract
│   └── workflow.md               End-to-end purchase and product-admin workflow
├── public/                       Static files copied to the built site
│   ├── assets/                   Fonts, images, and desktop/mobile hero videos
│   ├── icons/                    Reserved location for public icon assets
│   ├── images/                   Product, rank, and crate artwork
│   ├── favicon.ico               Browser favicon
│   ├── favicon.png               PNG favicon
│   ├── manifest.json             Web-app manifest
│   └── TestRunServerURLs.json    Public test runtime origins; never put secrets here
├── .gitignore                    App-level protection for env files and generated output
├── src/
│   ├── components/
│   │   ├── cart/CartDrawer.tsx   Slide-out cart, quantity controls, and subtotal
│   │   ├── layout/Navbar.tsx     Navigation, online count, and cart button
│   │   ├── layout/StoreLayout.tsx Shared page shell, cart drawer, toast, and sound
│   │   ├── product/ProductCard.tsx Catalogue card and product-detail dialog
│   │   └── ui/ScrollProgressBar.tsx Scroll-position progress UI
│   ├── features/products/product.service.ts Reads catalogue items from the API
│   ├── pages/
│   │   ├── AuthPages.tsx         Test login/profile UI and registration placeholder
│   │   ├── CartPage.tsx          Full cart page
│   │   ├── CheckoutPage.tsx      Player/gift inputs and Razorpay test checkout
│   │   ├── HomePage.tsx          Store landing page, player preview, and catalogue
│   │   ├── LegalPages.tsx        Terms/privacy placeholders, support, and 404
│   │   ├── OrderPages.tsx        Payment result and placeholder order-history pages
│   │   ├── ProductPage.tsx       Product detail route
│   │   └── StorePage.tsx         Store route, currently reusing HomePage
│   ├── routes/
│   │   ├── AppRouter.tsx         Route table and page layout wiring
│   │   └── ProtectedRoute.tsx    Client-side test auth gate for profile/orders
│   ├── store/
│   │   ├── authStore.ts          In-memory test user state
│   │   ├── cartStore.ts          In-memory cart, quantities, and displayed total
│   │   └── uiStore.ts            Cart drawer and toast state
│   ├── styles/
│   │   ├── animations.css        Store animation definitions
│   │   └── globals.css           Global styles, Tailwind layers, and theme rules
│   ├── types/
│   │   ├── api.types.ts          Generic API response type
│   │   ├── order.types.ts        Order and order-item frontend types
│   │   ├── payment.types.ts      Test payment frontend type
│   │   ├── product.types.ts      Catalogue item and category types
│   │   └── user.types.ts         Store user/player form type
│   ├── utils/
│   │   ├── constants.ts          API/home origins and runtime config loading
│   │   ├── formatPrice.ts        Store currency formatting
│   │   └── sound.ts              Global UI click sound registration
│   ├── App.tsx                   Scroll/hash behavior and route entry
│   ├── main.tsx                  Runtime config initialization and React mount
│   └── vite-env.d.ts             Vite environment type declarations
├── .env.example                  Safe local environment-variable name template
├── eslint.config.js              ESLint configuration
├── index.html                    Vite HTML entry document
├── package-lock.json             Locked npm dependency graph
├── package.json                  Dependencies and development/build scripts
├── postcss.config.js             PostCSS plugin configuration
├── tailwind.config.js            Tailwind theme and content configuration
├── tsconfig.app.json             TypeScript application compiler settings
├── tsconfig.json                 TypeScript project references
└── vite.config.ts                Vite React plugin and development server settings
```

## Detailed documentation

For details, visit [Store.md](docs/Store.md) for the frontend and backend boundary, [Database.md](docs/Database.md) for database connectivity and data exchanged, and [workflow.md](docs/workflow.md) for validation, payment, entitlement, and product-management flows.

## Before publishing

The root `.gitignore` excludes environment files, dependencies, build output, and the local `DatabaseServer/` directory; it explicitly permits `.env.example` templates. Keep real `.env*` files, API keys, database files, and user/payment data out of commits. Public configuration and `VITE_*` values are shipped to browsers and must never contain secrets. Review `git status --short` and `git check-ignore` before staging.
