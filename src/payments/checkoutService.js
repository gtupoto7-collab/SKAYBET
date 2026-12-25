const crypto = require("crypto");
const {
  createPayment
} = require("./paymentStore");

function createCheckoutRequest({
  userId,
  amount,
  currency = "EUR"
}) {
  const payment = createPayment({
    userId,
    amount,
    currency
  });

  /*
    Това е provider-neutral checkout request.

    Реалният licensed provider трябва да върне
    собствен checkout URL / invoice ID.

    Не се генерира фалшив payment URL.
  */

  return {
    paymentId: payment.id,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    clientReference: crypto.randomUUID(),
    checkout: null,
    provider: null
  };
}

module.exports = {
  createCheckoutRequest
};
