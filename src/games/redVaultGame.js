const { createServerSeed, hashSeed, deriveRoundBytes, uniformInt } = require("../engine/rngEngine");

const SYMBOLS = [
  { id: "VAULT", label: "Vault", multiplier: 10 },
  { id: "STAR", label: "Star", multiplier: 5 },
  { id: "KEY", label: "Key", multiplier: 3 },
  { id: "COIN", label: "Coin", multiplier: 2 },
  { id: "CHIP", label: "Chip", multiplier: 1.2 }
];

function playRedVaultDemo({ stakeCredits, clientSeed = "demo-client", nonce = 1 }) {
  const stake = Number(stakeCredits);
  if (!Number.isFinite(stake) || stake <= 0) {
    throw new Error("INVALID_DEMO_STAKE");
  }

  const serverSeed = createServerSeed();
  const serverSeedHash = hashSeed(serverSeed);
  const floats = deriveRoundBytes({ serverSeed, clientSeed, nonce, count: 3 });
  const indices = floats.map((f) => uniformInt(f, 0, SYMBOLS.length - 1));
  const reels = indices.map((i) => SYMBOLS[i]);

  let payoutCredits = 0;
  let winType = "NO_WIN";

  if (reels[0].id === reels[1].id && reels[1].id === reels[2].id) {
    payoutCredits = Number((stake * reels[0].multiplier).toFixed(2));
    winType = "TRIPLE_MATCH";
  } else if (reels[0].id === "VAULT" && reels[1].id === "VAULT") {
    payoutCredits = Number((stake * 2.5).toFixed(2));
    winType = "DOUBLE_VAULT";
  }

  return {
    game: "REDVAULT_DEMO",
    mode: "DEMO_CREDITS_ONLY",
    stakeCredits: stake,
    payoutCredits,
    winType,
    reels: reels.map((r) => r.id),
    gridIndices: indices,
    proof: {
      serverSeedHash,
      serverSeed,
      clientSeed,
      nonce
    },
    timestamp: new Date().toISOString()
  };
}

module.exports = {
  SYMBOLS,
  playRedVaultDemo
};
