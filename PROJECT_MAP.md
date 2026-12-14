# PROJECT_MAP

Romepharm — B2B parapharmacy supplier ordering demo.

## Architecture

- `client/` — Next.js 14 App Router front end. State managed via React Context (`store.jsx`). The app is DB-only: it reads and writes only real records via the API; there is no mock/localStorage fallback for data.
- `server/` — Express/Mongoose REST API with JWT authentication and full CRUD for all entities. Runs on port 5000. A non-destructive `npm run create-admin` bootstrap guarantees the admin account.

### Backend (server/)

#### Models (Mongoose Schemas)

| Model | File | Key Fields |
|-------|------|------------|
| `User` | `models/User.js` | name (unique), password (bcrypt-hashed), role (admin/client) |
| `Product` | `models/Product.js` | name, detail, category, price, stock, art, discount, maxOrder |
| `Order` | `models/Order.js` | orderNumber (unique, e.g. "#5201"), status, total, delivery, deliveryPrice, lines[], clientId |
| `Notification` | `models/Notification.js` | type, title, message, time, read, userId |
| `SiteSettings` | `models/SiteSettings.js` | phone, email, address, hours, supportHours (singleton) |
| `Client` | `models/Client.js` | clientId (e.g. "PH-00482"), name, zone, phone, encours, status |

- All models include `timestamps: true` and virtual `id` fields (Order returns `orderNumber`, others return `_id`).
- Product `art` is auto-derived from `category` via pre-save hooks.
- User passwords are bcrypt-hashed via pre-save hook and stripped from JSON output.

#### Security

- **JWT Authentication** — `middleware/auth.js` exports `auth` (verifies Bearer token) and `adminOnly` (checks `role === "admin"`).
- **CORS** — Configured via `CLIENT_URL` env var (default `http://localhost:3000`).
- **Password hashing** — bcryptjs with salt rounds = 10.
- **Role-based access** — Admin-only routes: product CRUD, order confirm/cancel/deliver, user management, client management, site settings update.
- **Error handling** — Centralized `middleware/errorHandler.js` catches validation errors, duplicate keys, cast errors, and returns structured JSON.

#### API Routes

| Endpoint | Methods | Auth | Description |
|----------|---------|------|-------------|
| `/api/auth/login` | POST | None | Login, returns JWT |
| `/api/auth/register` | POST | None | Register new user |
| `/api/auth/me` | GET | Required | Current user profile |
| `/api/products` | GET, POST | Required | List/create products (POST: admin) |
| `/api/products/:id` | GET, PUT, DELETE | Required | Get/update/delete product (PUT/DELETE: admin) |
| `/api/products/:id/max-order` | PUT | Admin | Update maxOrder for limited stock |
| `/api/orders` | GET, POST | Required | List/create orders |
| `/api/orders/:id` | GET | Required | Get order detail |
| `/api/orders/:id/confirm` | PUT | Admin | Confirm order + set delivery price |
| `/api/orders/:id/cancel` | PUT | Admin | Cancel order |
| `/api/orders/:id/deliver` | PUT | Admin | Mark order as delivered |
| `/api/notifications` | GET | Required | List the current user's notifications (admin and clients each see their own) |
| `/api/notifications/:id/read` | PUT | Required | Mark notification as read (owner only) |
| `/api/notifications/read-all` | PUT | Required | Mark all the current user's as read |
| `/api/notifications/:id` | DELETE | Required | Delete notification (owner only) |
| `/api/users` | GET, POST | Admin | List/create users |
| `/api/users/:id` | DELETE | Admin | Delete user |
| `/api/site-settings` | GET, PUT | GET: auth, PUT: admin | Read/update site settings |
| `/api/clients` | GET, POST | Admin | List/create clients |
| `/api/clients/:id` | GET, PUT, DELETE | Admin | Get/update/delete client |

#### Admin Bootstrap (no sample data)

There is **no seed of fake/demo data**. The app reads only the real records stored in MongoDB.
The only helper is a non-destructive admin bootstrap that guarantees the admin account exists:

```bash
cd server
cp .env.example .env   # configure MONGO_URI, JWT_SECRET, etc.
npm run create-admin   # creates romadmin/romepharm31admin if it doesn't already exist
npm run dev            # start with nodemon (port 5000)
```

`npm run create-admin` never deletes or touches existing collections (products, clients,
orders, notifications, settings) — it only creates the `romadmin` admin if missing, so the
real database data is left untouched. All other data (products, clients, orders) is managed
through the app's admin pages and stored directly in MongoDB.

#### Running the Server

```bash
cd server
cp .env.example .env   # configure MONGO_URI, JWT_SECRET, etc.
npm run create-admin   # ensure the admin account exists (non-destructive)
npm run dev            # start with nodemon (port 5000)
```

### Data & State Flow

