const path = require("path");

function loadBeautyPacks() {
  const packs = [];

  for (let i = 11; i <= 20; i++) {
    const file = path.join(__dirname, `beauty-pack-${i}.js`);

    try {
      const pack = require(file);

      if (!pack || !Array.isArray(pack.games)) {
        console.warn(`[BEAUTY] Invalid pack: ${file}`);
        continue;
      }

      packs.push(pack);
    } catch (error) {
      console.warn(`[BEAUTY] Failed to load pack ${i}: ${error.message}`);
    }
  }

  return packs;
}

function flattenBeautyGames() {
  return loadBeautyPacks().flatMap((pack) =>
    pack.games.map((game) => ({
      ...game,
      packId: pack.id,
      theme: pack.theme,
      demoOnly: true,
      realMoneyEnabled: false
    }))
  );
}

module.exports = {
  loadBeautyPacks,
  flattenBeautyGames
};
