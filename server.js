const path = require("path");
const fs = require("fs");
const { createHash } = require("node:crypto");
const express = require("express");
const { Pool } = require("pg");
const { parsed: fileSettings = {} } = require("dotenv").config({ path: path.join(__dirname, ".env") });

const app = express();
const port = Number(process.env.PORT || 3000);
const warehouseDatabase = "warehouse_os";
const connectionString = process.env.WAREHOUSE_DATABASE_URL || fileSettings.DATABASE_URL;
let server;
let stopping = false;

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error("PORT must be a whole number between 0 and 65535.");
  process.exit(1);
}

if (!connectionString) {
  console.error("Configure WAREHOUSE_DATABASE_URL or DATABASE_URL in the project's .env file.");
  process.exit(1);
}

try {
  const url = new URL(connectionString);
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      decodeURIComponent(url.pathname) !== `/${warehouseDatabase}`) {
    throw new Error("Incorrect WarehouseOS database target");
  }
} catch {
  console.error(`WarehouseOS requires a PostgreSQL URL for the dedicated ${warehouseDatabase} database.`);
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});
pool.on("error", (error) => {
  console.error("PostgreSQL idle connection failed:", error.message);
});

app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, express.json({ limit: "1mb" }));

const supportedDistricts = new Set([
  "Adilabad", "Bhadradri Kothagudem", "Hanamkonda", "Hyderabad", "Jagtial",
  "Jangaon", "Jayashankar Bhupalpally", "Jogulamba Gadwal", "Kamareddy", "Karimnagar",
  "Khammam", "Kumuram Bheem Asifabad", "Mahabubabad", "Mahabubnagar", "Mancherial",
  "Medak", "Medchal-Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda",
  "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla",
  "Rangareddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad",
  "Wanaparthy", "Warangal", "Yadadri Bhuvanagiri",
]);
const maxStock = 2147483647;