- `client/lib/api.js` — HTTP client utility. Attaches JWT Bearer token from localStorage or sessionStorage (`romepharm-token`). All API calls go through this module.
- `client/components/store.jsx` — `StoreProvider` context. **DB-only**: on mount, reads a stored JWT token and fetches all data from the API; if there is no token (or the token/session is invalid) it calls `logout()`. There is no mock/localStorage fallback for data — the app renders only real records from the API. Cart always stays in localStorage. Exposes the same interface: cart actions, `placeOrder`, `confirmOrder`, product management, `updateSiteSettings(patch)`, `addUser(data)` (accepts a full user object with login + pharmacy fields), `updateUser(id, patch)`, `removeUser(id)`, `login(name, password, remember)` (returns the user on success) plus `currentUser` (JWT-authenticated user object), `apiAvailable`, `hydrated` and `sessionChecked` (true once the stored-token session check completes, so guards can reliably detect "no session" without flashing).
- `client/lib/data.js` — contains only UI constants (categories, availability, sorts, stock labels/classes, category codes/art); no mock data.
- Route groups:
  - `(client)/` — storefront (catalog `/`, `/cart`, `/checkout`, `/orders`, `/profile`, `/contact`, …). Layout wraps children in `StoreProvider`.
  - `(admin)/` — admin back office (`/admin`, `/admin/products`, `/admin/orders`, `/admin/clients`, `/admin/statistics`, `/admin/site`). Layout also wraps children in `StoreProvider`.
  - `(auth)/login` — login page. Layout wraps children in `StoreProvider` so the login form can authenticate against the API.

### Authentication Flow

