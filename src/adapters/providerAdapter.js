const crypto = require("crypto");

function sha256Hex(rawBody, secret) {
  return crypto
    .createHmac("sha256", String(secret))
    .update(Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ""), "utf8"))
    .digest("hex");
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const normalizedA = a.trim().toLowerCase().replace(/^sha256=/, "");
  const normalizedB = b.trim().toLowerCase().replace(/^sha256=/, "");
  if (!normalizedA || normalizedA.length !== normalizedB.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(normalizedA, "utf8"),
    Buffer.from(normalizedB, "utf8")
  );
}

class ProviderAdapter {
  constructor(options = {}) {
    this.providerId = options.providerId || "INTERNAL_DEMO";
    this.webhookSecret = options.webhookSecret || "";
    this.maxTimestampDriftSec = Number(options.maxTimestampDriftSec) || 300;
  }

  async createLaunchSession(_params) {
    throw new Error("NOT_IMPLEMENTED: createLaunchSession");
  }

  verifyWebhookSignature(rawBody, signatureHeader, timestampSec = null) {
    if (!this.webhookSecret || !signatureHeader) {
      return { valid: false, reason: "MISSING_SECRET_OR_SIGNATURE" };
    }

    if (timestampSec !== null && timestampSec !== undefined) {
      const nowSec = Math.floor(Date.now() / 1000);
      const ts = Number(timestampSec);
      if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > this.maxTimestampDriftSec) {
        return { valid: false, reason: "STALE_WEBHOOK_TIMESTAMP" };
      }
    }

    const expectedHex = sha256Hex(rawBody, this.webhookSecret);
    const valid = timingSafeHexEqual(signatureHeader, expectedHex);
    return valid ? { valid: true } : { valid: false, reason: "INVALID_SIGNATURE" };
  }
}

class DemoWalletBridgeAdapter extends ProviderAdapter {
  constructor(options = {}) {
    super(options);
    if (!options.ledger) {
      const err = new Error("LEDGER_REQUIRED");
      err.code = "LEDGER_REQUIRED";
      throw err;
    }
    this.ledger = options.ledger;
    this.processedCallbacks = new Map();
    this.roundState = new Map();
  }

  async createLaunchSession({ gameId, playerId, currency = "CRD", locale = "bg" }) {
    if (!gameId || !playerId) {
      const err = new Error("GAME_AND_PLAYER_REQUIRED");
      err.code = "GAME_AND_PLAYER_REQUIRED";
      throw err;
    }
    const sessionId = `sess_${crypto.randomUUID()}`;
    return {
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      providerId: this.providerId,
      sessionId,
      currency,
      locale,
      launchUrl: `/play/${encodeURIComponent(gameId)}?session=${encodeURIComponent(sessionId)}&player=${encodeURIComponent(playerId)}`
    };
  }

