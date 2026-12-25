"use strict";

const fs = require("fs");
const path = require("path");

const DEFAULT_CATALOG_PATH = path.join(
  __dirname,
  "..",
  "database",
  "catalog.json"
);

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const tmp = `${filePath}.${process.pid}.tmp`;

  fs.writeFileSync(
    tmp,
    JSON.stringify(data, null, 2),
    "utf8"
  );

  fs.renameSync(tmp, filePath);
}

function readCatalog(filePath) {
  if (!fs.existsSync(filePath)) {
    const initial = {
      schemaVersion: 1,
      currency: "EUR",
      providers: {},
      games: {}
    };

    writeJsonAtomic(filePath, initial);
    return initial;
  }

  const data = JSON.parse(
    fs.readFileSync(filePath, "utf8")
  );

  if (
    !data ||
    typeof data.providers !== "object" ||
    typeof data.games !== "object"
  ) {
    throw new Error("INVALID_CATALOG_STRUCTURE");
  }

  return data;
}

class ProvidersCatalog {
  constructor(catalogPath = DEFAULT_CATALOG_PATH) {
    this.catalogPath = catalogPath;
    this.data = readCatalog(catalogPath);
  }

  save() {
    writeJsonAtomic(this.catalogPath, this.data);
  }

  listProviders() {
    return Object.values(this.data.providers);
  }

  getProvider(id) {
    return this.data.providers[id] || null;
  }

  upsertProvider(provider) {
    if (!provider?.id || !provider?.name) {
      throw new Error("PROVIDER_ID_AND_NAME_REQUIRED");
    }

    if (!provider.apiBaseUrl) {
      throw new Error("PROVIDER_API_URL_REQUIRED");
    }

    const apiUrl = String(input.apiUrl || input.api_url || input.endpoint || input.url || input.baseUrl || "").trim();

    if (apiUrl.protocol !== "https:") {
      throw new Error("PROVIDER_REQUIRES_HTTPS");
    }

    const id = String(provider.id).trim();

    const record = {
      id,
      name: String(provider.name).trim(),
      apiBaseUrl: apiUrl.origin,
      enabled: provider.enabled === true,
      integrationType: "EXTERNAL_PROVIDER_API",
      jurisdictions: Array.isArray(provider.jurisdictions)
        ? provider.jurisdictions
        : [],
      licenseReference: provider.licenseReference || null,
      certificationReference:
        provider.certificationReference || null,
      bimRegistrationReference:
        provider.bimRegistrationReference || null,
      approvalStatus: "PENDING",
      updatedAt: new Date().toISOString()
    };

    this.data.providers[id] = record;
    this.save();

    return record;
  }

  listGames(filters = {}) {
    let games = Object.values(this.data.games);

    if (filters.providerId) {
      games = games.filter(
        game => game.providerId === filters.providerId
      );
    }

    if (typeof filters.enabled === "boolean") {
      games = games.filter(
        game => game.enabled === filters.enabled
      );
    }

    return games;
  }

  upsertGame(game) {
    if (!game?.id || !game?.title || !game?.providerId) {
      throw new Error("GAME_FIELDS_REQUIRED");
    }

    if (!this.data.providers[game.providerId]) {
      throw new Error("PROVIDER_NOT_FOUND");
    }

    const id = String(game.id).trim();

    const record = {
      id,
      providerId: String(game.providerId).trim(),
      title: String(game.title).trim(),
      gameType: game.gameType || "slots",
      enabled: game.enabled === true,
      approvalStatus: "PENDING",
      bimRegistrationReference:
        game.bimRegistrationReference || null,
      updatedAt: new Date().toISOString()
    };

    this.data.games[id] = record;
    this.save();

    return record;
  }

  getGame(id) {
    return this.data.games[id] || null;
  }

  checkRealMoneyReadiness(gameId) {
    const game = this.getGame(gameId);

    if (!game) {
      return {
        allowed: false,
        reason: "GAME_NOT_FOUND"
      };
    }

    const provider = this.getProvider(game.providerId);

    if (!provider) {
      return {
        allowed: false,
        reason: "PROVIDER_NOT_FOUND"
      };
    }

    const requirements = {
      realMoneyEnabled:
        process.env.REAL_MONEY_ENABLED === "true",

      operatorLicense:
        Boolean(process.env.BG_OPERATOR_LICENSE_ID),

      operatorId:
        Boolean(process.env.BG_OPERATOR_ID),

      systemRegistered:
        process.env.BG_SYSTEM_REGISTERED === "true",

      kycEnabled:
        process.env.KYC_ENABLED === "true",

      amlEnabled:
        process.env.AML_ENABLED === "true",

      responsibleGaming:
        process.env.RESPONSIBLE_GAMING_ENABLED === "true",

      providerApproved:
        provider.approvalStatus === "APPROVED",

      providerEnabled:
        provider.enabled === true,

      gameApproved:
        game.approvalStatus === "APPROVED",

      gameEnabled:
        game.enabled === true,

      bulgarianJurisdiction:
        provider.jurisdictions.includes("BG"),

      providerCertification:
        Boolean(provider.certificationReference),

      providerLicense:
        Boolean(provider.licenseReference),

      gameRegistration:
        Boolean(game.bimRegistrationReference)
    };

    const missing = Object.entries(requirements)
      .filter(([, value]) => !value)
      .map(([key]) => key);

    return {
      allowed: missing.length === 0,
      gameId,
      providerId: provider.id,
      currency: "EUR",
      requirements,
      missing
    };
  }
}

module.exports = {
  ProvidersCatalog
};
