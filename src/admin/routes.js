const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DEFAULT_GAMES_PATH = path.join(__dirname, "..", "database", "games-config.json");
const DEFAULT_AUDIT_PATH = path.join(__dirname, "..", "database", "admin-audit.json");
const DEFAULT_ADMIN_TOKEN = process.env.SKAYBET_ADMIN_TOKEN || "dev-admin-token-change-me";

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

class AdminService {
  constructor(options = {}) {
    this.gamesPath = options.gamesPath || DEFAULT_GAMES_PATH;
    this.auditPath = options.auditPath || DEFAULT_AUDIT_PATH;
    this.adminToken = options.adminToken || DEFAULT_ADMIN_TOKEN;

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

function createAdminHandler(adminService, readJsonBody, sendJson) {
  return async function handleAdminRequest(req, res, cleanUrl) {
    const method = req.method || "GET";
    const token = extractBearerToken(req);

    if (!token || token !== adminService.adminToken) {
      adminService.recordAudit({
        actor: req.socket?.remoteAddress || "unknown",
        action: "ADMIN_AUTH_CHECK",
        target: cleanUrl,
        outcome: "UNAUTHORIZED",
        details: { method }
      });
      return sendJson(res, 401, { error: "ADMIN_UNAUTHORIZED" });
    }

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
  createAdminHandler
};