async function withTransaction(operation) {
  const client = await pool.connect();
  try {
    // Read fresh rows after a lock wait, even if PostgreSQL defaults to a stricter isolation level.
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED; SET LOCAL lock_timeout = '5s'");
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function runMutation(req, res, request, operation) {
  const key = req.get("Idempotency-Key");
  if (key !== undefined && !/^[A-Za-z0-9._-]{1,128}$/.test(key)) {
    return res.status(400).json({ error: "Send an Idempotency-Key with 1 to 128 letters, digits, dots, underscores, or hyphens." });
  }
  const requestHash = key && createHash("sha256").update(JSON.stringify(request)).digest("hex");
  const result = await withTransaction(async (client) => {
    if (!key) return operation(client);

    await client.query("SELECT pg_advisory_xact_lock(hashtext('warehouse-os.mutation'), hashtext($1))", [key]);
    const { rows: [saved] } = await client.query(`
      SELECT request_hash, response_status, response_body
      FROM warehouse_mutation_requests WHERE idempotency_key = $1
    `, [key]);
    if (saved) {
      if (saved.request_hash !== requestHash) {
        return { status: 409, body: { error: "That Idempotency-Key was already used for a different request." } };
      }
      return { status: saved.response_status, body: saved.response_body, replayed: true };
    }

    const response = await operation(client);
    if (response.status >= 200 && response.status < 300) {
      await client.query(`
        INSERT INTO warehouse_mutation_requests (idempotency_key, request_hash, response_status, response_body)
        VALUES ($1, $2, $3, $4)
      `, [key, requestHash, response.status, response.body]);
    }
    return response;
  });

  if (result.replayed) res.set("Idempotency-Replayed", "true");
  return res.status(result.status).json(result.body);
}

async function initializeDatabase(client) {
  const { rows: [{ database }] } = await client.query("SELECT pg_catalog.current_database() AS database");
  if (database !== warehouseDatabase) throw new Error(`WarehouseOS expected to connect to ${warehouseDatabase}.`);

  await client.query("SELECT pg_advisory_xact_lock(hashtext('warehouse-os.initialize'))");
  await client.query(`
    ALTER TABLE inventory_items
      ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS manufacture_date DATE,
      ADD COLUMN IF NOT EXISTS expiry_date DATE
  `);
  const { rows: [existing] } = await client.query(`
    SELECT to_regclass('inventory_items') IS NOT NULL AS inventory,
           to_regclass('orders') IS NOT NULL AS orders
  `);
  const schema = fs.readFileSync(path.join(__dirname, "db", "schema.sql"), "utf8");
  await client.query(schema);
  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'warehouses_district_key' AND conrelid = 'warehouses'::regclass
      ) THEN
        ALTER TABLE warehouses ADD CONSTRAINT warehouses_district_key UNIQUE (district);
      END IF;
    END $$;
  `);
  await client.query(`
    INSERT INTO warehouses (name, district)
    SELECT district || ' Warehouse', district FROM unnest($1::text[]) AS district
    ON CONFLICT (district) DO NOTHING
  `, [[...supportedDistricts]]);

  const warehouse = await client.query(
    "SELECT id FROM warehouses WHERE district = $1",
    ["Hyderabad"]
  );
  const warehouseId = warehouse.rows[0].id;

  if (existing.inventory) {
    await client.query(`
      DELETE FROM inventory_movements
      WHERE inventory_item_id IN (
        SELECT id FROM inventory_items
        WHERE sku IN ('SKU-4829','SKU-1093','SKU-7301','SKU-2156','SKU-8410','SKU-3912')
      )
    `);
    await client.query(`
      DELETE FROM inventory_items
      WHERE sku IN ('SKU-4829','SKU-1093','SKU-7301','SKU-2156','SKU-8410','SKU-3912')
    `);
  }

  const districtCodes = {
    "Adilabad": "ADB", "Bhadradri Kothagudem": "BKT", "Hanamkonda": "HAN",
    "Hyderabad": "HYD", "Jagtial": "JGT", "Jangaon": "JGN",
    "Jayashankar Bhupalpally": "JBP", "Jogulamba Gadwal": "JOG", "Kamareddy": "KMR",
    "Karimnagar": "KRN", "Khammam": "KHM", "Kumuram Bheem Asifabad": "KBA",
    "Mahabubabad": "MBA", "Mahabubnagar": "MBN", "Mancherial": "MCH",
    "Medak": "MDK", "Medchal-Malkajgiri": "MMG", "Mulugu": "MLG",
    "Nagarkurnool": "NKN", "Nalgonda": "NLG", "Narayanpet": "NRP",
    "Nirmal": "NRM", "Nizamabad": "NZB", "Peddapalli": "PDL",
    "Rajanna Sircilla": "RSC", "Rangareddy": "RNG", "Sangareddy": "SNG",
    "Siddipet": "SDP", "Suryapet": "SRY", "Vikarabad": "VKB",
    "Wanaparthy": "WNP", "Warangal": "WGL", "Yadadri Bhuvanagiri": "YBG",
  };

  {
    const productNames = [
      ["Rice", "Raw materials", 65], ["Wheat Flour", "Raw materials", 48],
      ["Cooking Oil", "Raw materials", 180], ["Milk", "Finished goods", 62],
      ["Yogurt", "Finished goods", 48], ["Paneer", "Finished goods", 92],
      ["Eggs", "Finished goods", 84], ["Bread", "Finished goods", 42],
      ["Basmati Rice", "Raw materials", 520], ["Sugar", "Raw materials", 55],
      ["Salt", "Raw materials", 28], ["Tea", "Finished goods", 145],
      ["Coffee", "Finished goods", 210], ["Toor Dal", "Raw materials", 155],
      ["Moong Dal", "Raw materials", 168], ["Chickpeas", "Raw materials", 110],
      ["Tomatoes", "Finished goods", 35], ["Potatoes", "Finished goods", 32],
      ["Onions", "Finished goods", 38], ["Bananas", "Finished goods", 58],
      ["Apples", "Finished goods", 145], ["Bath Soap", "Supplies", 38],
      ["Laundry Detergent", "Supplies", 260], ["Dishwashing Liquid", "Supplies", 120],
      ["Tissue Pack", "Supplies", 75],
    ];
    for (const district of supportedDistricts) {
      const { rows: [warehouse] } = await client.query(
        "SELECT id FROM warehouses WHERE district = $1",
        [district]
      );
      const { rows: [{ count }] } = await client.query(
        "SELECT COUNT(*)::int AS count FROM inventory_items WHERE warehouse_id = $1",
        [warehouse.id]
      );
      if (count >= 950) continue;

      const districtCode = districtCodes[district];
      const districtOffset = [...supportedDistricts].indexOf(district) * 13;
      for (let index = 0; index < 950; index++) {
        const [baseName, category, baseCost] = productNames[index % productNames.length];
        const variant = Math.floor(index / productNames.length) + 1;
        const name = `${baseName}${variant > 1 ? ` · Pack ${variant}` : ""}`;
        const stock = index % 31 === 0 ? 5 : 18 + (((index * 37) + districtOffset) % 235);
        const reorder = 20 + (((index * 11) + districtOffset) % 45);
        const unitCost = baseCost + (((index * 7) + districtOffset) % 25);
        const location = `${["A", "B", "C", "D"][(index + districtOffset) % 4]}-${String((index % 12) + 1).padStart(2, "0")}-${String((index % 18) + 1).padStart(2, "0")}`;
        const status = stock <= 10 ? "Low stock" : stock <= reorder ? "Reorder soon" : "Healthy";
        const statusClass = stock <= 10 ? "picking" : stock <= reorder ? "processing" : "shipped";
        const manufacture = new Date();
        manufacture.setUTCDate(manufacture.getUTCDate() - 30 - ((index + districtOffset) % 180));
        const expiry = new Date(manufacture);
        expiry.setUTCDate(expiry.getUTCDate() + 180 + ((index + districtOffset) % 365));
        const sku = district === "Hyderabad" ? `SKU-${1001 + index}` : `SKU-${districtCode}-${1001 + index}`;
        await client.query(`
          INSERT INTO inventory_items
            (sku, name, category, unit_cost, manufacture_date, expiry_date, stock, reorder,
             location, status, status_class, warehouse_id)
          VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (sku) DO NOTHING
        `, [sku, name, category, unitCost, manufacture.toISOString().slice(0, 10),
            expiry.toISOString().slice(0, 10), stock, reorder, location, status, statusClass, warehouse.id]);
      }
    }
  }

  {
    const customers = ["Rushi", "Priya", "Manu", "Lokesh", "Ashrith", "Pavan", "Ravi", "Jayanthi"];
    const statuses = [
      ["Processing", "processing", "Standard", "standard"],
      ["Picking", "picking", "Medium", "medium"],
      ["Packed", "packed", "High", "high"],
      ["Shipped", "shipped", "Standard", "standard"],
      ["Pending", "pending", "Medium", "medium"],
    ];
    for (const district of supportedDistricts) {
      const { rows: [warehouse] } = await client.query(
        "SELECT id FROM warehouses WHERE district = $1",
        [district]
      );
      const { rows: [{ count }] } = await client.query(
        "SELECT COUNT(*)::int AS count FROM orders WHERE warehouse_id = $1",
        [warehouse.id]
      );
      if (count >= 950) continue;
      const districtCode = districtCodes[district];
      const districtOffset = [...supportedDistricts].indexOf(district) * 5;
      for (let index = 0; index < 950; index++) {
        const customer = customers[(index + districtOffset) % customers.length];
        const initials = customer.split(/[\s.]+/).filter(Boolean).slice(0, 2)
          .map((part) => [...part][0].toUpperCase()).join("");
        const [status, statusClass, priority, priorityClass] = statuses[(index + districtOffset) % statuses.length];
        const orderId = district === "Hyderabad" ? `ORD-${7830 + index}` : `ORD-${districtCode}-${7830 + index}`;
        await client.query(`
          INSERT INTO orders
            (id, customer, initials, items, status, status_class, priority, priority_class, warehouse_id)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          ON CONFLICT (id) DO NOTHING
        `, [orderId, customer, initials, 1 + (((index + districtOffset) * 7) % 12),
            status, statusClass, priority, priorityClass, warehouse.id]);
      }
    }
  }

}

app.get("/api/health", async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok", database: "postgresql" });
});

async function readInventory(database, district, sku = null) {
  const result = await database.query(`
    SELECT i.sku, i.name, i.category, i.stock, i.reorder,
           i.location, i.status, i.status_class AS "statusClass",
           i.unit_cost::float AS "unitCost",
           i.manufacture_date::text AS "manufactureDate",
           i.expiry_date::text AS "expiryDate",
           COALESCE((
             SELECT json_agg(movement ORDER BY movement."movedAt" DESC, movement.id DESC)
             FROM (
               SELECT m.id, m.direction, m.quantity, m.location, m.moved_at AS "movedAt"
               FROM inventory_movements m
               WHERE m.inventory_item_id = i.id
               ORDER BY m.moved_at DESC, m.id DESC
               LIMIT 4
             ) AS movement
           ), '[]'::json) AS movements
    FROM inventory_items i
    JOIN warehouses w ON w.id = i.warehouse_id
    WHERE w.district = $1 AND ($2::text IS NULL OR i.sku = $2)
    ORDER BY i.id
  `, [district, sku]);
  return result.rows;
}

app.get("/api/inventory", async (req, res) => {
  const district = req.query.district || "Hyderabad";
  if (!supportedDistricts.has(district)) {
    return res.status(400).json({ error: "Select a valid Telangana district." });
  }
  res.json(await readInventory(pool, district));
});

app.post("/api/inventory", async (req, res) => {
  const {
    district = "Hyderabad",
    sku,
    name,
    category,
    stock,
    reorder = 10,
    location = "PENDING",
    unitCost,
    manufactureDate,
    expiryDate,
  } = req.body ?? {};

  if (!supportedDistricts.has(district)) {
    return res.status(400).json({ error: "Select a valid Telangana district." });
  }
  if (typeof sku !== "string" || !/^SKU-[A-Z0-9-]{3,20}$/i.test(sku.trim()) ||
      typeof name !== "string" || !name.trim() || name.trim().length > 80) {
    return res.status(400).json({ error: "Enter a valid SKU and product name." });
  }
  if (!["Hardware", "Packaging", "Supplies", "Raw materials", "Finished goods"].includes(category)) {
    return res.status(400).json({ error: "Select a valid product category." });
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > maxStock ||
      !Number.isInteger(reorder) || reorder < 0 || reorder > maxStock ||
      typeof unitCost !== "number" || !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 100000000) {
    return res.status(400).json({ error: "Enter valid stock, reorder, and unit cost values." });
  }
  if (typeof location !== "string" || !location.trim() || location.trim().length > 30) {
    return res.status(400).json({ error: "Enter a valid storage location." });
  }
  if (manufactureDate && !/^\d{4}-\d{2}-\d{2}$/.test(manufactureDate)) {
    return res.status(400).json({ error: "Enter a valid manufacture date." });
  }
  if (expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    return res.status(400).json({ error: "Enter a valid expiry date." });
  }

  let normalizedSku = sku.trim().toUpperCase();
  if (district !== "Hyderabad") {
    const districtCodeMap = {
      "Adilabad":"ADB","Bhadradri Kothagudem":"BKT","Hanamkonda":"HAN","Hyderabad":"HYD",
      "Jagtial":"JGT","Jangaon":"JGN","Jayashankar Bhupalpally":"JBP","Jogulamba Gadwal":"JOG",
      "Kamareddy":"KMR","Karimnagar":"KRN","Khammam":"KHM","Kumuram Bheem Asifabad":"KBA",
      "Mahabubabad":"MBA","Mahabubnagar":"MBN","Mancherial":"MCH","Medak":"MDK",
      "Medchal-Malkajgiri":"MMG","Mulugu":"MLG","Nagarkurnool":"NKN","Nalgonda":"NLG",
      "Narayanpet":"NRP","Nirmal":"NRM","Nizamabad":"NZB","Peddapalli":"PDL",
      "Rajanna Sircilla":"RSC","Rangareddy":"RNG","Sangareddy":"SNG","Siddipet":"SDP",
      "Suryapet":"SRY","Vikarabad":"VKB","Wanaparthy":"WNP","Warangal":"WGL","Yadadri Bhuvanagiri":"YBG",
    };
    const districtCode = districtCodeMap[district];
    if (!normalizedSku.includes(`-${districtCode}-`)) {
      normalizedSku = `SKU-${districtCode}-${normalizedSku.replace(/^SKU-/, "")}`;
    }
  }

  return runMutation(req, res, ["create-inventory", district, normalizedSku, name.trim(), category, stock], async (client) => {
    const { rows: [warehouse] } = await client.query(
      "SELECT id FROM warehouses WHERE district = $1",
      [district]
    );
    if (!warehouse) return { status: 404, body: { error: "Warehouse not found." } };

    let status = "Healthy";
    let statusClass = "shipped";
    if (stock <= reorder) {
      status = stock <= 10 ? "Low stock" : "Reorder soon";
      statusClass = stock <= 10 ? "picking" : "processing";
    }

    try {
      const { rows: [created] } = await client.query(`
        INSERT INTO inventory_items
          (sku, name, category, unit_cost, manufacture_date, expiry_date, stock, reorder, location,
           status, status_class, warehouse_id)
        VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, $8, $9, $10, $11, $12)
        RETURNING id
      `, [normalizedSku, name.trim(), category, unitCost, manufactureDate || null, expiryDate || null,
          stock, reorder, location.trim().toUpperCase(), status, statusClass, warehouse.id]);

      await client.query(`
        INSERT INTO inventory_movements (inventory_item_id, direction, quantity, location)
        VALUES ($1, 'Inbound', $2, $3)
      `, [created.id, stock, location.trim().toUpperCase()]);
    } catch (error) {
      if (error.code === "23505") {
        return { status: 409, body: { error: "A product with this SKU already exists." } };
      }
      throw error;
    }

    const [item] = await readInventory(client, district, normalizedSku);
    return { status: 201, body: item };
  });
});

app.put("/api/inventory/:sku", async (req, res) => {
  const { sku } = req.params;
  const { district = "Hyderabad", name, category, stock, reorder, location, unitCost, manufactureDate, expiryDate } = req.body ?? {};

  if (!supportedDistricts.has(district)) {
    return res.status(400).json({ error: "Select a valid Telangana district." });
  }
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80 ||
      !["Hardware", "Packaging", "Supplies", "Raw materials", "Finished goods"].includes(category) ||
      typeof location !== "string" || !location.trim() || location.trim().length > 30) {
    return res.status(400).json({ error: "Enter valid product details." });
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > maxStock ||
      !Number.isInteger(reorder) || reorder < 0 || reorder > maxStock ||
      typeof unitCost !== "number" || !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 100000000) {
    return res.status(400).json({ error: "Enter valid stock, reorder, and unit cost values." });
  }
  if (manufactureDate && !/^\d{4}-\d{2}-\d{2}$/.test(manufactureDate)) {
    return res.status(400).json({ error: "Enter a valid manufacture date." });
  }
  if (expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    return res.status(400).json({ error: "Enter a valid expiry date." });
  }
  if (manufactureDate && expiryDate && manufactureDate > expiryDate) {
    return res.status(400).json({ error: "Expiry date must be on or after the manufacture date." });
  }

  return runMutation(req, res, ["update-inventory", district, sku, name, category, stock, reorder, location, unitCost, manufactureDate, expiryDate], async (client) => {
    const status = stock <= 10 ? "Low stock" : stock <= reorder ? "Reorder soon" : "Healthy";
    const statusClass = stock <= 10 ? "picking" : stock <= reorder ? "processing" : "shipped";
    const { rowCount } = await client.query(`
      UPDATE inventory_items i
      SET name = $1, category = $2, stock = $3, reorder = $4, location = $5,
          unit_cost = $6, manufacture_date = $7::date, expiry_date = $8::date,
          status = $9, status_class = $10, updated_at = statement_timestamp()
      FROM warehouses w
      WHERE i.warehouse_id = w.id AND w.district = $11 AND i.sku = $12
    `, [name.trim(), category, stock, reorder, location.trim().toUpperCase(), unitCost,
        manufactureDate || null, expiryDate || null, status, statusClass, district, sku]);
    if (!rowCount) return { status: 404, body: { error: "Inventory item not found in this district." } };
    const [item] = await readInventory(client, district, sku);
    return { status: 200, body: item };
  });
});

app.post("/api/inventory/:sku/adjustments", async (req, res) => {
  const { sku } = req.params;
  const { district = "Hyderabad", quantity } = req.body ?? {};
  if (!supportedDistricts.has(district)) {
    return res.status(400).json({ error: "Select a valid Telangana district." });
  }
  if (sku.includes("\0")) {
    return res.status(400).json({ error: "Select a valid inventory SKU." });
  }
  if (!Number.isInteger(quantity) || quantity === 0 || Math.abs(quantity) > maxStock) {
    return res.status(400).json({ error: "Enter a nonzero whole-number stock change within range." });
  }

  return runMutation(req, res, ["adjust-stock", district, sku, quantity], async (client) => {
    const { rows: [current] } = await client.query(`
      SELECT i.id, i.stock, i.reorder, i.location
      FROM inventory_items i
      JOIN warehouses w ON w.id = i.warehouse_id
      WHERE w.district = $1 AND i.sku = $2
      FOR UPDATE OF i
    `, [district, sku]);
    if (!current) return { status: 404, body: { error: "Inventory item not found in this district." } };

    const stock = current.stock + quantity;
    if (stock < 0 || stock > maxStock) {
      const error = stock < 0
        ? `Only ${current.stock} units are available.`
        : "The adjustment exceeds the maximum stock level.";
      return { status: 409, body: { error } };
    }

    let status = "Healthy";
    let statusClass = "shipped";
    if (stock <= current.reorder) {
      status = stock <= 10 ? "Low stock" : "Reorder soon";
      statusClass = stock <= 10 ? "picking" : "processing";
    }
    await client.query(`
      UPDATE inventory_items
      SET stock = $1, status = $2, status_class = $3, updated_at = statement_timestamp()
      WHERE id = $4
    `, [stock, status, statusClass, current.id]);
    await client.query(`
      INSERT INTO inventory_movements (inventory_item_id, direction, quantity, location, moved_at)
      VALUES ($1, $2, $3, $4, statement_timestamp())
    `, [current.id, quantity > 0 ? "Inbound" : "Outbound", Math.abs(quantity), current.location]);

    const [item] = await readInventory(client, district, sku);
    return { status: 200, body: item };
  });
});

app.get("/api/orders", async (req, res) => {
  const district = req.query.district || "Hyderabad";
  if (!supportedDistricts.has(district)) {
    return res.status(400).json({ error: "Select a valid Telangana district." });
  }
  const result = await pool.query(`
    SELECT o.id, o.customer, o.initials, o.items,
           o.status, o.status_class AS "statusClass",
           o.priority, o.priority_class AS "priorityClass",
           CASE
             WHEN NOW() - o.updated_at < interval '1 minute' THEN 'Just now'
             ELSE FLOOR(EXTRACT(EPOCH FROM NOW() - o.updated_at) / 60)::bigint || ' min ago'
           END AS updated
    FROM orders o
    JOIN warehouses w ON w.id = o.warehouse_id
    WHERE w.district = $1
    ORDER BY o.updated_at DESC, o.id DESC
  `, [district]);
  res.json(result.rows);
});

app.post("/api/orders", async (req, res) => {
  const { customer: name, items: count, priority = "Standard", district = "Hyderabad" } = req.body ?? {};
  const customer = typeof name === "string" ? name.trim() : "";
  const items = typeof count === "string" ? Number(count) : count;

  if (!supportedDistricts.has(district)) {
    return res.status(400).json({ error: "Select a valid Telangana district." });
  }
  if (!customer || customer.includes("\0") || !Number.isInteger(items) || items < 1 || items > 999) {
    return res.status(400).json({ error: "Customer and valid item count are required." });
  }
  if (customer.length > 60) {
    return res.status(400).json({ error: "Customer name must be 60 characters or fewer." });
  }
  if (!["Standard", "Medium", "High"].includes(priority)) {
    return res.status(400).json({ error: "Priority must be Standard, Medium, or High." });
  }

  const initials = customer.split(/[\s.]+/).filter(Boolean).slice(0, 2)
    .map((part) => [...part][0].toUpperCase()).join("");
  const priorityClass = priority.toLowerCase();
  return runMutation(req, res, ["create-order", district, customer, items, priority], async (client) => {
    const { rows: [warehouse] } = await client.query(
      "SELECT id FROM warehouses WHERE district = $1",
      [district]
    );
    if (!warehouse) return { status: 404, body: { error: "Warehouse not found." } };

    const districtCodes = {
      "Hyderabad":"HYD","Warangal":"WGL","Nizamabad":"NZB","Karimnagar":"KRN","Khammam":"KHM",
    };
    const districtCode = districtCodes[district] || district.replace(/[^A-Za-z]/g, "").slice(0,3).toUpperCase();

    // Order IDs share one primary key across every warehouse, while district orders use a district prefix.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('warehouse-os.order-id'))");
    const { rows: [{ next }] } = await client.query(`
      SELECT GREATEST(MAX(SUBSTRING(id FROM '([0-9]+)$')::numeric), 7829) + 1 AS next
      FROM orders
    `);
    const id = district === "Hyderabad" ? `ORD-${next}` : `ORD-${districtCode}-${next}`;

    const { rows: [created] } = await client.query(`
      INSERT INTO orders
        (id, customer, initials, items, status, status_class, priority, priority_class, warehouse_id, updated_at)
      VALUES ($1, $2, $3, $4, 'Processing', 'processing', $5, $6, $7, statement_timestamp())
      RETURNING id, customer, initials, items, status,
                status_class AS "statusClass", priority,
                priority_class AS "priorityClass", updated_at
    `, [id, customer, initials, items, priority, priorityClass, warehouse.id]);
    return { status: 201, body: { ...created, updated: "Just now" } };
  });
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.get(["/", "/index.html"], (_req, res) => {
  res.sendFile("index.html", { root: __dirname });
});
for (const asset of ["styles.css", "app.js", "qrcode.min.js", "jsQR.min.js"]) {
  app.get(`/${asset}`, (_req, res) => res.sendFile(asset, { root: __dirname }));
}

const databaseUnavailableCodes = new Set([
  "57P01", "57P02", "57P03", "53300",
  "ECONNREFUSED", "ECONNRESET", "EPIPE", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH", "ENOTFOUND", "EAI_AGAIN",
]);
const databaseUnavailableMessages = new Set([
  "Connection terminated unexpectedly",
  "Connection terminated due to connection timeout",
  "timeout exceeded when trying to connect",
]);

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Send a valid JSON request body." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "The request body is too large." });
  }
  if (error.type === "charset.unsupported" || error.type === "encoding.unsupported") {
    return res.status(415).json({ error: "The request body uses an unsupported encoding." });
  }
  if (error.status === 400) {
    return res.status(400).json({ error: "The request could not be decoded." });
  }
  if (error.code === "55P03") {
    return res.status(503).json({ error: "Warehouse data is busy. Try again in a moment." });
  }
  if ((error.code === "ENOENT" && error.syscall === "connect") ||
      (typeof error.code === "string" && error.code.startsWith("08")) || databaseUnavailableCodes.has(error.code) ||
      databaseUnavailableMessages.has(error.message)) {
    console.error("PostgreSQL unavailable:", error.message);
    return res.status(503).json({ error: "PostgreSQL is temporarily unavailable. Try again in a moment." });
  }
  console.error(error);
  res.status(500).json({ error: "Database operation failed." });
});

async function start() {
  try {
    await withTransaction(initializeDatabase);
  } catch (error) {
    if (stopping) return;
    console.error("PostgreSQL initialization failed:", error.message);
    process.exitCode = 1;
    await shutdown();
    return;
  }
  if (stopping) return;

  server = app.listen(port, (error) => {
    if (error) {
      console.error(`WarehouseOS could not listen on port ${port}: ${error.message}`);
      process.exitCode = 1;
      void shutdown();
      return;
    }
    if (!stopping) console.log(`WarehouseOS running at http://localhost:${server.address().port}`);
  });
}

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  if (signal) console.log(`${signal} received; closing server and database pool.`);
  if (server) {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeIdleConnections?.();
    });
  }
  await pool.end();
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
void start();