- The whole app is behind a login. Nothing renders unless a session is present:
  - `client/components/layout/ClientGuard.jsx` wraps the entire `(client)/` storefront (`/`, `/cart`, `/checkout`, `/orders`, `/profile`, `/contact`). It waits for `hydrated` + `sessionChecked` (so a valid stored session isn't flashed to the login page), then redirects to `/login` when there is no `currentUser`.
  - `client/components/admin/AdminGuard.jsx` wraps `(admin)/` and redirects non-admin / absent users to `/login`.
- Users log in with credentials issued by the pharmacy owner (admin) on `/login` (`POST /api/auth/login`). On success the client goes to its dashboard (`/`).
- Admins keep the admin login page hidden: on `/login`, clicking the logo **three times in a row** (within a 1.5 s window) reveals the "Espace fournisseur (admin)" link → `/admin-login`. That page has the flipped layout (form left, branding right) and, on successful admin login, sends the user to `/admin`. `/admin-login` is public (always shows the password form) and is NOT gated by middleware.
- `client/middleware.js` (server-side) enforces this too when `JWT_SECRET` is shared with the server: `/admin/:path*` requires an admin `romepharm_token` cookie (else redirect to `/login`); a logged-in user visiting `/login` is redirected to their dashboard — admins to `/admin`, clients to `/`. Note: the middleware passes through when `JWT_SECRET` is unset (documented dev behavior); the client-side guards still enforce the flow in that case.

### Notifications (per-user)

- Notifications are stored per user: every notification carries a `userId`, and `GET /api/notifications` returns only the current user's own notifications (admin included). Anyone can mark-read, mark-all-read, or delete only their own notifications (`DELETE /api/notifications/:id`, 404 otherwise).
- When a client places an order, a notification is created for that client and one for every admin account ("Nouvelle commande ...").
- UI: the client `(client)/notifications` page and the dropdown (`components/notifications/NotificationDropdown` + `NotificationItem`) show a delete button (trash icon, `deleteNotification` in store). The admin shell (`components/layout/AdminShell`) has the same `NotificationDropdown` in its topbar, so admins can view and delete their own notifications ("Voir toutes" links to the shared `/notifications` page).

### Product Management

- `/admin/products` — "Nouveau produit" and per-row "Modifier" open a modal form: name, detail, category, price, stock, `discount` (Remise %, 0–100, empty = none), `maxOrder` (shown only when stock is "Stock limité"). Save requires a non-empty name and price > 0. The visual style (`art`) is not editable: new products default to `art-blue`, edits preserve the existing value.
- **Discounts** — products may carry `discount` (integer percent). Effective price is computed by `discountedPrice(item)` in `lib/format.js` and applied in: storefront cards/table, cart rows + `cartTotal` (store.jsx), checkout rows and order-detail lines. Cart/order lines snapshot `price` AND `discount` at add/place time; later admin changes don't retroactively alter existing cart items or orders. Setting the field to empty/0 clears the discount (`undefined`, dropped on JSON persist).
- Created/edited products propagate live to the storefront catalog, cart clamping and admin table. Changes persist to MongoDB; there is no localStorage fallback.
- Editable fields are the raw product fields only; `code` / `stockQty` stay derived in `decorateAdminProducts`. Product codes are purely numeric (e.g. `0001`, `0002`).
- Admin table renders compact colored category codes via `CATEGORY_CODES` (data.js) + `.cat-code.*` classes (globals.css): MDT=Médicaments, DCM=Dermocosmétique, BB=Bébé, PPA=Parapharmacie; full name on hover (`title`).
- **Product visuals** are category-consistent: each category maps to a specific gradient color and Lucide icon via `CATEGORY_ART` and `CATEGORY_ICON` (defined in each component). Médicaments → sky gradient + Pill icon, Dermocosmétique → sage gradient + Droplets, Bébé → rose gradient + Baby, Parapharmacie → terracotta gradient + Stethoscope. The `art` field on products is always derived from category. New products created via admin inherit their category's art automatically.

### Stock Rules

- A product is "limited stock" when `stock === "Stock limité"`. It may carry `maxOrder`: maximum order quantity per buyer.
- Admin defines/edits `maxOrder` in `/admin/products` (input enabled only on "Stock limité" rows) via `updateMaxOrder`; changes persist to MongoDB and propagate live to the storefront through the store's `products`.
- Enforcement (all in `store.jsx`): `maxPerBuyer(id)` resolves the cap; `addToCart` clamps, `updateQuantity` clamps, effect normalizes stale items. Catalog steppers cap their local quantity.

### Orders, Delivery & Invoicing

- **Delivery is no longer free.** Checkout offers "Livraison à l'officine" / "Ramassage au dépôt", both priced "À confirmer".
- **Admin confirmation flow** — `/admin/orders` reads live orders: each row links to `/admin/orders/[id]` (full admin detail page). Pending rows show delivery-price input + "Confirmer" → `confirmOrder` → status "Confirmée" + `deliveryPrice`. When API is available, this persists to MongoDB and creates a notification.
- Order objects may carry `deliveryPrice`; buyer order detail and invoice add it when present, otherwise show "À confirmer".
- **Invoice** — `/orders/[id]/facture` renders a printable invoice (brand header "Romepharm", supplier/client blocks, lines with discounted unit prices, subtotal + delivery + TTC). Print via `window.print()` with `@media print` CSS. No payment terms on the invoice footer.
- Order ids are purely numeric prefixed with `#` (e.g. `#5201`). Product codes are also numeric (`0001`, …). Dynamic order pages resolve ids via `decodeURIComponent(params.id)`.

### Site Settings (added 2026-08)

- Admin can edit the contact page information via `/admin/site` — phone, email, address, hours, support hours.
- Settings are stored in the `SiteSettings` MongoDB collection and read by the contact page via `useStore()`.

### User / Client Management (added 2026-08)

- **Clients and Utilisateurs are merged into a single "Clients" page** (`/admin/clients`). Each row = one pharmacy account combining a login (`name`/`password`/`role`) and its pharmacy profile (`pharmacyName`, `phone`, `address`, `zone`, `status`, `encours`).
- Creation modal collects the login credentials first (username + password), then the pharmacy coordinates (raison sociale, téléphone, zone, adresse) and a role.
- The **status is hidden from the main table** and shown only on the per-account detail page `/admin/clients/[id]`.
- Detail page (`/admin/clients/[id]`) shows the full profile, an editable status toggle (Actif/Suspendu/En attente), order history, and a password panel: revealing a password requires a **double confirmation**, and a new password can be set.
- Accounts live in the `User` MongoDB collection. The `User` model carries the pharmacy profile fields; passwords are bcrypt-hashed server-side (stripped from JSON). The admin bootstrap provides the single admin account `romadmin`/`romepharm31admin`; client accounts are created by the admin via `/admin/clients`.
- The login page (`/login`) authenticates against the API (`POST /api/auth/login`) only — there is no local fallback.

### Profile Page

- `/profile` shows account info (id, status, last order), delivery address, and a full order history table with per-order totals and an all-time total TTC.
- Removed: "Commerciale dédiée", NIF, and role description from the profile.

### Buyer Credit Removal

- The monthly allowed credit ("encours autorisé") was removed from the buyer side. Admin clients page still tracks per-pharmacy `encours`.

### Design System (Romepharm identity)

- Palette: deep forest sidebar (`--sidebar`), emerald primary, warm gold accent,
  ivory background. All tokens live in `client/app/globals.css`.
- Typography: **Fraunces** for display/headings (`--app-font-serif`), **Manrope**
  for UI text (`--app-font-sans`), **IBM Plex Mono** for prices/numbers
  (`--app-font-mono`). Fonts are loaded with `next/font/google` in
  `client/app/layout.jsx`.
- Shapes: pill buttons, circular icon buttons/avatars, circular leaf brand mark
  (`components/layout/BrandMark.jsx`), 14–16 px card radii.
- Product visuals use earthy gradients: sky (Médicaments), sage
  (Dermocosmétique), rose (Bébé), terracotta (Parapharmacie). The `art` class
  names are preserved server-side, only their gradients changed.

## Verification

No test framework. Run from `client/`:

```
npm run lint
npm run build   # all routes must prerender without errors
```

Run from `server/`:

```
npm run create-admin  # ensure the admin account exists (non-destructive)
npm run dev           # start API server on port 5000
```

## ORPHANS_AND_PENDING

- `server/models/exampleModel.js`, `server/controllers/exampleController.js`, `server/routes/exampleRoute.js` — pre-existing example files, no longer needed.
- `client/components/products/ProductTable.jsx` — pre-existing component not mounted by any page.
