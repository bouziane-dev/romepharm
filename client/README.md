# Romepharm — client

Next.js 14 (App Router) storefront and admin back office for the Romepharm B2B
parapharmacy ordering platform.

## Run

```bash
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:5000
npm install
npm run dev                  # http://localhost:3000
```

The Express API lives in `../server`. Admin login is reached from `/login` by
clicking the logo three times, then the "Espace fournisseur (admin)" link
(bootstrap account: `romadmin` / `romepharm31admin`).

## Layout

- `app/(auth)` — login and admin login
- `app/(client)` — storefront, cart, checkout, orders, invoice, notifications,
  profile, contact
- `app/(admin)` — dashboard, catalogue, orders, clients, statistics, site editor
- `components/` — shared UI, layout shells, product/cart/order widgets, store
- `lib/` — API client, formatting and stats helpers

See the repository root `PROJECT_MAP.md` for the full architecture.