  async handleWebhookCallback({
    rawBody,
    signatureHeader,
    timestampSec = null,
    payload
  }) {
    const sigCheck = this.verifyWebhookSignature(rawBody, signatureHeader, timestampSec);
    if (!sigCheck.valid) {
      const err = new Error(`WEBHOOK_${sigCheck.reason}`);
      err.code = `WEBHOOK_${sigCheck.reason}`;
      throw err;
    }

    const event = payload || {};
    const action = String(event.action || "").toLowerCase();
    const transactionId = String(event.transactionId || "").trim();
    const roundId = String(event.roundId || "").trim();
    const playerId = String(event.playerId || "").trim();
    const amount = Number(event.amount);

    if (!["debit", "credit", "rollback"].includes(action)) {
      const err = new Error("UNSUPPORTED_WEBHOOK_ACTION");
      err.code = "UNSUPPORTED_WEBHOOK_ACTION";
      throw err;
    }

    if (!transactionId || !roundId || !playerId) {
      const err = new Error("WEBHOOK_FIELDS_REQUIRED");
      err.code = "WEBHOOK_FIELDS_REQUIRED";
      throw err;
    }

    const callbackKey = `${this.providerId}:${action}:${transactionId}`;
    const existing = this.processedCallbacks.get(callbackKey);
    if (existing) {
      const samePayload =
        existing.roundId === roundId &&
        existing.playerId === playerId &&
        existing.amount === amount;
      if (!samePayload) {
        const err = new Error("WEBHOOK_IDEMPOTENCY_CONFLICT");
        err.code = "WEBHOOK_IDEMPOTENCY_CONFLICT";
        throw err;
      }
      return {
        ...existing.response,
        idempotentReplay: true
      };
    }

    const roundInfo = this.roundState.get(roundId) || {
      stakePosted: false,
      payoutPosted: false,
      rolledBack: false,
      stakeAmount: 0
    };

    let ledgerResult;

    if (action === "debit") {
      if (!Number.isFinite(amount) || amount <= 0) {
        const err = new Error("INVALID_DEBIT_AMOUNT");
        err.code = "INVALID_DEBIT_AMOUNT";
        throw err;
      }
      if (roundInfo.rolledBack) {
        const err = new Error("ROUND_ALREADY_ROLLED_BACK");
        err.code = "ROUND_ALREADY_ROLLED_BACK";
        throw err;
      }
      ledgerResult = this.ledger.postEntry({
        idempotencyKey: `ext:${this.providerId}:debit:${transactionId}`,
        playerId,
        type: "STAKE",
        amount,
        referenceId: roundId,
        meta: { providerId: this.providerId, action: "debit", transactionId }
      });
      roundInfo.stakePosted = true;
      roundInfo.stakeAmount = amount;
    } else if (action === "credit") {
      if (!Number.isFinite(amount) || amount < 0) {
        const err = new Error("INVALID_CREDIT_AMOUNT");
        err.code = "INVALID_CREDIT_AMOUNT";
        throw err;
      }
      if (roundInfo.rolledBack) {
        const err = new Error("ROUND_ALREADY_ROLLED_BACK");
        err.code = "ROUND_ALREADY_ROLLED_BACK";
        throw err;
      }
      if (amount > 0) {
        ledgerResult = this.ledger.postEntry({
          idempotencyKey: `ext:${this.providerId}:credit:${transactionId}`,
          playerId,
          type: "PAYOUT",
          amount,
          referenceId: roundId,
          meta: { providerId: this.providerId, action: "credit", transactionId }
        });
      } else {
        const acc = this.ledger.ensureAccount(playerId);
        ledgerResult = { balance: acc.balance, entry: null, idempotentReplay: false };
      }
      roundInfo.payoutPosted = true;
    } else if (action === "rollback") {
      if (roundInfo.payoutPosted) {
        const err = new Error("CANNOT_ROLLBACK_SETTLED_ROUND");
        err.code = "CANNOT_ROLLBACK_SETTLED_ROUND";
        throw err;
      }
      const refundAmount = Number.isFinite(amount) && amount > 0 ? amount : roundInfo.stakeAmount;
      if (roundInfo.stakePosted && refundAmount > 0) {
        ledgerResult = this.ledger.postEntry({
          idempotencyKey: `ext:${this.providerId}:rollback:${transactionId}`,
          playerId,
          type: "PAYOUT",
          amount: refundAmount,
          referenceId: roundId,
          meta: { providerId: this.providerId, action: "rollback", transactionId }
        });
      } else {
        const acc = this.ledger.ensureAccount(playerId);
        ledgerResult = { balance: acc.balance, entry: null, idempotentReplay: false };
      }
      roundInfo.rolledBack = true;
    }

    this.roundState.set(roundId, roundInfo);

    const response = {
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      providerId: this.providerId,
      action,
      transactionId,
      roundId,
      playerId,
      balance: ledgerResult.balance,
      ledgerEntry: ledgerResult.entry,
      idempotentReplay: false
    };

    this.processedCallbacks.set(callbackKey, {
      roundId,
      playerId,
      amount,
      response
    });

    return response;
  }
}

module.exports = {
  ProviderAdapter,
  DemoWalletBridgeAdapter,
  sha256Hex,
  timingSafeHexEqual
};
