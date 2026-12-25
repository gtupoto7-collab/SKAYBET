"use strict";

const canvas = document.getElementById("particles");
const ctx = canvas.getContext("2d");

let width = 0;
let height = 0;
let particles = [];

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1,2);

  width = window.innerWidth;
  height = window.innerHeight;

  canvas.width = width * dpr;
  canvas.height = height * dpr;

  ctx.setTransform(dpr,0,0,dpr,0,0);

  const count = Math.min(85,Math.floor(width/15));

  particles = Array.from({length:count},() => ({
    x:Math.random()*width,
    y:Math.random()*height,
    size:Math.random()*2+1,
    speed:Math.random()*.35+.1,
    color:Math.random()>.5 ? "#ff00bd" : "#00ffe1"
  }));
}

function animate() {
  ctx.clearRect(0,0,width,height);

  particles.forEach(p => {
    p.y -= p.speed;

    if(p.y < 0) {
      p.y = height;
      p.x = Math.random()*width;
    }

    ctx.beginPath();
    ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
    ctx.fillStyle = p.color;
    ctx.shadowBlur = 12;
    ctx.shadowColor = p.color;
    ctx.fill();
  });

  requestAnimationFrame(animate);
}

window.addEventListener("resize",resize);

resize();
animate();
