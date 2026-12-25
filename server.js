const { registerAllPaymentRoutes, handlePaymentHealth } = require("./src/payments/registerAll");
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const { DemoWalletLedger } = require("./src/wallet/ledger");
const { playRedVaultDemo } = require("./src/games/redVaultGame");
const { AdminService, createAdminHandler } = require("./src/admin/routes");
const { ProvidersCatalog } = require("./src/catalog/providersStore");

const PORT = process.env.PORT || 8080;
const PUBLIC_DIR = path.join(__dirname, "public");

const ledger = new DemoWalletLedger();
const adminService = new AdminService();
const catalog = new ProvidersCatalog();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let bytes = 0;

    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        reject(new Error("BODY_TOO_LARGE"));
        req.destroy();
        return;
      }
      raw += chunk.toString("utf8");
    });

    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error("INVALID_JSON"));
      }
    });

    req.on("error", reject);
  });
}

const handleAdminRequest = createAdminHandler(adminService, readJsonBody, sendJson, catalog);


const ORIGINALS_ROOT = path.resolve(__dirname, "games", "originals");
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};


const PUBLIC_ROOT = path.resolve(__dirname, "public");
const PUBLIC_MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

function servePublicStatic(req, res, cleanUrl) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (cleanUrl === "/api" || cleanUrl.startsWith("/api/")) return false;
  if (cleanUrl === "/games/originals" || cleanUrl.startsWith("/games/originals/")) return false;
  if (cleanUrl === "/demo-games") cleanUrl = "/demo-games/";

  let relPath = cleanUrl.replace(/^\/+/, "");
  if (!relPath) relPath = "index.html";

  let filePath = path.resolve(PUBLIC_ROOT, relPath);
  if (filePath !== PUBLIC_ROOT && !filePath.startsWith(PUBLIC_ROOT + path.sep)) {
    res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "FORBIDDEN_PATH" }));
    return true;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return false;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": PUBLIC_MIME_TYPES[ext] || "application/octet-stream" });
  if (req.method === "HEAD") {
    res.end();
  } else {
    fs.createReadStream(filePath).pipe(res);
  }
  return true;
}

function serveOriginalsStatic(req, res, cleanUrl) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (cleanUrl !== "/games/originals" && !cleanUrl.startsWith("/games/originals/")) {
    return false;
  }

  let relPath = cleanUrl.slice("/games/originals".length).replace(/^\/+/, "");
  if (!relPath) relPath = "engine/index.html";

  let filePath = path.resolve(ORIGINALS_ROOT, relPath);
  if (filePath !== ORIGINALS_ROOT && !filePath.startsWith(ORIGINALS_ROOT + path.sep)) {
    res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "FORBIDDEN_PATH" }));
    return true;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "ORIGINALS_ASSET_NOT_FOUND" }));
    return true;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
  if (req.method === "HEAD") {
    res.end();
  } else {
    fs.createReadStream(filePath).pipe(res);
  }
  return true;
}

