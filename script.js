document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector(".site-header");
  function syncHeaderHeight() {
    document.documentElement.style.setProperty("--header-height", header.offsetHeight + "px");
  }
  syncHeaderHeight();
  if ("ResizeObserver" in window) {
    new ResizeObserver(syncHeaderHeight).observe(header);
  } else {
    window.addEventListener("resize", syncHeaderHeight);
  }

  const photoInput = document.querySelector("[data-profile-upload]");
  const profilePhoto = document.querySelector("[data-profile-photo]");
  const profileInitials = document.querySelector("[data-profile-initials]");
  const photoLabel = document.querySelector(".photo-upload");

  function showProfilePhoto(source) {
    if (!profilePhoto || !profileInitials) return;
    profilePhoto.src = source;
    profilePhoto.hidden = false;
    profileInitials.hidden = true;
    if (photoLabel) photoLabel.textContent = "Change profile photo";
  }

  try {
    const savedPhoto = localStorage.getItem("mjm-profile-photo");
    if (savedPhoto) showProfilePhoto(savedPhoto);
  } catch (_) {
    // The preview still works when browser storage is unavailable.
  }

  if (photoInput) {
    photoInput.addEventListener("change", () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file || !file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        showProfilePhoto(reader.result);
        try { localStorage.setItem("mjm-profile-photo", reader.result); } catch (_) { /* Keep the on-page preview. */ }
      });
      reader.readAsDataURL(file);
    });
  }

  const canvas = document.querySelector("[data-scratch-canvas]");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const actionButton = document.querySelector("[data-game-action]");
  const scoreNode = document.querySelector("[data-score]");
  const targetNode = document.querySelector("[data-target]");
  const cloudsNode = document.querySelector("[data-clouds]");
  const moveButtons = [...document.querySelectorAll("[data-move]")];
  const W = canvas.width;
  const H = canvas.height;
  const target = 10;
  const player = { x: W / 2 - 38, y: 340, w: 76, h: 62, speed: 7 };
  const keys = { left: false, right: false };
  let state = "intro";
  let score = 0;
  let cloudHits = 0;
  let drops = [];
  let sparkles = [];
  let spawnClock = 0;
  let danceTime = 0;
  let lastTime = performance.now();

  function roundedRect(x, y, w, h, radius) {
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function startGame() {
    state = "playing";
    score = 0;
    cloudHits = 0;
    drops = [];
    sparkles = [];
    spawnClock = 0;
    danceTime = 0;
    player.x = W / 2 - player.w / 2;
    scoreNode.textContent = score;
    targetNode.textContent = target;
    cloudsNode.textContent = cloudHits;
    actionButton.disabled = true;
    actionButton.textContent = "Playing";
  }

  function winGame() {
    if (state !== "playing") return;
    state = "won";
    drops = [];
    danceTime = 0;
    burst(W / 2, H / 2, 85);
    actionButton.disabled = false;
    actionButton.textContent = "Dance again";
  }

  function gameOver() {
    if (state !== "playing") return;
    state = "gameover";
    drops = [];
    actionButton.disabled = false;
    actionButton.textContent = "Try again";
  }

  function spawnDrop() {
    const cloud = Math.random() < .3;
    drops.push({
      type: cloud ? "cloud" : "star",
      x: 35 + Math.random() * (W - 70),
      y: -30,
      r: cloud ? 22 : 16,
      speed: (cloud ? 2.35 : 2.05) * (.8 + Math.random() * .45),
      wobble: Math.random() * Math.PI * 2
    });
  }

  function burst(x, y, amount = 15) {
    const colors = ["#ffe66d", "#ff6b9d", "#6c5ce7", "#00cec9", "#ffffff"];
    for (let i = 0; i < amount; i += 1) {
      sparkles.push({ x, y, vx: (Math.random() - .5) * 7, vy: (Math.random() - .5) * 7, life: 45 + Math.random() * 35, color: colors[i % colors.length] });
    }
  }

  function overlaps(drop) {
    const nearestX = Math.max(player.x, Math.min(drop.x, player.x + player.w));
    const nearestY = Math.max(player.y, Math.min(drop.y, player.y + player.h));
    return Math.hypot(drop.x - nearestX, drop.y - nearestY) < drop.r;
  }

  function update(delta) {
    if (state === "playing") {
      if (keys.left) player.x -= player.speed * delta / 16.67;
      if (keys.right) player.x += player.speed * delta / 16.67;
      player.x = Math.max(12, Math.min(W - player.w - 12, player.x));
      spawnClock += delta;
      if (spawnClock >= 670) {
        spawnClock = 0;
        spawnDrop();
      }

      for (let i = drops.length - 1; i >= 0; i -= 1) {
        const drop = drops[i];
        drop.y += drop.speed * delta / 16.67;
        drop.wobble += .045 * delta / 16.67;
        drop.x += Math.sin(drop.wobble) * .35;
        if (overlaps(drop)) {
          drops.splice(i, 1);
          if (drop.type === "star") {
            score += 1;
            scoreNode.textContent = score;
            burst(drop.x, drop.y);
            if (score >= target) {
              winGame();
              break;
            }
          } else {
            cloudHits += 1;
            cloudsNode.textContent = cloudHits;
            burst(drop.x, drop.y, 8);
            if (cloudHits >= 3) {
              gameOver();
              break;
            }
          }
        } else if (drop.y - drop.r > H) {
          drops.splice(i, 1);
        }
      }
    }

    if (state === "won") danceTime += delta / 1000;
    sparkles.forEach(particle => {
      particle.x += particle.vx * delta / 16.67;
      particle.y += particle.vy * delta / 16.67;
      particle.vy += .08 * delta / 16.67;
      particle.life -= delta / 16.67;
    });
    sparkles = sparkles.filter(particle => particle.life > 0);
  }

  function drawStar(x, y, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? radius : radius * .45;
      const angle = i * Math.PI / 5;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff6b7";
    ctx.stroke();
    ctx.restore();
  }

  function drawCloud(x, y, radius) {
    ctx.fillStyle = "#7c91a7";
    ctx.beginPath();
    ctx.arc(x - radius * .55, y, radius * .58, 0, Math.PI * 2);
    ctx.arc(x, y - radius * .25, radius * .75, 0, Math.PI * 2);
    ctx.arc(x + radius * .58, y, radius * .55, 0, Math.PI * 2);
    ctx.fillRect(x - radius, y, radius * 2, radius * .65);
    ctx.fill();
    ctx.strokeStyle = "#d9f3ff";
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 14, y + radius);
      ctx.lineTo(x + i * 14 - 4, y + radius + 9);
      ctx.stroke();
    }
  }

  function drawCat() {
    const dancing = state === "won";
    const bounce = dancing ? Math.abs(Math.sin(danceTime * 7)) * 48 : 0;
    const wiggle = dancing ? Math.sin(danceTime * 10) * .22 : 0;
    const x = player.x;
    const y = player.y - bounce;
    ctx.save();
    ctx.translate(x + player.w / 2, y + player.h / 2);
    ctx.rotate(wiggle);
    ctx.translate(-(x + player.w / 2), -(y + player.h / 2));
    ctx.fillStyle = "#ff9f43";
    roundedRect(x + 13, y + 25, 50, 34, 16);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 38, y + 24, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 17, y + 12);
    ctx.lineTo(x + 23, y - 4);
    ctx.lineTo(x + 34, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 42, y + 8);
    ctx.lineTo(x + 54, y - 4);
    ctx.lineTo(x + 60, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#243b53";
    ctx.beginPath();
    ctx.arc(x + 30, y + 21, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 47, y + 21, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#243b53";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + 38, y + 27, 7, .25, Math.PI - .25);
    ctx.stroke();
    ctx.strokeStyle = "#ff9f43";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 61, y + 43);
    ctx.quadraticCurveTo(x + 82 + Math.sin(danceTime * 12) * 9, y + 24, x + 70, y + 10);
    ctx.stroke();
    if (dancing) {
      ctx.strokeStyle = "#ff9f43";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x + 18, y + 48);
      ctx.lineTo(x + 5, y + 33 + Math.sin(danceTime * 9) * 10);
      ctx.moveTo(x + 59, y + 48);
      ctx.lineTo(x + 72, y + 33 - Math.sin(danceTime * 9) * 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawOverlay(title, subtitle) {
    ctx.fillStyle = "rgba(16,42,67,.62)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.font = "900 42px system-ui";
    ctx.fillText(title, W / 2, H / 2 - 8);
    if (subtitle) {
      ctx.font = "700 18px system-ui";
      ctx.fillText(subtitle, W / 2, H / 2 + 32);
    }
    ctx.textAlign = "start";
  }

  function drawScene() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#7ddcff");
    gradient.addColorStop(1, "#d5f6ff");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,.8)";
    for (const [x, y] of [[90, 65], [350, 90], [650, 55]]) {
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.arc(x + 25, y - 8, 28, 0, Math.PI * 2);
      ctx.arc(x + 52, y, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#8ed16f";
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.quadraticCurveTo(170, 250, 350, H);
    ctx.quadraticCurveTo(560, 235, W, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#61b85b";
    ctx.fillRect(0, 392, W, 28);
    drops.forEach(drop => drop.type === "star" ? drawStar(drop.x, drop.y, drop.r, "#ffe45e") : drawCloud(drop.x, drop.y, drop.r));
    drawCat();
    sparkles.forEach(particle => {
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    if (state === "intro") drawOverlay("STAR COLLECTOR!", "Catch 10 stars · avoid 3 clouds");
    if (state === "won") drawOverlay("HAPPY DANCE!", "");
    if (state === "gameover") drawOverlay("GAME OVER", "Three clouds caught you");
  }

  function frame(now) {
    const delta = Math.min(40, now - lastTime);
    lastTime = now;
    update(delta);
    drawScene();
    requestAnimationFrame(frame);
  }

  function setKey(direction, value) { keys[direction] = value; }
  window.addEventListener("keydown", event => {
    if (state !== "playing" || event.altKey || event.ctrlKey || event.metaKey) return;
    if (["ArrowLeft", "a", "A"].includes(event.key)) { setKey("left", true); event.preventDefault(); }
    if (["ArrowRight", "d", "D"].includes(event.key)) { setKey("right", true); event.preventDefault(); }
  });
  window.addEventListener("keyup", event => {
    if (["ArrowLeft", "a", "A"].includes(event.key)) setKey("left", false);
    if (["ArrowRight", "d", "D"].includes(event.key)) setKey("right", false);
  });
  moveButtons.forEach(button => {
    const direction = button.dataset.move;
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      setKey(direction, true);
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointerup", () => setKey(direction, false));
    button.addEventListener("pointercancel", () => setKey(direction, false));
    button.addEventListener("pointerleave", () => setKey(direction, false));
  });
  actionButton.addEventListener("click", startGame);
  requestAnimationFrame(frame);
});
