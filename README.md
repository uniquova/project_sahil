# Carlington Next.js + Shopify Storefront

This project converts the Carlington storefront into a **Next.js 15 App Router** application with built-in **Shopify Storefront & Admin API integration endpoints** and an automatic **local mirror fallback** when no Shopify API key is configured yet.

## 1. Connect Your Shopify Store API Key

1. Copy `.env.example` to `.env.local` (already created in the project root).
2. In your Shopify Admin, go to **Settings -> Apps and sales channels -> Develop apps** and create a custom app with **Storefront API** scopes (`unauthenticated_read_product_listings`, `unauthenticated_read_product_inventory`, `unauthenticated_write_checkouts`, `unauthenticated_read_checkouts`, `unauthenticated_read_content`).
3. Fill in `.env.local`:

```env
SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
SHOPIFY_STOREFRONT_ACCESS_TOKEN=your_storefront_access_token
SHOPIFY_API_VERSION=2025-01

# Optional (for warranty registration / Admin sync & webhooks)
SHOPIFY_ADMIN_ACCESS_TOKEN=
SHOPIFY_WEBHOOK_SECRET=
NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com

# Enforce watches-only catalog & collections filtering (set to false to disable)
SHOPIFY_WATCHES_ONLY=true
```

4. Verify your connection by visiting `GET /api/shopify/status`.
   - When `SHOPIFY_STOREFRONT_ACCESS_TOKEN` is blank, the app runs in `local-mirror` mode using `content/` and `data/`.
   - Once configured, the storefront endpoints automatically switch to live Shopify Storefront GraphQL queries & mutations (including live Shopify `checkoutUrl` redirects).

## 2. Shopify API Integration Endpoints

- `GET /api/shopify/status` — Checks API key configuration and tests live Shopify Storefront connection
- `GET /api/shopify/products` — Lists products (`?limit=50&q=...`)
- `GET /api/shopify/products/[handle]` — Fetches a single product by handle
- `GET /api/shopify/collections` — Lists collections
- `GET /api/shopify/collections/[handle]` — Fetches collection products with `sort_by` and `filter.*` support
- `GET | POST | PATCH | DELETE /api/shopify/cart` — Creates/updates/removes Shopify cart lines & returns `checkoutUrl`
- `GET /api/shopify/search` — Predictive (`?mode=predictive&q=...`) & full product search
- `GET /api/shopify/recommendations` — Product recommendations (`?productId=...&limit=6`)
- `POST /api/shopify/warranty` — Warranty registration endpoint (syncs via Shopify Admin API when `SHOPIFY_ADMIN_ACCESS_TOKEN` is set)
- `POST /api/shopify/webhooks` — Shopify webhook receiver with `X-Shopify-Hmac-Sha256` verification & ISR revalidation

### Theme AJAX Compatibility Routes (`src/middleware.ts`)
- `/cart.js`, `/cart/add.js`, `/cart/update.js`, `/cart/change.js`, `/cart/clear.js`
- `/products/[handle].js`, `/search/suggest`, `/recommendations/products`, `/variants/[id]`, `/?section_id=...`, `/api/pincode`

## 3. Run Locally

```bash
npm install
npm run build
npm run start
```

Open http://127.0.0.1:3000/ in your browser.
