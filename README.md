# Romepharm

B2B ordering platform for partner pharmacies and parapharmacies.

- `client/` — Next.js 14 (App Router) storefront + admin back office
- `server/` — Express/Mongoose REST API with JWT authentication

The visual identity uses a botanical apothecary theme: deep forest greens,
warm ivory surfaces, a gold accent, Fraunces display type, Manrope body text
and a leaf brand mark.

## Quick start

```bash
# API
cd server
cp .env.example .env   # set MONGO_URI, JWT_SECRET, CLIENT_URL
npm install
npm run create-admin   # creates romadmin / romepharm31admin if missing
npm run dev            # http://localhost:5000

# Client
cd client
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:5000
npm install
npm run dev                  # http://localhost:3000
```

Admin login is reached from `/login` by clicking the logo three times, then
the "Espace fournisseur (admin)" link. The bootstrap admin account is
`romadmin` / `romepharm31admin`.

See `PROJECT_MAP.md` for the full architecture, routes, data flow and guards.
