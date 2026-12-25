class PaymentProvider {
  constructor(name) {
    this.name = name;
  }
  async createCheckout() {
    throw new Error(`PAYMENT_PROVIDER_NOT_CONFIGURED:${this.name}`);
  }
  verifyWebhook() {
    throw new Error(`WEBHOOK_VERIFIER_NOT_CONFIGURED:${this.name}`);
  }
  async getPaymentStatus() {
    throw new Error(`STATUS_CHECK_NOT_CONFIGURED:${this.name}`);
  }
}

module.exports = { PaymentProvider };
