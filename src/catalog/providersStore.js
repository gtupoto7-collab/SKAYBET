const fs = require("fs");
const path = require("path");

const DEFAULT_CATALOG_PATH = path.join(__dirname, "..", "database", "catalog.json");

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
    // Fallback при липсващ файл
  }
  return fallback;
}

class ProvidersCatalog {
  constructor(catalogPath = DEFAULT_CATALOG_PATH) {
    this.catalogPath = catalogPath;
    this.data = readJsonSafe(this.catalogPath, {
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      providers: {
        RED_VAULT_STUDIO: {
          id: "RED_VAULT_STUDIO",
          name: "RedVault Studio (Internal Demo)",
          enabled: true,
          integrationType: "INTERNAL_RNG_DEMO",
          certifiedForRealMoney: false
        }
      },
      games: {
        REDVAULT_DEMO: {
          id: "REDVAULT_DEMO",
          providerId: "RED_VAULT_STUDIO",
          title: "RedVault 3x3 Demo",
          category: "slots",
          enabled: true,
          demoOnly: true,
          rtpTheoreticalNote: "DEMO_SIMULATION_ONLY"
        }
      }
    });
    writeJsonAtomic(this.catalogPath, this.data);
  }

  listProviders() {
    return Object.values(this.data.providers);
  }

  upsertProvider(provider) {
    if (!provider || !provider.id || !provider.name) {
      const err = new Error("PROVIDER_ID_AND_NAME_REQUIRED");
      err.code = "PROVIDER_ID_AND_NAME_REQUIRED";
      throw err;
    }
    this.data.providers[provider.id] = {
      id: String(provider.id).trim(),
      name: String(provider.name).trim(),
      enabled: provider.enabled !== false,
      integrationType: provider.integrationType || "DEMO_CATALOG",
      certifiedForRealMoney: false,
      updatedAt: new Date().toISOString()
    };
    writeJsonAtomic(this.catalogPath, this.data);
    return this.data.providers[provider.id];
  }

  listGames(filters = {}) {
    let list = Object.values(this.data.games);
    if (filters.providerId) {
      list = list.filter((g) => g.providerId === filters.providerId);
    }
    if (typeof filters.enabled === "boolean") {
      list = list.filter((g) => g.enabled === filters.enabled);
    }
    return list;
  }

  upsertGame(game) {
    if (!game || !game.id || !game.providerId || !game.title) {
      const err = new Error("GAME_FIELDS_REQUIRED");
      err.code = "GAME_FIELDS_REQUIRED";
      throw err;
    }
    if (!this.data.providers[game.providerId]) {
      const err = new Error("PROVIDER_NOT_FOUND");
      err.code = "PROVIDER_NOT_FOUND";
      throw err;
    }
    this.data.games[game.id] = {
      id: String(game.id).trim(),
      providerId: String(game.providerId).trim(),
      title: String(game.title).trim(),
      category: game.category || "slots",
      enabled: game.enabled !== false,
      demoOnly: true,
      rtpTheoreticalNote: game.rtpTheoreticalNote || "DEMO_SIMULATION_ONLY",
      updatedAt: new Date().toISOString()
    };
    writeJsonAtomic(this.catalogPath, this.data);
    return this.data.games[game.id];
  }

  getGame(gameId) {
    return this.data.games[gameId] || null;
  }
}

module.exports = { ProvidersCatalog };
