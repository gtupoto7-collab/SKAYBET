const crypto = require("crypto");

function verifyHmac(rawBody, signature, secret) {
  if (!rawBody || !signature || !secret) return false;

  const normalizedSig = String(signature).replace(/^sha256=/i, "").trim();
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(normalizedSig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = { verifyHmac };
