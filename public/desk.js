// One transparent layer for the moving pixels. Coordinates match the two
// 1983 × 793 backgrounds, with the empty wall and margins cropped out.
const glass = new Path2D(
  "M888 123H1696L1720 157L1746 169L1780 216L1818 236L1862 216L1852 312L1871 350V530H1672L1627 489L1605 449L1613 405L1645 425L1648 387L1622 367L1589 364L1576 373L1546 369L1526 355L1494 366L1482 402L1506 397L1510 482L1519 504L1514 530H1470V403L1420 364L1412 342L1385 326H1104L1080 347L1075 530H986V463L1002 449L973 415L930 403L927 371L896 354H888Z",
);
const cream = "#fff1c7";
const coral = "#ff7859";
const aqua = "#70ddef";
const rows = [
  // Right side of the illustrated diff. Each pair is indentation and length.
  [0, 24],
  [10, 28],
  [18, 57],
  [10, 35],
  [0, 20],
  [10, 56],
  [10, 23],
  [0, 72],
  [0, 17],
  [9, 28],
  [13, 58],
  [6, 26],
  [0, 16],
];
const windows = [
  [958, 353],
  [966, 224],
  [1001, 354],
  [1039, 491],
  [1054, 473],
  [1066, 294],
  [1083, 306],
  [1704, 417],
  [1721, 431],
  [1738, 444],
  [1785, 463],
  [1802, 475],
  [1818, 498],
  [1811, 351],
];
const towers = [
  [987, 140],
  [1070, 231],
  [1118, 215],
  [1274, 260],
  [1708, 310],
  [1821, 253],
];
const heart = ["01100110", "11111111", "11111111", "01111110", "00111100", "00011000"];
const rocket = [
  "   r   ",
  "  rrr  ",
  "  www  ",
  " wwaww ",
  " waaww ",
  " wwwww ",
  "rwwwwwr",
  "rrwwwrr",
  "r  o  r",
];
const palette = { r: "#ff6248", w: cream, a: aqua, o: "#ffab42" };

