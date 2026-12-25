document.addEventListener("DOMContentLoaded", () => {
  if (document.querySelector(".sk-live-events")) return;

  const section = document.createElement("section");
  section.className = "sk-live-events";

  section.innerHTML = `
    <h2 class="sk-live-title">LIVE EVENTS</h2>
    <div class="sk-live-subtitle">SKAYBET UNIVERSE</div>

    <div class="sk-live-grid">
      <article class="sk-live-card">
        <span class="sk-live-dot"></span> LIVE
        <h3>NEON RUSH</h3>
        <p>Special demo event currently active.</p>
      </article>

      <article class="sk-live-card">
        <span class="sk-live-dot"></span> LIVE
        <h3>GOLDEN HOUR</h3>
        <p>Premium virtual event experience.</p>
      </article>

      <article class="sk-live-card">
        <span class="sk-live-dot"></span> LIVE
        <h3>VIP NIGHT</h3>
        <p>Exclusive demo showcase.</p>
      </article>
    </div>

    <div class="sk-live-demo">
      DEMO EVENTS · VIRTUAL EXPERIENCE
    </div>
  `;

  (document.querySelector("main") ||
   document.querySelector("#app") ||
   document.body).appendChild(section);
});
