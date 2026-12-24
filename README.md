# SPECXYMC — STORE DEVELOPER FOLDER STRUCTURE & DEVELOPMENT GUIDELINES

Hey! We are building the Store application for the SPECXYMC Minecraft server as part of a shared monorepo.

**Your responsibility:** Develop the complete Store frontend inside `apps/store/`.

Follow the folder structure and naming conventions below. Do not create a separate repository. Do not modify other developers' applications or the central backend without coordination.

## 1. Technology Stack

- React.js
- Vite
- TypeScript
- Tailwind CSS
- React Router DOM
- Axios (API requests)
- Zustand or Context API (state management)
- React Hook Form (forms)
- Zod (validation)
- Lucide React (icons)

## 2. Complete Store Folder Structure

```text
specxymc/
│
├── apps/
│   │
│   └── store/
│       │
│       ├── public/
│       │   ├── images/
│       │   │   ├── logo.png
│       │   │   ├── banners/
│       │   │   ├── ranks/
│       │   │   ├── crates/
│       │   │   ├── cosmetics/
│       │   │   └── products/
│       │   │
│       │   ├── icons/
│       │   ├── favicon.ico
│       │   └── manifest.json
│       │
│       ├── src/
│       │   │
│       │   ├── assets/
│       │   │   ├── images/
│       │   │   ├── icons/
│       │   │   └── fonts/
│       │   │
│       │   ├── components/
│       │   │   ├── common/
│       │   │   │   ├── Button.tsx
│       │   │   │   ├── Input.tsx
│       │   │   │   ├── Modal.tsx
│       │   │   │   ├── Loader.tsx
│       │   │   │   ├── Skeleton.tsx
│       │   │   │   ├── Tooltip.tsx
│       │   │   │   └── ErrorMessage.tsx
│       │   │   │
│       │   │   ├── layout/
│       │   │   │   ├── Navbar.tsx
│       │   │   │   ├── Footer.tsx
│       │   │   │   ├── Sidebar.tsx
│       │   │   │   ├── MobileMenu.tsx
│       │   │   │   └── StoreLayout.tsx
│       │   │   │
│       │   │   ├── product/
│       │   │   │   ├── ProductCard.tsx
│       │   │   │   ├── ProductGrid.tsx
│       │   │   │   ├── ProductDetails.tsx
│       │   │   │   ├── ProductFilters.tsx
│       │   │   │   └── ProductSearch.tsx
│       │   │   │
│       │   │   ├── cart/
│       │   │   │   ├── CartItem.tsx
│       │   │   │   ├── CartSummary.tsx
│       │   │   │   └── CartDrawer.tsx
│       │   │   │
│       │   │   └── payment/
│       │       ├── PaymentMethod.tsx
│       │       ├── PaymentStatus.tsx
│       │       └── CheckoutSummary.tsx
│       │
│       ├── features/
│       │   ├── auth/
│       │   │   ├── LoginForm.tsx
│       │   │   ├── RegisterForm.tsx
│       │   │   └── auth.service.ts
│       │   │
│       │   ├── products/
│       │   │   ├── product.service.ts
│       │   │   ├── product.types.ts
│       │   │   └── product.utils.ts
│       │   │
│       │   ├── cart/
│       │   │   ├── cart.store.ts
│       │   │   ├── cart.service.ts
│       │   │   └── cart.types.ts
│       │   │
│       │   ├── checkout/
│       │   │   ├── CheckoutForm.tsx
│       │   │   ├── checkout.service.ts
│       │   │   └── checkout.types.ts
│       │   │
│       │   ├── orders/
│       │   │   ├── OrderCard.tsx
│       │   │   ├── OrderDetails.tsx
│       │   │   ├── order.service.ts
│       │   │   └── order.types.ts
│       │   │
│       │   └── minecraft/
│       │       ├── MinecraftUsername.tsx
│       │       ├── MinecraftUUID.tsx
│       │       └── minecraft.service.ts
│       │
│       ├── pages/
│       │   ├── HomePage.tsx
│       │   ├── StorePage.tsx
│       │   ├── ProductPage.tsx
│       │   ├── CartPage.tsx
│       │   ├── CheckoutPage.tsx
│       │   ├── OrderSuccessPage.tsx
│       │   ├── OrderFailedPage.tsx
│       │   ├── MyOrdersPage.tsx
│       │   ├── OrderDetailsPage.tsx
│       │   ├── LoginPage.tsx
│       │   ├── RegisterPage.tsx
│       │   ├── ProfilePage.tsx
│       │   ├── TermsPage.tsx
│       │   ├── PrivacyPage.tsx
│       │   └── NotFoundPage.tsx
│       │
│       ├── routes/
│       │   ├── AppRouter.tsx
│       │   ├── ProtectedRoute.tsx
│       │   └── routePaths.ts
│       │
│       ├── hooks/
│       │   ├── useAuth.ts
│       │   ├── useCart.ts
│       │   ├── useProducts.ts
│       │   └── useDebounce.ts
│       │
│       ├── services/
│       │   ├── api.ts
│       │   ├── auth.api.ts
│       │   ├── product.api.ts
│       │   ├── order.api.ts
│       │   └── payment.api.ts
│       │
│       ├── store/
│       │   ├── authStore.ts
│       │   ├── cartStore.ts
│       │   └── uiStore.ts
│       │
│       ├── types/
│       │   ├── user.types.ts
│       │   ├── product.types.ts
│       │   ├── order.types.ts
│       │   ├── payment.types.ts
│       │   └── api.types.ts
│       │
│       ├── utils/
│       │   ├── formatPrice.ts
│       │   ├── formatDate.ts
│       │   ├── validators.ts
│       │   └── constants.ts
│       │
│       ├── styles/
│       │   ├── globals.css
│       │   └── animations.css
│       │
│       ├── App.tsx
│       ├── main.tsx
│       ├── vite-env.d.ts
│       ├── index.html
│       ├── package.json
│       ├── tsconfig.json
│       ├── tsconfig.app.json
│       ├── vite.config.ts
│       ├── postcss.config.js
│       ├── eslint.config.js
│       └── .env.example
│
├── backend/
│   └── (Central API — maintained separately)
│
├── packages/
│   └── (Shared components, types and utilities)
│
└── README.md
```

