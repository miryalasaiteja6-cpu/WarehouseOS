function validateStockChange(quantity) {
  if (!Number.isInteger(quantity) || quantity === 0 || Math.abs(quantity) > 100_000) {
    return "Stock change must be a non-zero whole number up to 100,000 units.";
  }
  return null;
}

function validateOrderPayload(payload) {
  const customer = typeof payload?.customer === "string" ? payload.customer.trim() : "";
  if (!customer || customer.length > 60 || !Number.isInteger(payload?.items) ||
      payload.items < 1 || payload.items > 999 ||
      !["Standard", "Medium", "High"].includes(payload?.priority)) {
    return "Provide an approved customer, 1–999 items, and a valid priority.";
  }
  return null;
}

function validateApprovedNames(names) {
  if (!Array.isArray(names) || names.length < 1 || names.length > 40 ||
      names.some((name) => typeof name !== "string" || !name.trim() || name.trim().length > 60 ||
        name.trim().toLowerCase() === "m.saiteja") ||
      new Set(names.map((name) => name.trim().toLowerCase())).size !== names.length) {
    return "Provide 1–40 unique approved names; the workspace owner cannot be changed.";
  }
  return null;
}

module.exports = { validateStockChange, validateOrderPayload, validateApprovedNames };
