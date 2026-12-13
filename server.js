require("dotenv").config();

const express = require("express");
const { Pool } = require("pg");
const fs = require("node:fs/promises");
const path = require("node:path");
const {
  validateApprovedNames,
  validateOrderPayload,
  validateStockChange,
} = require("./validation");

const app = express();
const port = Number(process.env.PORT) || 3000;
const publicDirectory = __dirname;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Set it in your .env file before starting the server.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL connection error.", error);
});

app.use(express.json({ limit: "16kb" }));

function inventoryStatus(stock, reorder) {
  if (stock > reorder) return { status: "Healthy", statusClass: "shipped" };
  if (stock <= 10) return { status: "Low stock", statusClass: "picking" };
  return { status: "Reorder soon", statusClass: "processing" };
}

function mapProduct(row) {
  return {
    sku: row.sku,
    name: row.name,
    category: row.category,
    stock: row.stock,
    reorder: row.reorder_point,
    location: row.location,
    ...inventoryStatus(row.stock, row.reorder_point),
  };
}

function mapOrder(row) {
  return {
    id: row.order_code,
    customer: row.customer,
    items: row.items,
    status: row.status,
    priority: row.priority,
    updatedAt: row.updated_at,
  };
}

function asyncRoute(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

app.get("/api/health", asyncRoute(async (_request, response) => {
  await pool.query("SELECT 1");
  response.json({ status: "ok", database: "PostgreSQL" });
}));

app.get("/api/inventory", asyncRoute(async (_request, response) => {
  const { rows } = await pool.query(
    "SELECT sku, name, category, stock, reorder_point, location FROM products ORDER BY name",
  );
  response.json(rows.map(mapProduct));
}));

app.get("/api/inventory/movements", asyncRoute(async (_request, response) => {
  const { rows } = await pool.query(
    `SELECT sku, direction, quantity, location, created_at
     FROM inventory_movements
     ORDER BY created_at DESC, id DESC`,
  );
  response.json(rows.map((row) => ({
    sku: row.sku,
    direction: row.direction,
    quantity: row.quantity,
    location: row.location,
    createdAt: row.created_at,
  })));
}));

app.patch("/api/inventory/:sku/stock", asyncRoute(async (request, response) => {
  const quantity = request.body?.quantity;
  const validationError = validateStockChange(quantity);
  if (validationError) return response.status(400).json({ error: validationError });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      `UPDATE products
       SET stock = stock + $2, updated_at = NOW()
       WHERE sku = $1 AND stock + $2 >= 0
       RETURNING sku, name, category, stock, reorder_point, location`,
      [request.params.sku, quantity],
    );
    if (!updated.rowCount) {
      const exists = await client.query("SELECT 1 FROM products WHERE sku = $1", [request.params.sku]);
      await client.query("ROLLBACK");
      if (!exists.rowCount) return response.status(404).json({ error: "Product not found." });
      return response.status(400).json({ error: "Stock cannot be reduced below zero." });
    }

    const item = mapProduct(updated.rows[0]);
    const movement = await client.query(
      `INSERT INTO inventory_movements (sku, direction, quantity, location)
       VALUES ($1, $2, $3, $4)
       RETURNING sku, direction, quantity, location, created_at`,
      [item.sku, quantity > 0 ? "Inbound" : "Outbound", Math.abs(quantity), item.location],
    );
    await client.query("COMMIT");
    const row = movement.rows[0];
    response.json({
      item,
      movement: {
        sku: row.sku,
        direction: row.direction,
        quantity: row.quantity,
        location: row.location,
        createdAt: row.created_at,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.get("/api/orders", asyncRoute(async (_request, response) => {
  const { rows } = await pool.query(
    `SELECT order_code, customer, items, status, priority, updated_at
     FROM orders
     ORDER BY id DESC`,
  );
  response.json(rows.map(mapOrder));
}));

app.post("/api/orders", asyncRoute(async (request, response) => {
  const customer = typeof request.body?.customer === "string" ? request.body.customer.trim() : "";
  const items = request.body?.items;
  const priority = request.body?.priority;
  const validationError = validateOrderPayload({ customer, items, priority });
  if (validationError) return response.status(400).json({ error: validationError });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const approved = await client.query(
      "SELECT name FROM approved_names WHERE LOWER(name) = LOWER($1)",
      [customer],
    );
    if (!approved.rowCount) {
      await client.query("ROLLBACK");
      return response.status(400).json({ error: "Select a customer from the approved names list." });
    }
    const inserted = await client.query(
      `INSERT INTO orders (customer, items, status, priority)
       VALUES ($1, $2, 'Processing', $3)
       RETURNING id, customer, items, status, priority, updated_at`,
      [approved.rows[0].name, items, priority],
    );
    const row = inserted.rows[0];
    const updated = await client.query(
      "UPDATE orders SET order_code = $2 WHERE id = $1 RETURNING order_code",
      [row.id, `ORD-${row.id}`],
    );
    await client.query("COMMIT");
    response.status(201).json({
      order: mapOrder({ ...row, order_code: updated.rows[0].order_code }),
    });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.get("/api/approved-names", asyncRoute(async (_request, response) => {
  const { rows } = await pool.query("SELECT name FROM approved_names ORDER BY LOWER(name)");
  response.json({ names: rows.map((row) => row.name) });
}));

app.put("/api/approved-names", asyncRoute(async (request, response) => {
  const names = request.body?.names;
  const validationError = validateApprovedNames(names);
  if (validationError) return response.status(400).json({ error: validationError });

  const normalizedNames = names.map((name) => name.trim());
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM approved_names");
    for (const name of normalizedNames) {
      await client.query("INSERT INTO approved_names (name) VALUES ($1)", [name]);
    }
    await client.query("COMMIT");
    response.json({ names: normalizedNames });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.use("/api", (_request, response) => {
  response.status(404).json({ error: "API endpoint not found." });
});

app.get("/", (_request, response) => {
  response.sendFile(path.join(publicDirectory, "index.html"));
});

app.get(["/styles.css", "/app.js", "/qrcode.min.js", "/jsQR.min.js"], (request, response) => {
  response.sendFile(path.join(publicDirectory, request.path.slice(1)));
});

app.use((_request, response) => {
  response.status(404).send("Not found.");
});

app.use((error, _request, response, _next) => {
  console.error("Request failed.", error);
  if (response.headersSent) return;
  response.status(500).json({ error: "The server could not complete the request. Check the server logs." });
});

const seedProducts = [
  ["SKU-4829", "Wireless Barcode Scanner", "Hardware", 12, 40, "A-12-03"],
  ["SKU-1093", "Thermal Shipping Labels", "Packaging", 8, 30, "B-04-11"],
  ["SKU-7301", "Protective Mailer — Medium", "Packaging", 19, 50, "C-08-02"],
  ["SKU-2156", "Packing Tape — Clear", "Supplies", 246, 60, "B-02-08"],
  ["SKU-8410", "Handheld RFID Reader", "Hardware", 87, 25, "A-03-01"],
  ["SKU-3912", "Corrugated Box — Large", "Packaging", 164, 80, "C-11-06"],
];

const seedOrders = [
  [7829, "ORD-7829", "Rushi", 4, "Processing", "High", 2],
  [7828, "ORD-7828", "Priya", 2, "Picking", "Standard", 8],
  [7827, "ORD-7827", "Manu", 7, "Shipped", "Medium", 14],
  [7826, "ORD-7826", "Lokesh", 3, "Processing", "Standard", 21],
  [7825, "ORD-7825", "Ashrith", 5, "Packed", "High", 32],
];

const seedApprovedNames = [
  "Rushi", "Priya", "Manu", "Lokesh", "Ashrith", "Pavan", "Ravi", "Jayanthi",
  "S. S. Rajamouli", "S. P. Balasubrahmanyam", "Savitri", "Sobhan Babu",
  "S. V. Ranga Rao", "Sirisha Bandla", "Sri Krishnadevaraya", "Sadhguru (Jaggi Vasudev)",
];

async function seedDatabase() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const product of seedProducts) {
      await client.query(
        `INSERT INTO products (sku, name, category, stock, reorder_point, location)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (sku) DO NOTHING`,
        product,
      );
    }

    const existingOrders = await client.query("SELECT COUNT(*)::int AS count FROM orders");
    if (!existingOrders.rows[0].count) {
      for (const [id, code, customer, items, status, priority, minutesAgo] of seedOrders) {
        await client.query(
          `INSERT INTO orders (id, order_code, customer, items, status, priority, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW() - ($7 * INTERVAL '1 minute'), NOW() - ($7 * INTERVAL '1 minute'))`,
          [id, code, customer, items, status, priority, minutesAgo],
        );
      }
    }

    const existingNames = await client.query("SELECT COUNT(*)::int AS count FROM approved_names");
    if (!existingNames.rows[0].count) {
      for (const name of seedApprovedNames) {
        await client.query("INSERT INTO approved_names (name) VALUES ($1) ON CONFLICT DO NOTHING", [name]);
      }
    }

    const existingMovements = await client.query("SELECT COUNT(*)::int AS count FROM inventory_movements");
    if (!existingMovements.rows[0].count) {
      for (const [index, product] of seedProducts.entries()) {
        await client.query(
          `INSERT INTO inventory_movements (sku, direction, quantity, location, created_at)
           VALUES ($1, $2, $3, $4, NOW() - ($5 * INTERVAL '1 hour'))`,
          [product[0], index % 2 ? "Inbound" : "Transfer", index % 2 ? 25 : 10,
            index % 2 ? "Receiving Dock" : product[5], index % 2 ? 1 : 18],
        );
      }
    }
    await client.query(
      `SELECT setval(
        pg_get_serial_sequence('orders', 'id'),
        GREATEST(COALESCE((SELECT MAX(id) FROM orders), 7829), 7829),
        true
      )`,
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function startServer() {
  const schema = await fs.readFile(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(schema);
  await seedDatabase();
  app.listen(port, "127.0.0.1", () => {
    console.log(`WarehouseOS is running at http://localhost:${port}`);
  });
}

startServer().catch(async (error) => {
  console.error("Could not start WarehouseOS. Verify DATABASE_URL and database availability.", error);
  await pool.end();
  process.exitCode = 1;
});
