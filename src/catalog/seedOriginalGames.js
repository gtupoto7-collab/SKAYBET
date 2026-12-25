"use strict";

const DEFAULT_ORIGINAL_GAMES = [
  {
    id: "skaybet-vault-3x3",
    slug: "redvault-3x3",
    title: "RedVault 3x3",
    studio: "REDVAULT STUDIO",
    provider: "skaybet-originals",
    mode: "DEMO_CREDITS_ONLY",
    path: "/games/originals/engine/",
    rtpTheoretical: 96.4,
    volatility: "medium",
    active: true
  },
  {
    id: "skaybet-ruby-seven",
    slug: "ruby-seven-demo",
    title: "Ruby Seven",
    studio: "REDVAULT STUDIO",
    provider: "skaybet-originals",
    mode: "DEMO_CREDITS_ONLY",
    path: "/demo-games/01-ruby-seven.html",
    rtpTheoretical: 96.1,
    volatility: "high",
    active: true
  },
  {
    id: "skaybet-pernik-night",
    slug: "pernik-night-spins",
    title: "Pernik Night Spins",
    studio: "SKAYBET ORIGINALS",
    provider: "skaybet-originals",
    mode: "DEMO_CREDITS_ONLY",
    path: "/demo-games/",
    rtpTheoretical: 95.8,
    volatility: "high",
    active: true
  }
];

async function seedOriginalGames(store, games = DEFAULT_ORIGINAL_GAMES) {
  if (!store) {
    throw new Error("CATALOG_STORE_REQUIRED");
  }

  const results = [];
  for (const game of games) {
    if (typeof store.upsertGame === "function") {
      results.push(await store.upsertGame(game));
    } else if (typeof store.addGame === "function") {
      results.push(await store.addGame(game));
    } else if (typeof store.save === "function") {
      results.push(await store.save(game));
    } else {
      throw new Error("CATALOG_STORE_UPSERT_METHOD_MISSING");
    }
  }

  return {
    seededCount: results.length,
    mode: "DEMO_CREDITS_ONLY",
    games: results
  };
}

if (require.main === module) {
  console.log(
    JSON.stringify(
      {
        ok: true,
        mode: "DEMO_CREDITS_ONLY",
        count: DEFAULT_ORIGINAL_GAMES.length,
        games: DEFAULT_ORIGINAL_GAMES.map((g) => g.slug)
      },
      null,
      2
    )
  );
}

module.exports = {
  DEFAULT_ORIGINAL_GAMES,
  seedOriginalGames
};