const server = http.createServer(async (req, res) => {
  const __payUrlPath = (req.url || "").split("?")[0];
  if (req.method === "GET" && __payUrlPath === "/api/payments/health") {
    return handlePaymentHealth(req, res);
  }

  const method = req.method || "GET";
  const urlObj = new URL(req.url || "/", "http://localhost");
  const cleanUrl = urlObj.pathname;
  if (serveOriginalsStatic(req, res, cleanUrl)) return;
  if (servePublicStatic(req, res, cleanUrl)) return;

  if (cleanUrl.startsWith("/api/admin/")) {
    const handled = await handleAdminRequest(req, res, cleanUrl);
    if (handled !== false) return;
  }

  if (method === "GET" && cleanUrl === "/api/health") {
    return sendJson(res, 200, {
      project: "SKAYBET CASINO OFFICAL",
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      timestamp: new Date().toISOString()
    });
  }

  if (method === "GET" && cleanUrl === "/api/catalog/providers") {
    return sendJson(res, 200, {
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      providers: catalog.listProviders()
    });
  }

  if (method === "GET" && cleanUrl === "/api/catalog/games") {
    const providerId = urlObj.searchParams.get("providerId") || undefined;
    const enabledParam = urlObj.searchParams.get("enabled");
    const filters = {};
    if (providerId) filters.providerId = providerId;
    if (enabledParam === "true") filters.enabled = true;
    if (enabledParam === "false") filters.enabled = false;

    return sendJson(res, 200, {
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      games: catalog.listGames(filters)
    });
  }

  const walletMatch = cleanUrl.match(/^\/api\/demo\/wallet\/([^/]+)$/);
  if (method === "GET" && walletMatch) {
    const playerId = decodeURIComponent(walletMatch[1]);
    try {
      const account = ledger.ensureAccount(playerId);
      const history = ledger.getHistory(playerId, 20);
      return sendJson(res, 200, {
        mode: "DEMO_CREDITS_ONLY",
        realMoneyEnabled: false,
        account,
        history
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || "WALLET_ERROR" });
    }
  }

  if (method === "POST" && cleanUrl === "/api/demo/spin") {
    try {
      const gameState = adminService.games.REDVAULT_DEMO;
      if (!gameState || !gameState.enabled) {
        return sendJson(res, 423, { error: "GAME_DISABLED_BY_ADMIN" });
      }

      const body = await readJsonBody(req);
      const playerId = typeof body.playerId === "string" && body.playerId.trim()
        ? body.playerId.trim()
        : "player-demo-1";
      const stakeCredits = Number(body.stakeCredits);
      const clientSeed = typeof body.clientSeed === "string" && body.clientSeed.trim()
        ? body.clientSeed.trim()
        : "demo-client";
      const nonce = Number.isInteger(body.nonce) && body.nonce > 0 ? body.nonce : 1;

      const headerKey = req.headers["idempotency-key"];
      const idempotencyKey =
        (typeof headerKey === "string" && headerKey.trim()) ||
        (typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()) ||
        null;

      if (!idempotencyKey) {
        return sendJson(res, 400, { error: "IDEMPOTENCY_KEY_REQUIRED" });
      }

      if (!Number.isFinite(stakeCredits) || stakeCredits <= 0) {
        return sendJson(res, 400, { error: "INVALID_DEMO_STAKE" });
      }

      const roundId = `rnd_${crypto.randomUUID()}`;

      const stakeTx = ledger.postEntry({
        idempotencyKey: `${idempotencyKey}:stake`,
        playerId,
        type: "STAKE",
        amount: stakeCredits,
        referenceId: roundId,
        meta: { game: "REDVAULT_DEMO", nonce }
      });

      const spin = playRedVaultDemo({
        stakeCredits,
        clientSeed,
        nonce
      });

      let payoutTx = null;
      let finalBalance = stakeTx.balance;

      if (spin.payoutCredits > 0) {
        payoutTx = ledger.postEntry({
          idempotencyKey: `${idempotencyKey}:payout`,
          playerId,
          type: "PAYOUT",
          amount: spin.payoutCredits,
          referenceId: roundId,
          meta: { game: "REDVAULT_DEMO", winType: spin.winType, nonce }
        });
        finalBalance = payoutTx.balance;
      }

      return sendJson(res, 200, {
        mode: "DEMO_CREDITS_ONLY",
        realMoneyEnabled: false,
        roundId,
        playerId,
        idempotentReplay: Boolean(stakeTx.idempotentReplay && (!payoutTx || payoutTx.idempotentReplay)),
        balance: finalBalance,
        stakeTx: stakeTx.entry,
        payoutTx: payoutTx ? payoutTx.entry : null,
        spin
      });
    } catch (err) {
      const code = err.code || err.message || "SPIN_ERROR";
      const statusMap = {
        BODY_TOO_LARGE: 413,
        INVALID_JSON: 400,
        IDEMPOTENCY_KEY_REQUIRED: 400,
        INVALID_DEMO_STAKE: 400,
        INSUFFICIENT_DEMO_CREDITS: 409,
        IDEMPOTENCY_KEY_CONFLICT: 409
      };
      return sendJson(res, statusMap[code] || 500, { error: code });
    }
  }

  if (method !== "GET" && method !== "HEAD") {
    return sendJson(res, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  const relPath = cleanUrl === "/" ? "index.html" : cleanUrl.replace(/^\/+/, "");
  const filePath = path.join(PUBLIC_DIR, relPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`SKAYBET CASINO OFFICAL running at http://localhost:${PORT}`);
});
