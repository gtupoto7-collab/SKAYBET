const paymentHealth = require("./paymentHealth");
const { registerPaymentRoutes } = require("./index");

function registerAllPaymentRoutes(app) {
  app.use("/api/payments", paymentHealth);
  registerPaymentRoutes(app);
}

module.exports = { registerAllPaymentRoutes };
