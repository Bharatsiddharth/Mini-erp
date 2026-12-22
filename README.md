# Shree Traders: Orders, Stock and Invoices

A MERN web app for a small wholesale business in Madhya Pradesh. It replaces the Excel sheets with customers, products, sales orders, a stock ledger, GST invoices and a dashboard, with Admin and Sales User roles.

**Stack:** Node.js, Express, MongoDB Atlas (Mongoose transactions), Joi, JWT / React 18, Vite, React Router, TanStack React Query, Axios.

## Features

| Module | What is built |
|---|---|
| Login and roles | JWT login. Admin and Sales User. Roles are enforced in the API (401 without a token, 403 for the wrong role) and mirrored in the UI. |
| Customers | CRUD, GSTIN validation (15 chars, format, first two digits must match the chosen state), search by name or phone, server-side pagination. |
| Products | CRUD, unique SKU, unit, price, GST rate (0/5/12/18/28), opening stock, reorder level. Current stock is read-only and rejected by the API if sent. |
| Sales orders | Multi-line orders with server-searchable customer/product pickers, per-line and grand totals, CGST+SGST (customer in Madhya Pradesh) or IGST (other states), numbering `SO-2026-0001`, and Draft, Confirmed, Invoiced, or Cancelled status flow. |
| Inventory | Stock ledger (OPENING, SALE, REVERSAL) with product, in/out, reference, user, timestamp and a running balance per product. |
| Invoice | Generated from a confirmed order, numbered `INV-2026-0001`, printable page with seller/buyer, tax breakup and amount in words. Save as PDF via the browser print dialog. |
| Dashboard | Sales this month, orders by status, top 5 products by quantity, low-stock list. |
| Bonus done | Excel export of orders, audit log (per order and an Admin-only activity page), Jest unit tests, Docker Compose. |

## Run locally with MongoDB Atlas

Prerequisites: Node.js 18+ and a MongoDB Atlas cluster. Atlas clusters support the replica-set transactions used for order confirmation, cancellation and invoicing.

1. In Atlas, create a cluster and database user. Add your current IP to the project's Network Access IP Access List.
2. In the cluster's **Connect → Drivers** instructions, copy the Node.js connection string.
3. Replace `<db_username>`, `<db_password>` and `<cluster-name>` in `server/.env.example` with your Atlas values. URL-encode special characters in the username/password. Choose the database name in the path (the example uses `shree_traders`).
4. Copy `server/.env.example` to `server/.env`; set a unique, long `JWT_SECRET`. `.env` files are git-ignored.

If `server/.env` already exists, update its `MONGO_URI` locally instead of overwriting your other settings. Never commit the Atlas URI or database credentials.

```bash
# 1. API
cd server
npm install
npm run seed                # creates users, 5 customers, 10 products (wipes data in the configured database)
npm run dev                 # http://localhost:5000

# 2. Web app (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173  (proxies /api to port 5000)
```

For Windows PowerShell, copy the environment file with `Copy-Item .env.example .env`.

### With Docker

Docker Compose runs a local single-node MongoDB replica set so transactions work without Atlas:

```bash
docker compose up --build
docker compose exec api npm run seed
# open http://localhost:8080
```

### Tests

```bash
cd server && npm test
```
Covers tax calculation (intra/inter-state, rounding, multiple rates), amount in words, GSTIN checks, transactional service behavior, protected routes returning 401, and bad input returning 400. To run the live concurrent-confirm and confirm/cancel integration tests, set `MONGO_TEST_URI` to an Atlas test-cluster URI before running Jest. The tests use a uniquely named temporary database and drop that database when complete.

## `.env.example` explained (server)

| Variable | Meaning |
|---|---|
| `PORT` | Port the API listens on (default 5000). |
| `NODE_ENV` | `development` or `production`. In production, 500 errors hide internal messages. |
| `CLIENT_URL` | Browser origin allowed by CORS. Comma-separate several. |
| `MONGO_URI` | MongoDB Atlas SRV connection string (or the Docker Compose replica-set URI). |
| `MONGO_TEST_URI` | Optional Atlas connection string used only by the transaction integration tests. |
| `JWT_SECRET` | Secret used to sign tokens. Use a long random value. |
| `JWT_EXPIRES_IN` | Token lifetime, for example `1d`. |
| `SELLER_*` | Seller name, GSTIN, address, phone and email printed on invoices. The seller state is fixed to Madhya Pradesh. |

The client has an optional `VITE_API_URL` (empty in development, because Vite proxies `/api`).

### Render deployment environment

Set these values in the Render dashboard, then redeploy both services:

- **Frontend Static Site** (`client`): `VITE_API_URL=https://mini-erp-ommn.onrender.com` (the API service root, without `/api` or a trailing slash).
- **Backend Web Service** (`server`): `CLIENT_URL=https://mini-erp-1-uqpi.onrender.com` (the exact frontend origin, without a path or trailing slash).

