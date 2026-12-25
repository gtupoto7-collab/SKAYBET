const { handlePaymentHealth } = require("./paymentHealth");

function registerAllPaymentRoutes(appOrServer) {
  if (appOrServer && typeof appOrServer.use === "function") {
    appOrServer.use("/api/payments/health", (_req, res) => {
      const { getPaymentHealthPayload } = require("./paymentHealth");
      res.status(200).json(getPaymentHealthPayload());
    });
  }
}

module.exports = {
  registerAllPaymentRoutes,
  handlePaymentHealth
};
