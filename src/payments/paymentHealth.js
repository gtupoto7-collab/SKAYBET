const fs = require("fs");
const path = require("path");

function getPaymentHealthPayload() {
  const db = path.join(__dirname, "..", "..", "database", "payments.json");
  let transactions = 0;

  try {
    const data = JSON.parse(fs.readFileSync(db, "utf8"));
    transactions = Array.isArray(data.transactions) ? data.transactions.length : 0;
  } catch (_) {}

  return {
    ok: true,
    service: "SKAYBET-PAYMENTS",
    mode: process.env.NODE_ENV || "development",
    paymentProvider: process.env.PAYMENT_PROVIDER || null,
    transactions,
    timestamp: new Date().toISOString()
  };
}

function handlePaymentHealth(req, res) {
  const payload = getPaymentHealthPayload();
  const body = JSON.stringify(payload);
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

module.exports = { getPaymentHealthPayload, handlePaymentHealth };
