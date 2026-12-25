const assert = require("assert");
const fs = require("fs");
const path = require("path");
const os = require("os");

const { ProvidersCatalog } = require("../src/catalog/providersStore");
const { DemoslotAdapter } = require("../src/adapters/demoslotAdapter");

(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "skaybet-demoslot-"));
  const catalogPath = path.join(tmpDir, "catalog.json");
  const catalog = new ProvidersCatalog(catalogPath);

  const mockPages = {
    1: {
      page: 1,
      totalPages: 2,
      games: [
        {
          id: "ds-gates-1000",
          provider: "Pragmatic Play",
          title: "Gates of Olympus Demo",
          category: "slots",
          embedUrl: "https://www.demoslot.com/embed/gates-of-olympus"
        },
        {
          id: "ds-roulette-pro",
          provider: "Evolution Demo",
          title: "European Roulette Demo",
          category: "roulette",
          embedUrl: "https://www.demoslot.com/embed/european-roulette"
        }
      ]
    },
    2: {
      page: 2,
      totalPages: 2,
      games: [
        {
          id: "ds-blackjack-vip",
          provider: "Playtech Demo",
          title: "Blackjack VIP Demo",
          category: "blackjack",
          embedUrl: "https://www.demoslot.com/embed/blackjack-vip"
        }
      ]
    }
  };

  const mockFetch = async (url) => {
    const parsed = new URL(url);
    const page = Number(parsed.searchParams.get("page") || "1");
    const data = mockPages[page] || { page, totalPages: 2, games: [] };
    return {
      ok: true,
      status: 200,
      json: async () => data
    };
  };

  const adapter = new DemoslotAdapter({
    partnerKey: "dsk_test_key",
    fetchImpl: mockFetch
  });

  const result = await adapter.syncIntoCatalog(catalog, { maxPages: 5, limit: 100 });

  assert.strictEqual(result.mode, "DEMO_CREDITS_ONLY");
  assert.strictEqual(result.realMoneyEnabled, false);
  assert.strictEqual(result.pagesProcessed, 2);
  assert.strictEqual(result.syncedGames, 3);

  const slots = catalog.listGames({ providerId: "PRAGMATIC_PLAY" });
  assert.strictEqual(slots.length, 1);
  assert.strictEqual(slots[0].demoOnly, true);
  assert.strictEqual(slots[0].source, "DEMOSLOT");

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log("PASS: tests/demoslot-sync.test.js");
})();
