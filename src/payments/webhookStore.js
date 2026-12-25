const fs = require("fs");
const path = require("path");

const DB = path.join(__dirname, "..", "..", "database", "webhooks.json");

function load() {
  try {
    return JSON.parse(fs.readFileSync(DB, "utf8"));
  } catch {
    return { events: [] };
  }
}

function save(data) {
  fs.mkdirSync(path.dirname(DB), { recursive: true });
  const tmp = `${DB}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, DB);
}

function hasEvent(eventId) {
  return load().events.some((x) => x.eventId === eventId);
}

function rememberEvent(eventId, provider, type, paymentId = null) {
  const data = load();
  if (data.events.some((x) => x.eventId === eventId)) {
    return false;
  }
  data.events.push({
    eventId,
    provider,
    type,
    paymentId,
    receivedAt: new Date().toISOString()
  });
  save(data);
  return true;
}

module.exports = { hasEvent, rememberEvent };
