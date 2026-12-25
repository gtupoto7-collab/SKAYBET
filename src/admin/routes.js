const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DEFAULT_GAMES_PATH = path.join(__dirname, "..", "database", "games-config.json");
const DEFAULT_AUDIT_PATH = path.join(__dirname, "..", "database", "admin-audit.json");

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    }
  } catch (_) {
    // Fallback при липсващ или непълен файл
  }
  return fallback;
}

function sha256Digest(value) {
  return crypto.createHash("sha256").update(String(value), "utf8").digest();
}

function tokensEqualTimingSafe(providedToken, expectedToken) {
  if (!providedToken || !expectedToken) return false;
  const providedDigest = sha256Digest(providedToken);
  const expectedDigest = sha256Digest(expectedToken);
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

class AdminService {
  constructor(options = {}) {
    const resolvedToken =
      typeof options.adminToken === "string" && options.adminToken.trim()
        ? options.adminToken.trim()
        : (process.env.SKAYBET_ADMIN_TOKEN || "").trim();

    if (!resolvedToken) {
      const err = new Error("ADMIN_TOKEN_REQUIRED: Set SKAYBET_ADMIN_TOKEN in environment");
      err.code = "ADMIN_TOKEN_REQUIRED";
      throw err;
    }

    this.gamesPath = options.gamesPath || DEFAULT_GAMES_PATH;
    this.auditPath = options.auditPath || DEFAULT_AUDIT_PATH;
    this.adminToken = resolvedToken;

    this.games = readJsonSafe(this.gamesPath, {
      REDVAULT_DEMO: {
        id: "REDVAULT_DEMO",
        name: "RedVault 3x3 Demo",
        engine: "rngEngine-hmac-sha256",
        mode: "DEMO_CREDITS_ONLY",
        realMoneyEnabled: false,
        enabled: true,
        updatedAt: new Date().toISOString()
      }
    });
    writeJsonAtomic(this.gamesPath, this.games);

    this.auditLog = readJsonSafe(this.auditPath, []);
    if (!Array.isArray(this.auditLog)) this.auditLog = [];
  }

  verifyToken(providedToken) {
    return tokensEqualTimingSafe(providedToken, this.adminToken);
  }

  recordAudit({ actor, action, target = null, details = {}, outcome = "ALLOWED" }) {
    const entry = {
      id: `aud_${crypto.randomUUID()}`,
      actor: actor || "admin-demo",
      action,
      target,
      outcome,
      details,
      timestamp: new Date().toISOString()
    };
    this.auditLog.push(entry);
    writeJsonAtomic(this.auditPath, this.auditLog);
    return entry;
  }

  listGames() {
    return Object.values(this.games);
  }

  setGameStatus(gameId, enabled, actor = "admin-demo") {
    const game = this.games[gameId];
    if (!game) {
      this.recordAudit({
        actor,
        action: "GAME_STATUS_UPDATE",
        target: gameId,
        outcome: "NOT_FOUND",
        details: { requestedEnabled: Boolean(enabled) }
      });
      const err = new Error("GAME_NOT_FOUND");
      err.code = "GAME_NOT_FOUND";
      throw err;
    }

    const previousEnabled = game.enabled;
    game.enabled = Boolean(enabled);
    game.updatedAt = new Date().toISOString();
    writeJsonAtomic(this.gamesPath, this.games);

    const audit = this.recordAudit({
      actor,
      action: "GAME_STATUS_UPDATE",
      target: gameId,
      outcome: "ALLOWED",
      details: { previousEnabled, enabled: game.enabled }
    });

    return { game: { ...game }, audit };
  }

  getAuditLog(limit = 50) {
    const safeLimit = Math.max(1, Math.min(500, Number(limit) || 50));
    return this.auditLog.slice(-safeLimit);
  }
}

function extractBearerToken(req) {
  const auth = req.headers["authorization"] || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  const headerToken = req.headers["x-admin-token"];
  return typeof headerToken === "string" ? headerToken.trim() : "";
}

function createAdminHandler(adminService, readJsonBody, sendJson, catalog = null, options = {}) {
  const maxFailedAttempts = Number(options.maxFailedAttempts) || 5;
  const windowMs = Number(options.windowMs) || 60 * 1000;
  const demoslotAdapter = options.demoslotAdapter || null;
  const failedAttempts = new Map();

  function getClientKey(req) {
    const xff = req.headers["x-forwarded-for"];
    if (typeof xff === "string" && xff.trim()) {
      return xff.split(",")[0].trim();
    }
    return req.socket?.remoteAddress || "unknown";
  }

  function checkRateLimit(key, now = Date.now()) {
    const record = failedAttempts.get(key);
    if (!record) return { limited: false, retryAfterSec: 0 };
    if (now - record.firstAttemptAt > windowMs) {
      failedAttempts.delete(key);
      return { limited: false, retryAfterSec: 0 };
    }
    if (record.count >= maxFailedAttempts) {
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - record.firstAttemptAt)) / 1000));
      return { limited: true, retryAfterSec };
    }
    return { limited: false, retryAfterSec: 0 };
  }

  function recordFailedAttempt(key, now = Date.now()) {
    const current = failedAttempts.get(key);
    if (!current || now - current.firstAttemptAt > windowMs) {
      failedAttempts.set(key, { count: 1, firstAttemptAt: now });
      return;
    }
    current.count += 1;
  }

  return async function handleAdminRequest(req, res, cleanUrl) {
    const method = req.method || "GET";
    const clientKey = getClientKey(req);
    const now = Date.now();

    const rateState = checkRateLimit(clientKey, now);
    if (rateState.limited) {
      res.setHeader("Retry-After", String(rateState.retryAfterSec));
      adminService.recordAudit({
        actor: clientKey,
        action: "ADMIN_RATE_LIMIT",
        target: cleanUrl,
        outcome: "RATE_LIMITED",
        details: { retryAfterSec: rateState.retryAfterSec, method }
      });
      return sendJson(res, 429, {
        error: "ADMIN_RATE_LIMITED",
        retryAfterSec: rateState.retryAfterSec
      });
    }

    const token = extractBearerToken(req);

    if (!adminService.verifyToken(token)) {
      recordFailedAttempt(clientKey, now);
      adminService.recordAudit({
        actor: clientKey,
        action: "ADMIN_AUTH_CHECK",
        target: cleanUrl,
        outcome: "UNAUTHORIZED",
        details: { method }
      });
      return sendJson(res, 401, { error: "ADMIN_UNAUTHORIZED" });
    }

    failedAttempts.delete(clientKey);

    const actor = typeof req.headers["x-admin-actor"] === "string" && req.headers["x-admin-actor"].trim()
      ? req.headers["x-admin-actor"].trim()
      : "red-software-admin";

    if (method === "GET" && cleanUrl === "/api/admin/games") {
      return sendJson(res, 200, {
        mode: "DEMO_CREDITS_ONLY",
        realMoneyEnabled: false,
        games: adminService.listGames()
      });
    }

    if (method === "POST" && cleanUrl === "/api/admin/providers") {
      if (!catalog) {
        return sendJson(res, 503, { error: "CATALOG_NOT_CONFIGURED" });
      }
      try {
        const body = await readJsonBody(req);
        const provider = catalog.upsertProvider(body);
        const audit = adminService.recordAudit({
          actor,
          action: "CATALOG_PROVIDER_UPSERT",
          target: provider.id,
          outcome: "ALLOWED",
          details: { name: provider.name, enabled: provider.enabled }
        });
        return sendJson(res, 200, {
          mode: "DEMO_CREDITS_ONLY",
          realMoneyEnabled: false,
          provider,
          audit
        });
      } catch (err) {
        const code = err.code || err.message || "ADMIN_PROVIDER_ERROR";
        const status = ["INVALID_JSON", "PROVIDER_ID_AND_NAME_REQUIRED"].includes(code) ? 400 : 500;
        return sendJson(res, status, { error: code });
      }
    }

    if (method === "POST" && cleanUrl === "/api/admin/games") {
      if (!catalog) {
        return sendJson(res, 503, { error: "CATALOG_NOT_CONFIGURED" });
      }
      try {
        const body = await readJsonBody(req);
        const game = catalog.upsertGame(body);
        const audit = adminService.recordAudit({
          actor,
          action: "CATALOG_GAME_UPSERT",
          target: game.id,
          outcome: "ALLOWED",
          details: { providerId: game.providerId, title: game.title, enabled: game.enabled }
        });
        return sendJson(res, 200, {
          mode: "DEMO_CREDITS_ONLY",
          realMoneyEnabled: false,
          game,
          audit
        });
      } catch (err) {
        const code = err.code || err.message || "ADMIN_GAME_UPSERT_ERROR";
        const statusMap = {
          INVALID_JSON: 400,
          GAME_FIELDS_REQUIRED: 400,
          PROVIDER_NOT_FOUND: 404
        };
        return sendJson(res, statusMap[code] || 500, { error: code });
      }
    }

    if (method === "POST" && cleanUrl === "/api/admin/catalog/sync-demoslot") {
      if (!catalog || !demoslotAdapter) {
        return sendJson(res, 503, { error: "DEMOSLOT_SYNC_NOT_CONFIGURED" });
      }
      try {
        const body = await readJsonBody(req);
        const maxPages = Math.max(1, Math.min(20, Number(body.maxPages) || 5));
        const limit = Math.max(1, Math.min(250, Number(body.limit) || 100));
        const provider = typeof body.provider === "string" ? body.provider.trim() : "";

        const syncResult = await demoslotAdapter.syncIntoCatalog(catalog, {
          maxPages,
          limit,
          provider
        });

        const audit = adminService.recordAudit({
          actor,
          action: "DEMOSLOT_CATALOG_SYNC",
          target: "DEMOSLOT",
          outcome: "ALLOWED",
          details: { maxPages, limit, provider, ...syncResult }
        });

        return sendJson(res, 200, {
          mode: "DEMO_CREDITS_ONLY",
          realMoneyEnabled: false,
          sync: syncResult,
          audit
        });
      } catch (err) {
        const code = err.code || err.message || "DEMOSLOT_SYNC_ERROR";
        adminService.recordAudit({
          actor,
          action: "DEMOSLOT_CATALOG_SYNC",
          target: "DEMOSLOT",
          outcome: "ERROR",
          details: { error: code }
        });
        const status = code === "INVALID_JSON" ? 400 : 502;
        return sendJson(res, status, { error: code });
      }
    }

    const gameStatusMatch = cleanUrl.match(/^\/api\/admin\/games\/([^/]+)\/status$/);
    if (method === "PATCH" && gameStatusMatch) {
      try {
        const gameId = decodeURIComponent(gameStatusMatch[1]);
        const body = await readJsonBody(req);
        if (typeof body.enabled !== "boolean") {
          return sendJson(res, 400, { error: "ENABLED_BOOLEAN_REQUIRED" });
        }
        const result = adminService.setGameStatus(gameId, body.enabled, actor);
        return sendJson(res, 200, {
          mode: "DEMO_CREDITS_ONLY",
          realMoneyEnabled: false,
          ...result
        });
      } catch (err) {
        const code = err.code || err.message || "ADMIN_GAME_ERROR";
        const status = code === "INVALID_JSON" ? 400 : code === "GAME_NOT_FOUND" ? 404 : 500;
        return sendJson(res, status, { error: code });
      }
    }

    if (method === "GET" && cleanUrl === "/api/admin/audit") {
      const urlObj = new URL(req.url || "/api/admin/audit", "http://localhost");
      const limit = urlObj.searchParams.get("limit") || "50";
      return sendJson(res, 200, {
        mode: "DEMO_CREDITS_ONLY",
        realMoneyEnabled: false,
        entries: adminService.getAuditLog(limit)
      });
    }

    return false;
  };
}

module.exports = {
  AdminService,
  createAdminHandler,
  tokensEqualTimingSafe
};
