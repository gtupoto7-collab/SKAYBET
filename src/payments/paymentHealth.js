const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();

router.get("/health", (_req, res) => {
  const db = path.join(__dirname, "..", "..", "database", "payments.json");
  let transactions = 0;

  try {
    const data = JSON.parse(fs.readFileSync(db, "utf8"));
    transactions = Array.isArray(data.transactions) ? data.transactions.length : 0;
  } catch (_) {}

  res.json({
    ok: true,
    service: "SKAYBET-PAYMENTS",
    mode: process.env.NODE_ENV || "development",
    paymentProvider: process.env.PAYMENT_PROVIDER || null,
    transactions,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
