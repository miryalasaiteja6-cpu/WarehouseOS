const assert = require("node:assert/strict");
const test = require("node:test");
const {
  validateApprovedNames,
  validateOrderPayload,
  validateStockChange,
} = require("../validation");

test("stock changes must be non-zero whole numbers within the limit", () => {
  assert.equal(validateStockChange(1), null);
  assert.equal(validateStockChange(-10), null);
  assert.notEqual(validateStockChange(0), null);
  assert.notEqual(validateStockChange(1.5), null);
  assert.notEqual(validateStockChange(100_001), null);
});

test("orders require a customer, a bounded item count, and a supported priority", () => {
  assert.equal(validateOrderPayload({ customer: "Rushi", items: 1, priority: "High" }), null);
  assert.notEqual(validateOrderPayload({ customer: "", items: 1, priority: "High" }), null);
  assert.notEqual(validateOrderPayload({ customer: "Rushi", items: 0, priority: "High" }), null);
  assert.notEqual(validateOrderPayload({ customer: "Rushi", items: 1, priority: "Urgent" }), null);
});

test("approved names must be unique, bounded, and cannot replace the owner", () => {
  assert.equal(validateApprovedNames(["Rushi", "Priya"]), null);
  assert.notEqual(validateApprovedNames(["Rushi", "rushi"]), null);
  assert.notEqual(validateApprovedNames(["M.Saiteja"]), null);
  assert.notEqual(validateApprovedNames(Array(41).fill("Name")), null);
});
