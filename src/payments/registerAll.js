let paymentHealthMod = {};
try {
  paymentHealthMod = require("./paymentHealth");
} catch (_) {
  paymentHealthMod = {};
}

function getPaymentHealthPayload() {
  if (typeof paymentHealthMod.getPaymentHealthPayload === "function") {
    return paymentHealthMod.getPaymentHealthPayload();
  }
  return {
    ok: true,
    service: "skaybet",
    mode: "demo-only",
    realMoneyGaming: false,
    uptimeSec: Math.floor(process.uptime())
  };
}

function handlePaymentHealth(_req, res) {
  const payload = JSON.stringify(getPaymentHealthPayload());
  if (typeof res.writeHead === "function") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });
  } else if (typeof res.status === "function") {
    res.status(200);
  }
  if (typeof res.end === "function") {
    return res.end(payload);
  }
  if (typeof res.json === "function") {
    return res.json(JSON.parse(payload));
  }
}

function registerAllPaymentRoutes(appOrServer) {
  if (appOrServer && typeof appOrServer.use === "function") {
    appOrServer.use("/api/payments/health", handlePaymentHealth);
  }
}

module.exports = {
  registerAllPaymentRoutes,
  handlePaymentHealth,
  getPaymentHealthPayload
};
