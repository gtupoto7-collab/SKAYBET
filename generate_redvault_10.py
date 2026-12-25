import json
from pathlib import Path

OUT = Path("public/demo-games")
OUT.mkdir(parents=True, exist_ok=True)

GAMES = [
    ("ruby-seven", "Ruby Seven", ["🍒", "🍋", "🍇", "🔔", "💎", "7️⃣", "⭐"], "#e11d48", "#1a0b14"),
    ("golden-fruits", "Golden Fruits", ["🍊", "🍋", "🍉", "🍇", "🍒", "⭐", "💎"], "#f59e0b", "#1c1407"),
    ("diamond-bells", "Diamond Bells", ["💎", "🔔", "👑", "🍒", "🍇", "7️⃣", "⭐"], "#38bdf8", "#091824"),
    ("royal-crown", "Royal Crown", ["👑", "💎", "🔔", "7️⃣", "🍒", "🍋", "⭐"], "#eab308", "#1b1508"),
    ("dragon-flame", "Dragon Flame", ["🐉", "🔥", "💎", "🪙", "👑", "7️⃣", "⭐"], "#f97316", "#200e08"),
    ("midnight-gold", "Midnight Gold", ["🌙", "🪙", "👑", "💎", "🔔", "7️⃣", "⭐"], "#818cf8", "#0d1026"),
    ("emerald-king", "Emerald King", ["💚", "👑", "💎", "🍀", "🪙", "7️⃣", "⭐"], "#22c55e", "#081e14"),
    ("pirate-vault", "Pirate Vault", ["🏴‍☠️", "💰", "⚓", "💎", "🪙", "7️⃣", "⭐"], "#d97706", "#1d1307"),
    ("cosmic-seven", "Cosmic Seven", ["🌌", "🌟", "🪐", "💎", "7️⃣", "👑", "⭐"], "#a855f7", "#150b26"),
    ("mega-fortune", "Mega Fortune", ["💰", "💎", "👑", "🍀", "7️⃣", "🔔", "⭐"], "#10b981", "#071d18"),
]

