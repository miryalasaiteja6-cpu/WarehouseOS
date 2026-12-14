# WarehouseOS PostgreSQL

## Start locally

1. Create a PostgreSQL database named `warehouse_os` and start PostgreSQL. EV Hub uses its own database.
2. For a new setup, copy `.env.example` to `.env` and set `WAREHOUSE_DATABASE_URL` to your WarehouseOS connection string. An existing project `.env` that uses `DATABASE_URL` is also supported.
3. Install dependencies and start the server:

```bash
npm install
npm start
```

4. Open `http://localhost:3000`.

The server creates its tables automatically and verifies the database name before schema setup. New orders and inventory tables start with sample records in Hyderabad. Existing tables keep their records.

Create orders from **New order** and save stock changes from **Inventory → View / update**. Both use the selected district and persist in PostgreSQL. Stock changes also appear in the item's movement history.

The server exposes these endpoints.

- `GET /api/health`
- `GET /api/inventory?district=Hyderabad`
- `POST /api/inventory/:sku/adjustments` with a JSON `district` and signed whole-number `quantity`
- `GET /api/orders?district=Hyderabad`
- `POST /api/orders`

Both POST endpoints accept an optional `Idempotency-Key` header. Reuse the same key and request body if a response was lost. A successful replay includes `Idempotency-Replayed: true`.

Run `npm run check` to check JavaScript syntax without connecting to PostgreSQL.
