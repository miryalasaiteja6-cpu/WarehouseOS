# WarehouseOS

## Run with PostgreSQL

1. Install Node.js 20 or newer and start a PostgreSQL server.
2. Create an empty database named `warehouseos` (or use another database name).
3. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL connection string. Keep `.env` private; the browser never receives this value.
4. Run `npm install`, then `npm start`.
5. Open [http://localhost:3000](http://localhost:3000).

The server creates the required tables on startup and adds the bundled demo products, orders, approved names, and stock movements only when their respective tables are empty. Existing records are preserved. The database status appears in the page header.

The inventory, stock movements, orders, and approved-name list are read from and written to PostgreSQL through the server API. Dashboard charts, valuation/capacity metrics, and logistics remain illustrative demo data.