export function animateDesk(scene) {
  const canvas = scene.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.translate(-750, -85);
  const display = scene.querySelector(".display");
  const dog = scene.querySelector(".dog");
  const mug = scene.querySelector(".mug");
  const keys = scene.querySelector(".keyboard");
  const disks = scene.querySelector(".disks");
  const weather = scene.querySelector(".weather");
  const pause = document.querySelector(".motion-toggle");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const emma = document.querySelector(".author img");
  const drops = Array.from({ length: 260 }, () => [
    Math.random() * 1070,
    Math.random() * 450,
    Math.random() * 280 + 240,
  ]);
  let paused = false;
  let visible = true;
  let frame,
    lastFrame,
    time = 0,
    typing = 0;
  let petTime = -10,
    pets = 0;
  let raining = false;
  let launchTime, launchTimer;
  const still = () => paused || reduced.matches;
  const clearGrid = animateGrid(still);

  function rect(x, y, w, h, color, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function sprite(pattern, x, y, unit, color) {
    pattern.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const pixel = row[i];
        if (pixel !== " " && pixel !== "0")
          rect(x + unit * i, y + unit * j, unit, unit, color || palette[pixel]);
      }
    });
  }

  function skyline(night) {
    for (const [i, [x, y]] of windows.entries()) {
      // Small clusters of apartment lights change at different intervals.
      const light = Math.sin(time * (0.67 + (i % 3) * 0.21) + i * 4);
      if (light > 0.78) rect(x, y, 9, 6, cream, (light - 0.78) * 3);
      if (light < -0.74) rect(x, y, 11, 8, "#171331", (-light - 0.74) * 3.5);
    }
    for (const [x, y] of towers) {
      const glow = (0.5 + 0.5 * Math.cos(time * 3.2 + x)) ** 4;
      rect(x - 5, y - 5, 11, 11, "#ff3e2c", glow * 0.45);
      rect(x - 2, y - 2, 5, 5, cream, glow);
    }
    ctx.save();
    ctx.clip(glass);
    if (night) {
      for (let i = 0; i < 14; i++) {
        const x = 927 + ((i * 173) % 940),
          y = 133 + ((i * 49) % 84);
        const light = (0.5 + Math.sin(time * 1.8 + i * 23) * 0.5) ** 4;
        rect(x - 2, y - 6, 4, 12, cream, light);
        rect(x - 6, y - 2, 12, 4, cream, light);
      }
      const age = (time + 1) % 8;
      if (age < 1.2) {
        for (let i = 0; i < 18; i++) {
          const x = 1535 - age * 411 + i * 7;
          const y = 115 + age * 110 - i * 2;
          rect(x, y, 8, 4, i < 2 ? cream : aqua, (1 - i / 18) * (1 - age / 1.2));
        }
      }
    } else if (!raining) {
      // Birds fly between the window frames, alternating flaps and glides.
      for (let i = 0; i < 4; i++) {
        const x = 810 + (((time + 3) * 73) % 1360) - i * 56;
        const y = 206 + Math.sin(time * 1.1 + i) * 12 + [0, -23, 21, -6][i];
        const flap = Math.round(Math.sin(time * 9 + i * 5) * 1.7);
        for (const side of [-1, 1]) {
          rect(x - 3 + side * 4, y, 7, 4, "#251736");
          rect(x - 3 + side * 10, y - 3 + flap * 2, 7, 4, "#251736");
          rect(x - 3 + side * 16, y - 4 + flap * 5, 6, 3, "#251736");
        }
      }
    }
    if (raining) {
      rect(888, 123, 1000, 410, "#1d244a", 0.28);
      for (const [base, height, speed] of drops) {
        const y = (height + time * speed) % 450;
        const x = 900 + base - y * 0.15;
        rect(x, 105 + y, 2, 12, "#bdddfd", 0.22);
        rect(x - 2, 117 + y, 2, 6, "#ffefdf", 0.46);
      }
    }
    ctx.restore();
  }

  function steam() {
    for (let stream = 0; stream < 2; stream++) {
      for (let i = 0; i < 19; i++) {
        const u = (time * 0.47 + stream * 0.38 + i * 0.03) % 1;
        const x = 985 + stream * 22 + Math.sin(u * 9 + time * 1.7 + stream) * 6;
        rect(x, 566 - u * 77, 5, 4, cream, Math.sin(u * Math.PI) * 0.44);
      }
    }
  }

  function pet() {
    const elapsed = time - petTime;
    // Hand-drawn lids cover just the eyes for a two-frame blink.
    if (!still() && ((time + 1.5) % 5.3 < 0.15 || elapsed < 0.33)) {
      for (const [x, y, fur] of [
        [1527, 418, "#ecae8a"],
        [1581, 426, "#c9753a"],
      ]) {
        rect(x - 12, y - 9, 24, 18, fur);
        rect(x - 7, y - 11, 14, 21, fur);
        rect(x - 11, y - 1, 22, 4, "#36182d");
        rect(x - 6, y - 4, 12, 3, "#36182d");
      }
    }
    if (!dog.classList.contains("active")) return;
    const bonus = pets === 3;
    const count = bonus ? 7 : 1;
    for (let i = 0; i < count; i++) {
      const u = still() ? 0.4 : (elapsed - i * 0.13) / 1.15;
      if (u < 0 || u >= 1) continue;
      const side = i % 2 ? 1 : -1;
      const x = 1475 + (bonus ? side * (15 + i * 18) * u : 0) + Math.sin(u * 7) * 9;
      const y = 362 - u * 118;
      sprite(heart, x, y, i % 2 ? 4 : 5, ["#ff506b", cream, "#ff9b55"][i % 3]);
    }
  }

  function code() {
    // The original left column stays visible. The right one changes a line at a time.
    const step = typing * 2.8;
    const active = Math.floor(step) % rows.length;
    const progress = step % 1;
    const pass = Math.floor(step / rows.length);
    rect(1256, 376, 97, 141, "#0d0c22");
    rows.forEach(([offset, length], i) => {
      const edited = (i <= active ? pass : pass - 1) % 2;
      const x = 1262 + offset;
      const y = 385 + i * 10;
      const total = length + (edited ? ((i % 3) - 1) * 8 : 0);
      const typed = i === active ? Math.ceil((total * progress) / 4) * 4 : total;
      if (i === active) {
        rect(1256, y - 3, 97, 10, "#b82e60", 0.36);
        rect(x + typed + 2, y - 1, 4, 7, cream);
        if (progress < 0.48)
          rect(1112 + ((Math.floor(step) * 61) % 271), 602 + (i % 3) * 12, 14, 7, cream, 0.85);
      }
      rect(x, y, typed, 4, [aqua, "#fb4673", "#ff3057", "#ff9e47"][i % 4]);
      if (typed > 29) rect(x + 21, y, Math.min(typed - 21, 12), 4, edited ? cream : coral);
    });
  }

  function screensaver() {
    rect(1122, 369, 237, 158, "#0c0a20");
    const bounce = (n) => 1 - Math.abs((n % 2) - 1);
    const x = 1129 + 157 * bounce(time * 0.61);
    const y = 377 + 87 * bounce(time * 0.85);
    ctx.globalAlpha = 1;
    if (emma.naturalWidth) ctx.drawImage(emma, Math.round(x), Math.round(y), 66, 54);
  }

  function launch() {
    const elapsed = still() ? 1.5 : time - launchTime;
    rect(1122, 369, 237, 158, "#0c0a20");
    if (elapsed < 0.76) {
      sprite(rocket, 1220, 471 - Math.pow(elapsed, 2) * 170, 6);
      rect(1235, 526 - Math.pow(elapsed, 2) * 170, 12, 12 + (Math.floor(time * 20) % 3) * 5, coral);
    } else {
      sprite(
        [
          "0000000011",
          "0000000111",
          "0000001110",
          "1100011100",
          "1110111000",
          "0111110000",
          "0011100000",
        ],
        1200,
        418,
        8,
        aqua,
      );
    }
    for (let i = 0; i < 16; i++) {
      const x = 1110 + i * 18;
      const glow = Math.sin(x * 0.03 + elapsed * 6);
      rect(x, 603, 13, 7, glow > 0 ? aqua : coral, 0.75);
    }
    if (still()) return;
    if (elapsed >= 0.76 && elapsed < 1.22) {
      const y = 370 - (elapsed - 0.76) * 485;
      for (let i = 1; i < 12; i++)
        rect(1239 + Math.sin(i * 6 + time * 11) * 4, y + 36 + i * 6, 6, 6, coral, 1 - i / 12);
      sprite(rocket, 1227, y, 4);
    }
    // Three small bursts, with gravity and a short trail behind each spark.
    for (const [x, y, delay, color] of [
      [1241, 189, 1.22, cream],
      [1445, 223, 1.47, coral],
      [1089, 240, 1.73, aqua],
    ]) {
      const age = elapsed - delay;
      if (age < 0 || age > 1.1) continue;
      for (let i = 0; i < 19; i++) {
        const angle = (i * 2 * Math.PI) / 19;
        const r = (i % 2 ? 94 : 139) * (1 - Math.exp(-2 * age));
        for (let j = 0; j < 3; j++) {
          const d = r - j * 6;
          rect(
            x + Math.cos(angle) * d,
            y + Math.sin(angle) * d + age * age * 90,
            6,
            6,
            color,
            (1 - age / 1.1) * (1 - j * 0.29),
          );
        }
      }
    }
  }

  function redraw() {
    if (!visible || document.hidden) return;
    ctx.clearRect(750, 85, 1200, 600);
    if (!still() || raining) skyline(scene.classList.contains("night"));
    if (!still()) steam();
    if (mug.classList.contains("active")) {
      sprite(heart, 977, still() ? 500 : 511 + Math.sin(time * 5) * 8, 5, cream);
    }
    pet();
    if (scene.dataset.effect === "launch") launch();
    else if (scene.dataset.effect === "saver") screensaver();
    else if (!still() && !display.dataset.scene && !display.querySelector("img")) code();
  }

  function drawFrame(now) {
    if (now - lastFrame >= 1000 / 24) {
      const dt = Math.min(0.1, (now - lastFrame) / 1000);
      lastFrame = now;
      time += dt;
      typing += dt * (mug.classList.contains("active") ? 3 : 1);
      redraw();
    }
    frame = requestAnimationFrame(drawFrame);
  }
  function sync() {
    cancelAnimationFrame(frame);
    pause.hidden = reduced.matches;
    document.body.classList.toggle("paused", paused);
    document.body.classList.toggle("out-of-view", !visible || document.hidden);
    pause.setAttribute("aria-label", paused ? "Resume animations" : "Pause animations");
    redraw();
    if (!still() && visible && !document.hidden) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(drawFrame);
    }
  }
  function resetScreen() {
    clearTimeout(launchTimer);
    delete scene.dataset.effect;
    disks.setAttribute("aria-pressed", false);
    redraw();
  }
  // End one-shot reactions when motion stops. Otherwise a pending timeout
  // could update the frozen scene after the pause button has been pressed.
  function changeMotion() {
    if (still()) {
      clearGrid();
      for (const button of [keys, dog, mug, disks, weather]) {
        clearTimeout(button.feedback);
        button.classList.remove("active");
      }
      if (scene.dataset.effect === "launch") resetScreen();
    }
    sync();
  }
  function react(button, duration) {
    clearTimeout(button.feedback);
    button.classList.add("active");
    button.feedback = setTimeout(() => {
      button.classList.remove("active");
      redraw();
    }, duration);
    redraw();
  }

  dog.onclick = () => {
    pets = dog.classList.contains("active") && pets < 3 ? pets + 1 : 1;
    petTime = time;
    react(dog, pets === 3 ? 2100 : 1250);
  };
  mug.onclick = () => {
    react(mug, 2200);
  };
  disks.onclick = () => {
    const enable = scene.dataset.effect !== "saver";
    resetScreen();
    if (enable) scene.dataset.effect = "saver";
    disks.setAttribute("aria-pressed", enable);
    react(disks, 850);
  };
  keys.onclick = () => {
    resetScreen();
    launchTime = time;
    scene.dataset.effect = "launch";
    launchTimer = setTimeout(resetScreen, 2900);
    react(keys, 2900);
  };
  weather.onclick = () => {
    raining = !raining;
    weather.setAttribute("aria-pressed", raining);
    react(weather, 1250);
  };
  pause.onclick = () => {
    paused = !paused;
    changeMotion();
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(scene);
  }
  reduced.addEventListener("change", changeMotion);
  document.addEventListener("visibilitychange", sync);
  document.body.classList.add("with-motion");
  sync();
  return { resetScreen, redraw };
}

