const DEFAULT_BASE_URL = "https://www.demoslot.com";

function normalizeProviderId(name) {
  return String(name || "DEMOSLOT_PARTNER")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "DEMOSLOT_PARTNER";
}

function normalizeGameRecord(raw, fallbackProviderId = "DEMOSLOT_PARTNER") {
  const providerName = raw.provider || raw.vendor || raw.studio || fallbackProviderId;
  const providerId = raw.providerId || normalizeProviderId(providerName);
  const title = raw.title || raw.name || "Untitled Demo Game";
  const slug = raw.slug || raw.id || title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return {
    id: String(raw.id || `ds_${slug}`),
    providerId,
    providerName: String(providerName).trim(),
    title: String(title).trim(),
    category: String(raw.category || "slots").toLowerCase(),
    enabled: raw.enabled !== false,
    demoOnly: true,
    source: "DEMOSLOT",
    embedUrl: raw.embedUrl || raw.iframeUrl || raw.url || null,
    thumbnailUrl: raw.thumbnailUrl || raw.image || null,
    rtpTheoreticalNote: "DEMOSLOT_FREE_DEMO_ONLY"
  };
}

class DemoslotAdapter {
  constructor(options = {}) {
    this.baseUrl = (options.baseUrl || process.env.DEMOSLOT_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.partnerKey = options.partnerKey || process.env.DEMOSLOT_PARTNER_KEY || "";
    this.fetchImpl = options.fetchImpl || globalThis.fetch;
  }

  async fetchCatalogPage({ page = 1, limit = 100, provider = "", q = "" } = {}) {
    if (typeof this.fetchImpl !== "function") {
      const err = new Error("FETCH_NOT_AVAILABLE");
      err.code = "FETCH_NOT_AVAILABLE";
      throw err;
    }

    const params = new URLSearchParams({
      page: String(Math.max(1, Number(page) || 1)),
      limit: String(Math.max(1, Math.min(250, Number(limit) || 100)))
    });
    if (provider) params.set("provider", String(provider));
    if (q) params.set("q", String(q));

    const headers = { Accept: "application/json" };
    if (this.partnerKey) {
      headers["Authorization"] = `Bearer ${this.partnerKey}`;
      headers["X-Partner-Key"] = this.partnerKey;
    }

    const endpoint = `${this.baseUrl}/api/partner/games?${params.toString()}`;
    const res = await this.fetchImpl(endpoint, { headers });
    if (!res.ok) {
      const err = new Error(`DEMOSLOT_HTTP_${res.status}`);
      err.code = `DEMOSLOT_HTTP_${res.status}`;
      throw err;
    }

    const payload = await res.json();
    const rawGames = Array.isArray(payload) ? payload : (payload.games || payload.items || []);
    const games = rawGames.map((item) => normalizeGameRecord(item));

    const providersMap = new Map();
    for (const g of games) {
      if (!providersMap.has(g.providerId)) {
        providersMap.set(g.providerId, {
          id: g.providerId,
          name: g.providerName,
          enabled: true,
          apiUrl: `${this.baseUrl}/api/partner/games`,
          apiUrl: `${this.baseUrl}/api/partner/games`,
          integrationType: "DEMOSLOT_DEMO_FEED",
          certifiedForRealMoney: false
        });
      }
    }

    return {
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      page: Number(page) || 1,
      totalPages: Number(payload.totalPages || payload.pages || 1),
      providers: Array.from(providersMap.values()),
      games
    };
  }

  async syncIntoCatalog(catalog, { maxPages = 5, limit = 100, provider = "" } = {}) {
    let page = 1;
    let totalPages = 1;
    let syncedProviders = 0;
    let syncedGames = 0;

    while (page <= totalPages && page <= maxPages) {
      const batch = await this.fetchCatalogPage({ page, limit, provider });
      totalPages = batch.totalPages || 1;

      for (const p of batch.providers) {
        catalog.upsertProvider(p);
        syncedProviders += 1;
      }

      for (const g of batch.games) {
        catalog.upsertGame(g);
        syncedGames += 1;
      }

      page += 1;
    }

    return {
      mode: "DEMO_CREDITS_ONLY",
      realMoneyEnabled: false,
      source: "DEMOSLOT",
      pagesProcessed: page - 1,
      syncedProviders,
      syncedGames
    };
  }
}

module.exports = {
  DemoslotAdapter,
  normalizeProviderId,
  normalizeGameRecord
};
