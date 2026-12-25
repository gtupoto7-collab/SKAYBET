const crypto = require("crypto");

function createServerSeed() {
  return crypto.randomBytes(32).toString("hex");
}

function hashSeed(serverSeed) {
  return crypto.createHash("sha256").update(serverSeed).digest("hex");
}

function deriveRoundBytes({ serverSeed, clientSeed, nonce, count = 4 }) {
  const hmac = crypto
    .createHmac("sha256", serverSeed)
    .update(`${clientSeed}:${nonce}`)
    .digest();

  const values = [];
  for (let i = 0; i < count; i++) {
    const offset = (i * 4) % (hmac.length - 4);
    const num = hmac.readUInt32BE(offset);
    values.push(num / 0x100000000);
  }
  return values;
}

function uniformInt(floatValue, minInclusive, maxInclusive) {
  const span = maxInclusive - minInclusive + 1;
  return minInclusive + Math.floor(floatValue * span);
}

function verifyRound({ serverSeed, serverSeedHash, clientSeed, nonce, expectedGrid, reels = 3, symbolsCount = 5 }) {
  const actualHash = hashSeed(serverSeed);
  if (actualHash !== serverSeedHash) {
    return { valid: false, reason: "SERVER_SEED_HASH_MISMATCH" };
  }

  const floats = deriveRoundBytes({ serverSeed, clientSeed, nonce, count: reels });
  const computedGrid = floats.map((f) => uniformInt(f, 0, symbolsCount - 1));
  const matches =
    Array.isArray(expectedGrid) &&
    expectedGrid.length === computedGrid.length &&
    expectedGrid.every((v, idx) => v === computedGrid[idx]);

  return { valid: matches, computedGrid, actualHash };
}

module.exports = {
  createServerSeed,
  hashSeed,
  deriveRoundBytes,
  uniformInt,
  verifyRound
};
