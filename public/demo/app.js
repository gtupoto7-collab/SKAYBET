"use strict";

const $ = id => document.getElementById(id);

const KEY = "skaybet_demo_balance";
const STAKE = 10;

let balance = Number(localStorage.getItem(KEY));
let games = [];
let selectedGame = null;
let category = "all";

if (!Number.isSafeInteger(balance) || balance < 0) {
  balance = 1000;
}

function updateBalance() {
  $("balance").textContent = balance.toLocaleString("bg-BG");
  localStorage.setItem(KEY, String(balance));
}

function randomInt(max) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % max;
}

function renderCategories() {
  const categories = [
    ["all","ВСИЧКИ"],
    ["royal","ROYAL"],
    ["fantasy","FANTASY"],
    ["luxury","LUXURY"],
    ["space","SPACE"]
  ];

  $("categories").replaceChildren();

  categories.forEach(([id,label]) => {
    const button = document.createElement("button");
    button.className = "category-button" + (category === id ? " active" : "");
    button.textContent = label;

    button.onclick = () => {
      category = id;
      renderCategories();
      renderGames();
    };

    $("categories").appendChild(button);
  });
}

function renderGames() {
  const grid = $("game-list");
  grid.replaceChildren();

  games.filter(game =>
    game.enabled &&
    game.demoOnly === true &&
    (category === "all" || game.category === category)
  ).forEach(game => {
    const card = document.createElement("article");
    card.className = "game-card";

    const icon = document.createElement("div");
    icon.className = "game-icon";
    icon.textContent = game.icon;

    const title = document.createElement("h3");
    title.textContent = game.title;

    const desc = document.createElement("p");
    desc.textContent = game.description;

    const button = document.createElement("button");
    button.textContent = "ОТВОРИ DEMO";
    button.onclick = () => openGame(game);

    card.append(icon,title,desc,button);
    grid.appendChild(card);
  });
}

function openGame(game) {
  selectedGame = game;

  $("modal-content").replaceChildren();

  const icon = document.createElement("div");
  icon.style.fontSize = "75px";
  icon.textContent = game.icon;

  const title = document.createElement("h2");
  title.textContent = game.title;

  const description = document.createElement("p");
  description.textContent = "DEMO симулация · 10 виртуални кредита";

  const button = document.createElement("button");
  button.textContent = "СТАРТИРАЙ СИМУЛАЦИЯ";
  button.onclick = playDemo;

  const result = document.createElement("p");
  result.id = "game-result";
  result.textContent = "Готов за игра.";

  $("modal-content").append(icon,title,description,button,result);
  $("gameDialog").showModal();
}

function playDemo() {
  if (balance < STAKE) {
    $("game-result").textContent = "Недостатъчно DEMO кредити.";
    return;
  }

  balance -= STAKE;

  const result = randomInt(100);
  let prize = 0;

  if (result < 5) prize = 50;
  else if (result < 15) prize = 20;
  else if (result < 35) prize = 10;

  balance += prize;
  updateBalance();

  $("game-result").textContent =
    prize > 0
      ? `DEMO резултат: +${prize} виртуални кредита!`
      : "DEMO резултат: този път няма награда.";
}

async function loadGames() {
  const response = await fetch("./catalog.json");

  if (!response.ok) throw new Error("CATALOG_ERROR");

  const data = await response.json();

  if (data.mode !== "DEMO_ONLY" || data.realMoneyEnabled !== false) {
    throw new Error("UNSAFE_CATALOG_CONFIGURATION");
  }

  games = data.games;
  renderCategories();
  renderGames();
}

async function loadRanking() {
  try {
    const response = await fetch("./leaderboard.json");
    const data = await response.json();

    $("leaderboard").replaceChildren();

    data.players.forEach((player,index) => {
      const row = document.createElement("div");
      row.className = "rank-row";

      const name = document.createElement("span");
      name.textContent = `${index+1}. ${player.name}`;

      const score = document.createElement("strong");
      score.textContent = `${player.score} DEMO`;

      row.append(name,score);
      $("leaderboard").appendChild(row);
    });
  } catch {
    $("leaderboard").textContent = "Класацията не е налична.";
  }
}

$("closeDialog").onclick = () => $("gameDialog").close();

$("gameDialog").addEventListener("click", event => {
  if (event.target === $("gameDialog")) {
    $("gameDialog").close();
  }
});

updateBalance();

Promise.all([loadGames(),loadRanking()]).catch(error => {
  console.error(error);
  $("game-list").textContent = "Грешка при зареждане.";
});
