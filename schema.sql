CREATE TABLE IF NOT EXISTS warehouses (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  district TEXT NOT NULL UNIQUE,
  state TEXT NOT NULL DEFAULT 'Telangana',
  country TEXT NOT NULL DEFAULT 'India'
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id SERIAL PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  manufacture_date DATE,
  expiry_date DATE,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  reorder INTEGER NOT NULL DEFAULT 0 CHECK (reorder >= 0),
  location TEXT NOT NULL,
  status TEXT NOT NULL,
  status_class TEXT NOT NULL,
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id SERIAL PRIMARY KEY,
  inventory_item_id INTEGER NOT NULL REFERENCES inventory_items(id),
  direction TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  location TEXT NOT NULL,
  moved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer TEXT NOT NULL,
  initials TEXT NOT NULL,
  items INTEGER NOT NULL CHECK (items BETWEEN 1 AND 999),
  status TEXT NOT NULL DEFAULT 'Processing',
  status_class TEXT NOT NULL DEFAULT 'processing',
  priority TEXT NOT NULL,
  priority_class TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id)
);

CREATE TABLE IF NOT EXISTS warehouse_mutation_requests (
  idempotency_key TEXT PRIMARY KEY,
  request_hash TEXT NOT NULL,
  response_status INTEGER NOT NULL CHECK (response_status BETWEEN 200 AND 299),
  response_body JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS inventory_items_warehouse_idx ON inventory_items(warehouse_id);
CREATE INDEX IF NOT EXISTS inventory_items_category_idx ON inventory_items(category);
CREATE INDEX IF NOT EXISTS inventory_movements_item_time_idx ON inventory_movements(inventory_item_id, moved_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS orders_warehouse_idx ON orders(warehouse_id);
CREATE INDEX IF NOT EXISTS orders_updated_idx ON orders(updated_at DESC);
