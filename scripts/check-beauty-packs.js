const { loadBeautyPacks, flattenBeautyGames } =
  require("../src/catalog/loadBeautyPacks");

const packs = loadBeautyPacks();
const games = flattenBeautyGames();

console.log("====================================");
console.log(" SKAYBET BEAUTY PACK VALIDATOR");
console.log("====================================");
console.log("Packs:", packs.length);
console.log("Games:", games.length);

for (const pack of packs) {
  console.log(
    `${pack.id} | ${pack.theme} | ${pack.games.length} games`
  );
}

const ids = games.map((g) => g.id);
const duplicates = ids.filter(
  (id, index) => ids.indexOf(id) !== index
);

if (duplicates.length) {
  console.error("DUPLICATE GAME IDS:", duplicates);
  process.exit(1);
}

if (packs.length !== 10) {
  console.error("EXPECTED 10 BEAUTY PACKS");
  process.exit(1);
}

if (games.length !== 50) {
  console.error("EXPECTED 50 BEAUTY GAMES");
  process.exit(1);
}

console.log("STATUS: OK");
