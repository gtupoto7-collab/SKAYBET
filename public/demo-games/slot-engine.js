(() => {
  const STORAGE_PREFIX = "skaybet_demo_credits_v1:";

  const DEFAULT_SYMBOLS = [
    { id: "seven", label: "7", color: "#ff2e4c", weight: 2, payout: 25 },
    { id: "crown", label: "K", color: "#ffbe2e", weight: 4, payout: 12 },
    { id: "diamond", label: "D", color: "#4de3ff", weight: 6, payout: 8 },
    { id: "bell", label: "B", color: "#ffd166", weight: 8, payout: 5 },
    { id: "cherry", label: "C", color: "#ff5c77", weight: 12, payout: 3 },
    { id: "plum", label: "P", color: "#b57bff", weight: 14, payout: 2 }
  ];

  function pickWeighted(symbols) {
    const total = symbols.reduce((sum, s) => sum + (s.weight || 1), 0);
    let r = Math.random() * total;
    for (const sym of symbols) {
      r -= (sym.weight || 1);
      if (r <= 0) return sym;
    }
    return symbols[symbols.length - 1];
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  class SkaybetSlotEngine {
    constructor(options = {}) {
      this.gameId = options.gameId || "default-slot";
      this.title = options.title || "SKAYBET DEMO SLOT";
      this.accent = options.accent || "#ff1e38";
      this.cols = options.cols || 3;
      this.rows = options.rows || 3;
      this.symbols = options.symbols && options.symbols.length ? options.symbols : DEFAULT_SYMBOLS;
      this.startingCredits = Number.isFinite(options.startingCredits) ? options.startingCredits : 1000;
      this.betSteps = options.betSteps && options.betSteps.length ? options.betSteps : [10, 25, 50, 100];

      this.storageKey = `${STORAGE_PREFIX}${this.gameId}`;
      this.credits = this.loadCredits();
      this.bet = this.betSteps[0];
      this.state = "IDLE";
      this.lastWin = 0;

      this.root = typeof options.container === "string"
        ? document.querySelector(options.container)
        : options.container;

      if (!this.root) {
        throw new Error("SkaybetSlotEngine: липсва контейнер за играта.");
      }

      this.reelStrips = Array.from({ length: this.cols }, () =>
        Array.from({ length: 18 }, () => pickWeighted(this.symbols))
      );
      this.reelOffsets = Array.from({ length: this.cols }, () => 0);
      this.activeAnim = null;

      this.renderShell();
      this.bindEvents();
      this.drawFrame(0);
    }

    loadCredits() {
      try {
        const raw = localStorage.getItem(this.storageKey);
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0) return parsed;
      } catch (_) {}
      return this.startingCredits;
    }

    saveCredits() {
      try {
        localStorage.setItem(this.storageKey, String(this.credits));
      } catch (_) {}
    }

    renderShell() {
      this.root.style.overscrollBehavior = "contain";
      this.root.innerHTML = `
        <div class="sb-slot" style="--sb-accent:${this.accent}">
          <div class="sb-slot__top">
            <span class="sb-slot__badge">DEMO CREDITS ONLY</span>
            <h2 class="sb-slot__title">${this.escapeHtml(this.title)}</h2>
          </div>
          <div class="sb-slot__stage">
            <canvas class="sb-slot__canvas" width="540" height="330"></canvas>
          </div>
          <div class="sb-slot__hud">
            <div><small>CREDITS</small><strong data-credits>${this.credits}</strong></div>
            <div><small>BET</small><strong data-bet>${this.bet}</strong></div>
            <div><small>LAST WIN</small><strong data-win>${this.lastWin}</strong></div>
          </div>
          <div class="sb-slot__controls">
            <button type="button" class="sb-btn sb-btn--ghost" data-bet-down>- BET</button>
            <button type="button" class="sb-btn sb-btn--ghost" data-bet-up>+ BET</button>
            <button type="button" class="sb-btn sb-btn--primary" data-spin>SPIN</button>
            <button type="button" class="sb-btn sb-btn--ghost" data-refill>REFILL 1000</button>
          </div>
          <p class="sb-slot__status" data-status>Готов за демо рунд (без реални пари).</p>
        </div>
      `;

      this.canvas = this.root.querySelector(".sb-slot__canvas");
      this.ctx = this.canvas.getContext("2d");
      this.creditsEl = this.root.querySelector("[data-credits]");
      this.betEl = this.root.querySelector("[data-bet]");
      this.winEl = this.root.querySelector("[data-win]");
      this.statusEl = this.root.querySelector("[data-status]");
      this.spinBtn = this.root.querySelector("[data-spin]");
      this.betDownBtn = this.root.querySelector("[data-bet-down]");
      this.betUpBtn = this.root.querySelector("[data-bet-up]");
      this.refillBtn = this.root.querySelector("[data-refill]");
    }

    escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, (m) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
      }[m]));
    }

    bindEvents() {
      const preventScrollLeak = (e) => {
        if (e.target.closest(".sb-btn")) {
          e.stopPropagation();
        }
      };
      this.root.addEventListener("touchstart", preventScrollLeak, { passive: true });
      this.spinBtn.addEventListener("click", () => this.spin());
      this.refillBtn.addEventListener("click", () => this.refill());

      this.betDownBtn.addEventListener("click", () => {
        if (this.state !== "IDLE") return;
        const idx = this.betSteps.indexOf(this.bet);
        this.bet = this.betSteps[Math.max(0, idx - 1)];
        this.syncHud();
      });

      this.betUpBtn.addEventListener("click", () => {
        if (this.state !== "IDLE") return;
        const idx = this.betSteps.indexOf(this.bet);
        this.bet = this.betSteps[Math.min(this.betSteps.length - 1, idx + 1)];
        this.syncHud();
      });
    }

    refill() {
      if (this.state !== "IDLE") return;
      this.credits = this.startingCredits;
      this.lastWin = 0;
      this.saveCredits();
      this.syncHud();
      this.setStatus(`Заредени са ${this.startingCredits} виртуални кредита.`);
    }

    setStatus(msg) {
      this.statusEl.textContent = msg;
    }

    syncHud() {
      this.creditsEl.textContent = String(this.credits);
      this.betEl.textContent = String(this.bet);
      this.winEl.textContent = String(this.lastWin);
    }

    setControlsDisabled(disabled) {
      this.spinBtn.disabled = disabled;
      this.betDownBtn.disabled = disabled;
      this.betUpBtn.disabled = disabled;
      this.refillBtn.disabled = disabled;
    }

    spin() {
      if (this.state !== "IDLE") return;
      if (this.credits < this.bet) {
        this.setStatus("Нямаш достатъчно демо кредити — натисни REFILL 1000.");
        return;
      }

      this.state = "SPINNING";
      this.lastWin = 0;
      this.credits -= this.bet;
      this.saveCredits();
      this.syncHud();
      this.setControlsDisabled(true);
      this.setStatus("Барабаните се въртят...");

      const finalGrid = Array.from({ length: this.cols }, () =>
        Array.from({ length: this.rows }, () => pickWeighted(this.symbols))
      );

      const startTime = performance.now();
      const baseDuration = 950;
      const colStagger = 260;
      const startOffsets = [...this.reelOffsets];
      const targetOffsets = finalGrid.map((_colSymbols, c) => {
        const extraSpins = (3 + c) * this.reelStrips[c].length;
        return startOffsets[c] + extraSpins + (c % this.rows);
      });

      const step = (now) => {
        const elapsed = now - startTime;
        let allDone = true;

        for (let c = 0; c < this.cols; c++) {
          const colStart = c * colStagger;
          const colDuration = baseDuration + c * 180;
          const rawT = Math.min(1, Math.max(0, (elapsed - colStart) / colDuration));
          if (rawT < 1) allDone = false;

          const eased = easeOutCubic(rawT);
          const currentPos = startOffsets[c] + (targetOffsets[c] - startOffsets[c]) * eased;
          this.reelOffsets[c] = currentPos;

          if (rawT >= 1) {
            const strip = this.reelStrips[c];
            const baseIdx = Math.floor(this.reelOffsets[c]) % strip.length;
            for (let r = 0; r < this.rows; r++) {
              strip[(baseIdx + r) % strip.length] = finalGrid[c][r];
            }
          }
        }

        this.drawFrame(elapsed);

        if (!allDone) {
          this.activeAnim = requestAnimationFrame(step);
        } else {
          this.finishSpin(finalGrid);
        }
      };

      this.activeAnim = requestAnimationFrame(step);
    }

    finishSpin(finalGrid) {
      let win = 0;
      const midRow = Array.from({ length: this.cols }, (_, c) => finalGrid[c][Math.floor(this.rows / 2)]);
      const firstId = midRow[0].id;
      const matchCount = midRow.filter((s) => s.id === firstId).length;

      if (matchCount === this.cols) {
        win = this.bet * (midRow[0].payout || 3);
      } else if (matchCount === 2) {
        win = Math.round(this.bet * 0.5);
      }

      this.lastWin = win;
      this.credits += win;
      this.saveCredits();
      this.syncHud();

      this.state = "IDLE";
      this.setControlsDisabled(false);
      this.setStatus(win > 0 ? `Демо печалба: +${win} кредита!` : "Без печалба на този рунд.");
    }

    drawFrame(elapsed) {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const colW = w / this.cols;
      const rowH = h / this.rows;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#0b0d14";
      ctx.fillRect(0, 0, w, h);

      for (let c = 0; c < this.cols; c++) {
        const x = c * colW;
        const strip = this.reelStrips[c];
        const offset = this.reelOffsets[c];

        ctx.fillStyle = c % 2 === 0 ? "#111522" : "#151929";
        ctx.fillRect(x + 4, 4, colW - 8, h - 8);

        for (let r = -1; r <= this.rows; r++) {
          const frac = offset - Math.floor(offset);
          const symIdx = ((Math.floor(offset) + r) % strip.length + strip.length) % strip.length;
          const sym = strip[symIdx];
          const y = (r + frac) * rowH;

          ctx.fillStyle = "#1c2236";
          ctx.fillRect(x + 12, y + 8, colW - 24, rowH - 16);

          ctx.fillStyle = sym.color || "#fff";
          ctx.font = "700 44px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(sym.label, x + colW / 2, y + rowH / 2);
        }

        if (c > 0) {
          ctx.strokeStyle = "rgba(255,255,255,0.08)";
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
      }

      const midY = h / 2;
      ctx.strokeStyle = this.accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(6, midY - rowH / 2 + 2, w - 12, rowH - 4);
      void elapsed;
    }
  }

  window.SkaybetSlotEngine = SkaybetSlotEngine;
})();