## 3. Folder and File Descriptions

### A. `public/`
Contains static files that can be accessed directly by the browser.

- `images/`: Store banners, Minecraft ranks, crates, cosmetics and product images.
- `icons/`: Static icons.
- `favicon.ico`: Store website favicon.
- `manifest.json`: PWA metadata if PWA support is implemented.

### B. `src/assets/`
Contains assets imported directly into React components.

- `images/`: Imported images.
- `icons/`: SVG or other icon assets.
- `fonts/`: Custom fonts.

### C. `src/components/`
Contains reusable UI components.

- `common/`: Buttons, inputs, modals, loaders and reusable UI elements.
- `layout/`: Navbar, footer, sidebar and main store layout.
- `product/`: Product cards, product grids, filters and product details.
- `cart/`: Cart item, cart summary and cart drawer.
- `payment/`: Payment method selection, payment status and checkout summary.

### D. `src/features/`
Contains business logic grouped by feature.

- `auth/`: Login, registration and authentication-related logic.
- `products/`: Product fetching, product types and product utilities.
- `cart/`: Cart state and cart-related operations.
- `checkout/`: Checkout form and checkout API logic.
- `orders/`: Order history, order details and order services.
- `minecraft/`: Minecraft username and UUID validation/integration.

### E. `src/pages/`
Each file represents a complete website page.

- `HomePage.tsx`: Store landing page.
- `StorePage.tsx`: Main product listing.
- `ProductPage.tsx`: Individual product details.
- `CartPage.tsx`: Shopping cart.
- `CheckoutPage.tsx`: Checkout process.
- `OrderSuccessPage.tsx`: Successful order page.
- `OrderFailedPage.tsx`: Failed payment page.
- `MyOrdersPage.tsx`: User order history.
- `OrderDetailsPage.tsx`: Individual order information.
- `LoginPage.tsx` and `RegisterPage.tsx`: Authentication pages.
- `ProfilePage.tsx`: User profile.
- `TermsPage.tsx` and `PrivacyPage.tsx`: Legal information.
- `NotFoundPage.tsx`: 404 page.

### F. `src/routes/`
Contains application routing.

