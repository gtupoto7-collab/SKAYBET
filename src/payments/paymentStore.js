const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DB = path.join(__dirname, "..", "..", "database", "payments.json");

function load() {
  try {
    return JSON.parse(fs.readFileSync(DB, "utf8"));
  } catch {
    return { transactions: [] };
  }
}

function save(data) {
  fs.mkdirSync(path.dirname(DB), { recursive: true });

  const tmp = `${DB}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, DB);
}

function createPayment({ userId, amount, currency = "EUR" }) {
  if (!userId) throw new Error("USER_ID_REQUIRED");

  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error("INVALID_AMOUNT");
  }

  if (numericAmount > 10000) {
    throw new Error("AMOUNT_LIMIT_EXCEEDED");
  }

  const data = load();

  const payment = {
    id: `PAY_${crypto.randomUUID()}`,
    userId: String(userId),
    amount: Number(numericAmount.toFixed(2)),
    currency: String(currency).toUpperCase(),
    status: "pending",
    provider: null,
    providerPaymentId: null,
    createdAt: new Date().toISOString(),
    confirmedAt: null
  };

  data.transactions.push(payment);
  save(data);

  return payment;
}

function getPayment(id) {
  return load().transactions.find((x) => x.id === id) || null;
}

function listPayments(userId) {
  return load().transactions.filter(
    (x) => String(x.userId) === String(userId)
  );
}

function confirmPayment(id, provider, providerPaymentId) {
  const data = load();

  const payment = data.transactions.find((x) => x.id === id);

  if (!payment) {
    throw new Error("PAYMENT_NOT_FOUND");
  }

  if (payment.status === "confirmed") {
    return payment;
  }

  payment.status = "confirmed";
  payment.provider = provider;
  payment.providerPaymentId = providerPaymentId || null;
  payment.confirmedAt = new Date().toISOString();

  save(data);

  return payment;
}

module.exports = {
  createPayment,
  getPayment,
  listPayments,
  confirmPayment
};