TEMPLATE = """<!DOCTYPE html>
<html lang="bg">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>CONFIG_TITLE | REDVAULT</title>
<style>
  :root { --accent: CONFIG_ACCENT; --bg: CONFIG_BG; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, sans-serif; background: var(--bg); color: #fff; }
  main { max-width: 780px; margin: 0 auto; padding: 24px; text-align: center; }
  h1 { color: var(--accent); margin-bottom: 6px; }
  .hud { display: flex; justify-content: center; gap: 20px; margin: 16px 0; font-size: 18px; }
  .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; background: #121522; padding: 14px; border-radius: 14px; border: 1px solid #ffffff22; }
  .cell { background: #1d2236; border-radius: 10px; min-height: 74px; display: grid; place-items: center; font-size: 34px; }
  .cell.win { outline: 2px solid var(--accent); background: #2a2438; }
  .spinning { opacity: 0.7; }
  .controls { display: flex; justify-content: center; align-items: center; gap: 12px; margin: 18px 0; flex-wrap: wrap; }
  button { cursor: pointer; border: 0; border-radius: 10px; padding: 12px 18px; font-weight: 700; }
  .spin { background: var(--accent); color: #090b10; padding: 12px 32px; font-size: 18px; }
  #message { min-height: 28px; color: var(--accent); font-weight: 700; margin-top: 10px; }
  footer { margin-top: 28px; color: #aaa; font-size: 13px; }
</style>
</head>
<body>
<main>
  <h1 id="gameTitle">CONFIG_TITLE</h1>
  <div class="hud">
    <div>Баланс: <strong id="balance">1000</strong></div>
    <div>Залог: <strong id="bet">10</strong></div>
    <div>Последна печалба: <strong id="win">0</strong></div>
  </div>
  <div id="grid" class="grid"></div>
  <div class="controls">
    <button id="minus" type="button">-</button>
    <button id="spin" class="spin" type="button">SPIN</button>
    <button id="plus" type="button">+</button>
    <button id="reset" type="button">RESET</button>
  </div>
  <div id="message">DEMO CREDITS ONLY</div>
  <footer>
    SKAYBET CASINO OFFICAL · RED SOFTWARE TEAM LTD · Само виртуални кредити. Без реални парични залози.
  </footer>
</main>

<script>
"use strict";

const CONFIG = {
  title: "CONFIG_TITLE",
  symbols: CONFIG_SYMBOLS,
  id: "CONFIG_ID"
};

const KEY = "redvault_demo_" + CONFIG.id;

let balance = 1000;
let bet = 10;
let busy = false;
let grid = [];
let lastWin = 0;

const $ = (id) => document.getElementById(id);

function loadBalance() {
  try {
    const saved = Number(localStorage.getItem(KEY));
    if (Number.isFinite(saved) && saved >= 0) {
      balance = saved;
    }
  } catch {}
}

function saveBalance() {
  try {
    localStorage.setItem(KEY, String(balance));
  } catch {}
}

function randomInt(max) {
  if (window.crypto && window.crypto.getRandomValues) {
    const data = new Uint32Array(1);
    crypto.getRandomValues(data);
    return data[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function randomSymbol() {
  return CONFIG.symbols[randomInt(CONFIG.symbols.length)];
}

function newGrid() {
  return Array.from({ length: 3 }, () =>
    Array.from({ length: 5 }, randomSymbol)
  );
}

function render(highlight = []) {
  $("balance").textContent = balance.toLocaleString("bg-BG");
  $("bet").textContent = bet;
  $("win").textContent = lastWin.toLocaleString("bg-BG");

  $("grid").innerHTML = grid.map((row, r) =>
    row.map((symbol) =>
      `<div class="cell ${highlight.includes(r) ? "win" : ""}">${symbol}</div>`
    ).join("")
  ).join("");
}

function calculateWin() {
  let total = 0;
  const winningRows = [];

  for (let r = 0; r < 3; r++) {
    const row = grid[r];
    const first = row[0];
    let count = 1;

    for (let c = 1; c < 5; c++) {
      if (row[c] !== first) break;
      count++;
    }

    if (count >= 3) {
      const multiplier = { 3: 2, 4: 5, 5: 12 }[count];
      total += bet * multiplier;
      winningRows.push(r);
    }
  }

  return { total, winningRows };
}

function setBusy(value) {
  busy = value;
  $("spin").disabled = value;
  $("minus").disabled = value;
  $("plus").disabled = value;
  $("reset").disabled = value;
}

function spin() {
  if (busy) return;

  if (balance < bet) {
    $("message").textContent = "Недостатъчно демо кредити. Използвай RESET.";
    return;
  }

  setBusy(true);
  balance -= bet;
  lastWin = 0;
  saveBalance();

  grid = newGrid();
  render();

  $("grid").classList.add("spinning");
  $("message").textContent = "ВЪРТЕНЕ...";

  setTimeout(() => {
    $("grid").classList.remove("spinning");
    const result = calculateWin();
    lastWin = result.total;
    balance += result.total;
    saveBalance();
    render(result.winningRows);

    $("message").textContent = result.total > 0
      ? `ПОБЕДА! +${result.total} ДЕМО КРЕДИТА`
      : "НЯМА ПЕЧАЛБА. ОПИТАЙ ОТНОВО!";

    setBusy(false);
  }, 550);
}

$("spin").addEventListener("click", spin);
$("minus").addEventListener("click", () => {
  if (!busy) {
    bet = Math.max(1, bet - 1);
    render();
  }
});
$("plus").addEventListener("click", () => {
  if (!busy) {
    bet = Math.min(50, bet + 1);
    render();
  }
});
$("reset").addEventListener("click", () => {
  if (busy) return;
  balance = 1000;
  lastWin = 0;
  saveBalance();
  render();
  $("message").textContent = "ДЕМО БАЛАНСЪТ Е НУЛИРАН.";
});

document.title = CONFIG.title + " | REDVAULT";
$("gameTitle").textContent = CONFIG.title;

loadBalance();
grid = newGrid();
render();
</script>
</body>
</html>
"""

for index, (slug, title, symbols, accent, bg) in enumerate(GAMES, 1):
    html = (
        TEMPLATE
        .replace("CONFIG_TITLE", title)
        .replace("CONFIG_SYMBOLS", json.dumps(symbols, ensure_ascii=False))
        .replace("CONFIG_ID", slug)
        .replace("CONFIG_ACCENT", accent)
        .replace("CONFIG_BG", bg)
    )
    filename = f"{index:02d}-{slug}.html"
    (OUT / filename).write_text(html, encoding="utf-8")
    print(f"[OK] {filename}")

links = [
    f'<a href="{index:02d}-{slug}.html"><span>{index:02d}</span> {title} →</a>'
    for index, (slug, title, *_rest) in enumerate(GAMES, 1)
]

index_html = """<!DOCTYPE html>
<html lang="bg">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>REDVAULT STUDIO</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:25px;background:#090914;color:#fff;font-family:system-ui}
main{max-width:750px;margin:auto}
h1{color:#f6c453;text-align:center}
p{text-align:center;color:#aaa}
a{display:block;padding:18px;margin:12px 0;background:#191a2d;border:1px solid #ffffff20;border-radius:12px;color:#fff;text-decoration:none}
a:hover{border-color:#f6c453}
a span{color:#f6c453;font-weight:bold;margin-right:12px}
</style>
</head>
<body>
<main>
<h1>REDVAULT STUDIO</h1>
<p>10 ORIGINAL DEMO GAMES · VIRTUAL CREDITS</p>
""" + "\n".join(links) + """
</main>
</body>
</html>
"""

(OUT / "index.html").write_text(index_html, encoding="utf-8")
print("REDVAULT: 10 GAMES GENERATED ->", OUT.resolve())
