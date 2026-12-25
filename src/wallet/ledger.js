const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DEFAULT_STORE_PATH = path.join(__dirname, "..", "database", "demo-ledger.json");

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function payloadFingerprint(obj) {
  return crypto.createHash("sha256").update(JSON.stringify(obj)).digest("hex");
}

class DemoWalletLedger {
  constructor(options = {}) {
    this.storePath = options.storePath || DEFAULT_STORE_PATH;
    this.defaultInitialBalance = Number.isFinite(options.defaultInitialBalance)
      ? round2(options.defaultInitialBalance)
      : 1000;
    this.state = this._loadOrInit();
  }

  _loadOrInit() {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.accounts && parsed.idempotency && parsed.entries) {
          return parsed;
        }
      }
    } catch (_) {
      // Ако файлът е повреден при демо тест, падаме към чист state без загуба на процеса
    }

    const fresh = {
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      accounts: {},
      idempotency: {},
      entries: []
    };
    this._persist(fresh);
    return fresh;
  }

  _persist(state = this.state) {
    fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
    const tmpPath = `${this.storePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf8");
    fs.renameSync(tmpPath, this.storePath);
  }

  ensureAccount(playerId, initialCredits = this.defaultInitialBalance) {
    if (!playerId || typeof playerId !== "string") {
      throw new Error("INVALID_PLAYER_ID");
    }
    if (!this.state.accounts[playerId]) {
      this.state.accounts[playerId] = {
        playerId,
        currency: "CRD",
        mode: "DEMO_CREDITS_ONLY",
        balance: round2(initialCredits),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      this._persist();
    }
    return { ...this.state.accounts[playerId] };
  }

  getBalance(playerId) {
    const acc = this.ensureAccount(playerId);
    return acc.balance;
  }

  postEntry({
    idempotencyKey,
    playerId,
    type, // "STAKE" | "PAYOUT" | "TOPUP_DEMO" | "ADJUSTMENT_DEMO"
    amount,
    referenceId = null,
    meta = {}
  }) {
    if (!idempotencyKey || typeof idempotencyKey !== "string") {
      throw new Error("IDEMPOTENCY_KEY_REQUIRED");
    }
    if (!["STAKE", "PAYOUT", "TOPUP_DEMO", "ADJUSTMENT_DEMO"].includes(type)) {
      throw new Error("INVALID_ENTRY_TYPE");
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      throw new Error("INVALID_AMOUNT");
    }
    const amt = round2(numericAmount);

    const fingerprint = payloadFingerprint({ playerId, type, amount: amt, referenceId });
    const existing = this.state.idempotency[idempotencyKey];

    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        const err = new Error("IDEMPOTENCY_KEY_CONFLICT");
        err.code = "IDEMPOTENCY_KEY_CONFLICT";
        throw err;
      }
      return {
        idempotentReplay: true,
        entry: existing.entry,
        balance: this.getBalance(playerId)
      };
    }

    const account = this.ensureAccount(playerId);
    const beforeBalance = account.balance;
    let afterBalance = beforeBalance;

    if (type === "STAKE") {
      if (beforeBalance < amt) {
        const err = new Error("INSUFFICIENT_DEMO_CREDITS");
        err.code = "INSUFFICIENT_DEMO_CREDITS";
        throw err;
      }
      afterBalance = round2(beforeBalance - amt);
    } else {
      afterBalance = round2(beforeBalance + amt);
    }

    const entry = {
      id: `tx_${crypto.randomUUID()}`,
      idempotencyKey,
      playerId,
      type,
      amount: amt,
      currency: "CRD",
      mode: "DEMO_CREDITS_ONLY",
      beforeBalance,
      afterBalance,
      referenceId,
      meta,
      createdAt: new Date().toISOString()
    };

    account.balance = afterBalance;
    account.updatedAt = entry.createdAt;
    this.state.entries.push(entry);
    this.state.idempotency[idempotencyKey] = {
      fingerprint,
      entry
    };

    this._persist();

    return {
      idempotentReplay: false,
      entry,
      balance: afterBalance
    };
  }

  getHistory(playerId, limit = 50) {
    const filtered = playerId
      ? this.state.entries.filter((e) => e.playerId === playerId)
      : this.state.entries;
    return filtered.slice(-Math.max(1, Number(limit) || 50));
  }
}

module.exports = {
  DemoWalletLedger,
  DEFAULT_STORE_PATH
};