- `AppRouter.tsx`: All frontend routes.
- `ProtectedRoute.tsx`: Restricts pages that require authentication.
- `routePaths.ts`: Central route definitions.

### G. `src/hooks/`
Contains reusable React hooks.

- `useAuth.ts`: Authentication state.
- `useCart.ts`: Cart operations.
- `useProducts.ts`: Product data.
- `useDebounce.ts`: Search input optimization.

### H. `src/services/`
Contains API communication logic.

- `api.ts`: Central Axios instance and API configuration.
- `auth.api.ts`: Authentication API requests.
- `product.api.ts`: Product API requests.
- `order.api.ts`: Order API requests.
- `payment.api.ts`: Payment API requests.

### I. `src/store/`
Contains global frontend state.

- `authStore.ts`: User authentication state.
- `cartStore.ts`: Shopping cart state.
- `uiStore.ts`: UI state such as modals and drawers.

### J. `src/types/`
Contains TypeScript interfaces and types.

- `user.types.ts`: User data types.
- `product.types.ts`: Product data types.
- `order.types.ts`: Order data types.
- `payment.types.ts`: Payment data types.
- `api.types.ts`: API response types.

### K. `src/utils/`
Contains helper functions.

- `formatPrice.ts`: Currency formatting.
- `formatDate.ts`: Date formatting.
- `validators.ts`: Input validation helpers.
- `constants.ts`: Store constants.

### L. `src/styles/`
Contains global styling and animations.

- `globals.css`: Global styles and Tailwind directives.
- `animations.css`: Reusable animations.

## 4. Required Store Features

The Store should be designed as a complete Minecraft server web store.

**Core features:**

1. Modern responsive landing page.
2. Minecraft Java and Bedrock support information.
3. Minecraft username entry and validation.
4. Product categories:
   - Ranks
   - Crates
   - Keys
   - Cosmetics
   - Bundles
   - Special Offers
5. Product listing and product details.
6. Search, filtering and sorting.
7. Shopping cart.
8. User registration and login.
9. User profile.
10. Order history and order details.
11. Secure checkout.
12. Razorpay payment integration through the central backend.
13. Payment success and failure handling.
14. Mobile-friendly design.
15. Loading, empty and error states.
16. Clear terms, privacy and refund information.

## 5. API and Backend Integration Rules

The Store frontend must communicate with the central backend.

**Backend base URL:**

```env
VITE_API_URL=https://api.specxy.net/api
```

Use `.env.example` to document environment variables. Never commit real API keys, secrets, passwords or private credentials.

Important:

- Do not create another independent backend for the Store.
- Do not connect directly to MongoDB from the frontend.
- Do not put Razorpay secret keys in frontend code.
- Payment creation and payment verification must happen on the backend.
- Product prices and order totals must be validated by the backend.
- Never trust the price or payment status supplied by the browser.
- Coordinate API endpoints and data formats with the backend developer.

## 6. Coding and Git Rules

Work only inside:

```text
apps/store/
```

Branch naming:

```text
feature/store
```

Use meaningful component and file names.

Use TypeScript instead of plain JavaScript.

Keep components reusable and avoid putting the entire application inside `App.tsx`.

Before committing:

```bash
npm run build
git status
```

Commit message examples:

```text
feat(store): add product listing
feat(store): implement shopping cart
feat(store): add checkout page
fix(store): resolve cart calculation issue
style(store): improve responsive layout
```

Push your changes to your assigned branch and create a Pull Request. Do not push directly to `main`.

## 7. Important Team Rules

1. This is a shared monorepo. Do not create a separate Store repository.
2. Do not modify `apps/home`, `apps/admin` or `apps/support`.
3. Do not modify the central `backend/` without discussing it with the backend developer.
4. Do not change root configuration files without approval.
5. Reuse shared packages from `packages/` when available.
6. Coordinate API requirements with the backend developer.
7. Keep your branch updated with the integration branch.
8. All code must go through Pull Request review.
9. Do not commit `.env` files or credentials.
10. Keep the Store compatible with the shared SPECXYMC authentication and API architecture.

**Final goal:** Build a professional, secure, responsive and fully functional Minecraft Store at:

https://store.specxy.net

Follow this structure as the starting architecture. You may add new files or subfolders when required, but maintain the same organization and coordinate major structural changes with the project owner.