// The grid itself is static. Only the cells under recent input need animating.
function animateGrid(still) {
  const grid = document.querySelector(".pixel-grid");
  const lit = new Map();
  let size;

  function clear() {
    lit.clear();
    grid.replaceChildren();
  }
  function resize() {
    size = parseInt(getComputedStyle(grid).getPropertyValue("--cell"), 10);
    clear();
  }
  resize();
  window.addEventListener("resize", resize);

  // Each step of the diamond ripple is one shadow layer, even at its widest.
  const rings = [1, 2, 3].map((radius) => {
    const shadows = [];
    for (let x = -radius; x <= radius; x++) {
      const y = radius - Math.abs(x);
      for (const dy of y ? [y, -y] : [0]) {
        shadows.push(`calc(${x} * var(--cell)) calc(${dy} * var(--cell))`);
      }
    }
    return shadows.join(",");
  });

  function flash(left, top, radius) {
    // Keep a single trail per cell and a single ripple, even on rapid taps.
    const key = radius || `${left},${top}`;
    if (lit.has(key) && !radius) return;
    lit.get(key)?.remove();
    const cell = document.createElement("span");
    cell.style.left = left + "px";
    cell.style.top = top + "px";
    if (radius) {
      cell.className = "ring";
      cell.style.boxShadow = rings[radius - 1];
    }
    lit.set(key, cell);
    grid.append(cell);
    const fade = cell.animate(
      [{ opacity: 0 }, { opacity: [1, 1, 0.7, 0.4][radius], offset: 0.1 }, { opacity: 0 }],
      { duration: 620, delay: radius * 65, fill: "both" },
    );
    fade.onfinish = () => {
      cell.remove();
      if (lit.get(key) === cell) lit.delete(key);
    };
  }
  function light(x, y, ripple) {
    const left = Math.floor(x / size) * size;
    const top = Math.floor(y / size) * size;
    flash(left, top, 0);
    if (ripple) rings.forEach((_, i) => flash(left, top, i + 1));
  }
  function pointer(event) {
    if (still() || !event.isPrimary || event.target.closest(".spot, .shot, dialog")) return;
    const tap = event.type === "pointerup";
    if (tap && event.button !== 0) return;
    if (!tap && event.pointerType === "touch") return;
    light(event.pageX, event.pageY, tap);
  }
  document.addEventListener("pointermove", pointer, { passive: true });
  document.addEventListener("pointerup", pointer, { passive: true });
  document.addEventListener("focusin", ({ target }) => {
    if (still() || !target.matches(":focus-visible") || target.closest(".scene, .shot, dialog")) return;
    const box = target.getBoundingClientRect();
    light(box.left + box.width / 2 + scrollX, box.top + box.height / 2 + scrollY, true);
  });
  return clear;
}
