const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();

router.get("/health", (_req, res) => {
  let transactions = 0;

  const db = path.join(
    __dirname,
    "..",
    "..",
    "database",
    "payments.json"
  );

  try {
    if (fs.existsSync(db)) {
      const data = JSON.parse(
        fs.readFileSync(db, "utf8")
      );

      if (Array.isArray(data.transactions)) {
        transactions = data.transactions.length;
      }
    }
  } catch (_) {}

  res.status(200).json({
    ok: true,
    service: "SKAYBET",
    status: "online",
    transactions,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
