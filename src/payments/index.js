const paymentApi =
  require("./paymentApi");

const checkoutApi =
  require("./checkoutApi");

const paymentWebhook =
  require("./paymentWebhook");

function registerPaymentRoutes(app) {
  app.use("/api/payments", paymentApi);
  app.use("/api/payments", checkoutApi);
  app.use("/api/payments", paymentWebhook);
}

module.exports = {
  registerPaymentRoutes
};
