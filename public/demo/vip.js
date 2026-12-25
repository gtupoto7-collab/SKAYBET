"use strict";

const BALANCE_KEY = "skaybet_demo_balance";
const LOG_KEY = "skaybet_demo_audit_log";

function getBalance() {
  const n = Number(localStorage.getItem(BALANCE_KEY));
  return Number.isSafeInteger(n) && n >= 0 ? n : 1000;
}

function setBalance(val) {
  localStorage.setItem(BALANCE_KEY, String(val));
}

function getLogs() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendLog(action, meta = {}) {
  const logs = getLogs();
  logs.unshift({
    ts: new Date().toISOString(),
    mode: "DEMO_ONLY",
    action,
    ...meta
  });
  localStorage.setItem(LOG_KEY, JSON.stringify(logs.slice(0, 100)));
}

function render() {
  const bal = getBalance();
  const logs = getLogs();

  document.getElementById("vip-balance").textContent = bal.toLocaleString("bg-BG");

  const tierEl = document.getElementById("vip-tier");
  const barEl = document.getElementById("vip-progress");

  let tier = "Bronze Demo";
  let pct = 25;
  if (bal >= 5000) { tier = "Diamond Demo"; pct = 100; }
  else if (bal >= 2500) { tier = "Gold Demo"; pct = 70; }
  else if (bal >= 1500) { tier = "Silver Demo"; pct = 45; }

  tierEl.textContent = "Ниво: " + tier;
  barEl.style.width = pct + "%";

  const board = [
    { name: "ADM-VIP", score: Math.max(bal, 1850) },
    { name: "NOCTURNE", score: 2420 },
    { name: "RUBY_X", score: 1690 },
    { name: "PLAYER_01", score: 1120 }
  ].sort((a, b) => b.score - a.score);

  const lb = document.getElementById("leaderboard");
  lb.replaceChildren();
  board.forEach((row, idx) => {
    const li = document.createElement("li");
    li.textContent = `#${idx + 1} ${row.name}`;
    const span = document.createElement("strong");
    span.textContent = `${row.score} DEMO`;
    li.append(span);
    lb.append(li);
  });

  document.getElementById("audit-log").textContent = JSON.stringify(logs, null, 2);
}

document.getElementById("vip-claim").addEventListener("click", () => {
  const next = getBalance() + 250;
  setBalance(next);
  appendLog("VIP_DAILY_BONUS", { delta: 250, balance: next });
  render();
});

document.getElementById("reset-demo").addEventListener("click", () => {
  setBalance(1000);
  appendLog("ADMIN_RESET_BALANCE", { balance: 1000 });
  render();
});

document.getElementById("export-log").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(getLogs(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "skaybet-demo-audit.json";
  a.click();
  URL.revokeObjectURL(url);
});

render();
