"use strict";

const STORAGE_KEY = "skaybet_demo_balance";
const START_BALANCE = 1000;
const STAKE = 10;

let balance = Number(localStorage.getItem(STORAGE_KEY));

if (!Number.isSafeInteger(balance) || balance < 0) {
  balance = START_BALANCE;
}

const balanceElement = document.getElementById("balance");
const gameList = document.getElementById("game-list");

function updateBalance() {
  balanceElement.textContent = balance.toLocaleString("bg-BG");
  localStorage.setItem(STORAGE_KEY, String(balance));
}

function randomNumber(max) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % max;
}

function simulateGame(game) {
  if (balance < STAKE) {
    alert("Нямаш достатъчно DEMO кредити.");
    return;
  }

  balance -= STAKE;

  const result = randomNumber(100);
  let prize = 0;

  if (result < 5) prize = 50;
  else if (result < 15) prize = 20;
  else if (result < 35) prize = 10;

  balance += prize;
  updateBalance();

  alert(
    game.title + "\n\n" +
    (prize > 0
      ? "DEMO РЕЗУЛТАТ: +" + prize + " кредита!"
      : "DEMO РЕЗУЛТАТ: няма печалба.") +
    "\n\nБаланс: " + balance
  );
}

async function loadGames() {
  try {
    const response = await fetch("./catalog.json");

    if (!response.ok) {
      throw new Error("CATALOG_LOAD_FAILED");
    }

    const catalog = await response.json();

    gameList.replaceChildren();

    catalog.games.forEach(game => {
      if (!game.enabled || game.demoOnly !== true) return;

      const card = document.createElement("article");
      card.className = "game-card";

      const icon = document.createElement("div");
      icon.className = "game-icon";
      icon.textContent = game.icon;

      const title = document.createElement("h3");
      title.textContent = game.title;

      const description = document.createElement("p");
      description.textContent = game.description;

      const button = document.createElement("button");
      button.textContent = "ИГРАЙ DEMO";
      button.addEventListener("click", () => simulateGame(game));

      card.append(icon, title, description, button);
      gameList.appendChild(card);
    });

  } catch (error) {
    gameList.textContent = "Грешка при зареждане на каталога.";
    console.error(error);
  }
}

updateBalance();
loadGames();
