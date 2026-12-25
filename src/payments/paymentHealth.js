const fs = require("fs");
const path = require("path");

function getPaymentHealthPayload() {
  const db = path.join(__dirname, "..", "..", "database", "payments.json");
  let transactions = 0;

  try {
    if (fs.existsSync(db)) {
      const data = JSON.parse(fs.readFileSync(db, "utf8"));
      if (Array.isArray(data.transactions)) {
        transactions = data.transactions.length;
      }
    }
  } catch (_) {}

  return {
    ok: true,
    service: "SKAYBET",
    status: "online",
    transactions,
    timestamp: new Date().toISOString()
  };
}

function handlePaymentHealth(_req, res) {
  const body = JSON.stringify(getPaymentHealthPayload());
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

module.exports = { getPaymentHealthPayload, handlePaymentHealth };
