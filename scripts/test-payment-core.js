const {
  createPayment,
  getPayment
} = require("../src/payments/paymentStore");

const payment = createPayment({
  userId: "TEST_USER",
  amount: 10,
  currency: "EUR"
});

const loaded = getPayment(payment.id);

if (!loaded) {
  throw new Error("PAYMENT_CREATE_TEST_FAILED");
}

if (loaded.status !== "pending") {
  throw new Error("PAYMENT_STATUS_TEST_FAILED");
}

console.log("PAYMENT CORE TEST: OK");
console.log("ID:", loaded.id);
console.log("STATUS:", loaded.status);
console.log("AMOUNT:", loaded.amount);
console.log("CURRENCY:", loaded.currency);