The client normalizes trailing slashes and an optional `/api` suffix, and the server trims configured CORS origins. If your Render service URLs differ, use your actual URLs instead. Vite embeds `VITE_API_URL` at build time, so changing it requires a frontend redeploy.

## Seed logins

| Role | Email | Password |
|---|---|---|
| Admin | `admin@shreetraders.in` | `Admin@123` |
| Sales User | `sales@shreetraders.in` | `Sales@123` |

The seed has 5 customers (2 in Madhya Pradesh, 3 in other states) and 10 products. One product (CTC Tea) starts below its reorder level so the low-stock alert is visible immediately.

## Project structure

```
server/src
  config/        env, db, constants (states, GST rates, statuses)
  models/        User, Customer, Product, Order, Invoice, StockLedger, Counter, AuditLog
  validators/    Joi schemas
  middleware/    auth (JWT + roles), validate, central error handler
  services/      all business logic (tax, stock, orders, invoices, dashboard)
  controllers/   thin HTTP layer
  routes/        route table with role guards
  seed.js
server/tests     Jest tests
client/src
  api/ context/ components/ pages/ utils/
```

## How the key rules are implemented

**Tax (`services/taxService.js`).** All money maths uses integer paise, so totals never drift. Same state as the seller gives CGST and SGST (each half of the GST rate), any other state gives IGST. The server always recalculates; the totals shown while typing in the order form are only a preview.

**Stock and order state (`services/stockService.js`).** Confirm and cancel run in MongoDB transactions. The order status, each atomic conditional product update (`stock: { $gte: qty }`), ledger rows and audit event commit or roll back together. Concurrent updates are resolved by MongoDB transaction conflict handling; if stock is insufficient, the order remains Draft and the response names the short item(s). Transactions require a replica set, provided by Atlas and the local Docker Compose setup.

**No double confirm / double invoice.** Conditional status updates and transactions ensure that only one concurrent request can confirm, cancel, or invoice an order.

**Numbering.** Order and invoice numbers come from an atomic counter document per prefix and year (`SO-2026`, `INV-2026`), with unique indexes as a second safety net.

**Roles.** Sales Users can create/edit customers and products, create, edit and confirm orders and generate invoices. They cannot delete customers or products (403) and cannot cancel a confirmed order (403, checked in the service). Admin can do everything and also sees the Activity log.

## Assumptions

1. Product prices and order rates are **GST-exclusive**; GST is added on top.
2. Seller state is **Madhya Pradesh** (fixed). "Same state" means the customer's state equals it.
3. GSTIN is **optional** (small retailers may be unregistered). If given, it must be valid and its first two digits must match the selected state.
4. Sales Users may create and edit customers and products; only deletion is Admin-only, as the brief says.
5. A sale counts for the dashboard from **confirmation**. Cancelled orders are excluded. "Top 5 products" is all-time quantity sold.
6. A Draft order can be cancelled by either role (no stock was touched). Cancelled orders are final and cannot be reopened.
7. Customers and products that are already used in orders cannot be deleted (409), to keep history intact.
8. Products sold in Pcs or Box accept whole quantities only; Kg accepts up to 3 decimals.
9. Each product can appear once per order.
10. An invoice stores a snapshot of seller, buyer and items, so later edits to master data do not change issued invoices.
11. Dashboard "this month" uses the server's timezone.

## What I would improve with more time

- Integration tests against a replica-set test database, including concurrent-confirm and confirm-vs-cancel tests.
- Server-side PDF invoices, plus swagger/OpenAPI docs.
- User management screen, password change, refresh tokens or httpOnly cookies instead of localStorage.
- Partial payments, credit notes, and returns.
- Rate limiting on login and richer audit entries (field-level diffs).

## API summary

All routes are under `/api`, JSON in and out: `{ success, data, meta? }` or `{ success: false, message, errors? }`.

```
POST /auth/login                GET /auth/me
GET|POST /customers             GET|PUT|DELETE /customers/:id          (DELETE: Admin)
GET|POST /products              GET|PUT|DELETE /products/:id           (DELETE: Admin)
GET /products/:id/ledger
GET|POST /orders                GET|PUT /orders/:id
POST /orders/:id/confirm        POST /orders/:id/cancel                (confirmed: Admin)
POST /orders/:id/invoice        GET /orders/:id/audit        GET /orders/export
GET /invoices                   GET /invoices/:id
GET /dashboard                  GET /audit                             (Admin)
```
List endpoints take `page`, `limit`, `q` and filters (`status`, `state`, `lowStock`, `from`, `to`).

## Demo script for the screen recording

1. Log in as Admin. 2. Add a customer (try a bad GSTIN to show validation) and a product. 3. Create an order for an MP customer (CGST+SGST), then one for Maharashtra (IGST). 4. Confirm an order, open the product's Ledger and show stock reduced. 5. Create an order with more quantity than stock and try to confirm to show the block with the item named. 6. Cancel a confirmed order as Admin and show the reversal in the ledger. 7. Log in as Sales User, show delete and cancel-confirmed are refused. 8. Generate and print an invoice, then show the Dashboard.
