const PROVIDER = String(
  process.env.PAYMENT_PROVIDER || ""
).trim().toLowerCase();

const SUPPORTED = [
  "licensed_provider"
];

function getProviderConfig() {
  if (!PROVIDER) {
    throw new Error("PAYMENT_PROVIDER_NOT_CONFIGURED");
  }

  if (!SUPPORTED.includes(PROVIDER)) {
    throw new Error("PAYMENT_PROVIDER_NOT_SUPPORTED");
  }

  return {
    name: PROVIDER,
    apiKey: process.env.PAYMENT_PROVIDER_API_KEY || "",
    webhookSecret:
      process.env.PAYMENT_PROVIDER_WEBHOOK_SECRET || "",
    baseUrl:
      process.env.PAYMENT_PROVIDER_BASE_URL || ""
  };
}

module.exports = {
  getProviderConfig
};
