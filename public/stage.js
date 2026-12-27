// Each commit is one brick. The bricks make the name. When you select an app, the
// commits of that app leave the name and build its screenshot.
import { createBricks } from "./bricks.js";

const EYE = 1700; // the distance from the eye to the page, in pixels
const root = document.documentElement;
const stage = document.querySelector(".stage");
const canvas = stage.querySelector("canvas");
const caption = stage.querySelector(".caption");
const built = stage.querySelector(".built");
const tag = stage.querySelector(".tag");
const apps = document.querySelector(".apps");
const articles = [...apps.querySelectorAll("article")];
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 960px)");
const touch = matchMedia("(hover: none)");

const css = getComputedStyle(root);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const day = (s) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

let W, H, shot, paint;
let bricks = [];
let repos = [];
let active = null; // the article on the stage, or null for the name
let lit = -1; // the repo that the pointer selects in the list below
let hover = null;
let intro = false;
let last = 0;
let running = false;
let visible = true;
const tilt = { x: 0, y: 0, toX: 0, toY: 0 };

/** Divides runs of ink into exactly n slots. A run is [x, y, width]. */
function divide(runs, n, pitch) {
  const total = runs.reduce((sum, r) => sum + r[2], 0);
  const counts = runs.map((r) => Math.max(1, Math.round((r[2] / total) * n)));
  let diff = n - counts.reduce((a, b) => a + b, 0);
  while (diff) {
    const step = Math.sign(diff);
    let best = -1;
    let score = -Infinity;
    runs.forEach((r, i) => {
      if (step < 0 && counts[i] < 2) return;
      const s = (r[2] / counts[i]) * step;
      if (s > score) [score, best] = [s, i];
    });
    // There are more runs than bricks, so the smallest runs get no brick.
    if (best < 0) best = counts.findIndex((c) => c > 0);
    counts[best] += step;
    diff -= step;
  }
  const gap = Math.max(1, pitch * 0.12);
  return runs.flatMap(([x, y, width], i) => {
    const parts = Array.from({ length: counts[i] }, () => 0.45 + Math.random());
    const sum = parts.reduce((a, b) => a + b, 0);
    return parts.map((p) => {
      const w = (p / sum) * width;
      const slot = { x, y, w: Math.max(1, w - gap), h: pitch - gap };
      x += w;
      return slot;
    });
  });
}

/** The slots that make the name, from left to right. */
function nameSlots(n) {
  const gutter = parseFloat(getComputedStyle(caption).left) || 16;
  const lines = W / H < 2.1 ? ["NATE", "SHIPS"] : ["NATESHIPS"];
  const top = narrow.matches ? 14 : 18;
  const bottom = narrow.matches ? 78 : 84;
  const width = W - gutter * 2 - (narrow.matches ? 14 : 50);
  const space = lines.length > 1 ? 10 : 0;
  const height = Math.min((H - top - bottom - space) / lines.length, (width / lines[0].length) * 2.8);
  const ink = new OffscreenCanvas(Math.ceil(W), Math.ceil(H));
  const c = ink.getContext("2d", { willReadFrequently: true });
  lines.forEach((line, i) => {
    // Use the width of the typeface that needs the least stretch.
    const [m, w, h] = ["semi-condensed", "normal", "expanded"].map((stretch) => {
      const font = `850 ${stretch} 200px "Mona Sans"`;
      c.font = font;
      const box = c.measureText(line);
      const [bw, bh] = [box.actualBoundingBoxLeft + box.actualBoundingBoxRight, box.actualBoundingBoxAscent + box.actualBoundingBoxDescent];
      return [box, bw, bh, font, Math.abs(Math.log(width / bw / (height / bh)))];
    }).reduce((a, b) => {
      const best = b[4] < a[4] ? b : a;
      c.font = best[3];
      return best;
    });
    c.setTransform(width / w, 0, 0, height / h, gutter + (narrow.matches ? 5 : 14), top + i * (height + space));
    c.fillText(line, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
  });
  const { data } = c.getImageData(0, 0, ink.width, ink.height);
  let area = 0;
  for (let i = 3; i < data.length; i += 4) area += data[i] > 127;
  const rows = Math.max(9, Math.round(height / Math.sqrt(area / n / 3.4)));
  const pitch = height / rows;
  const runs = [];
  lines.forEach((_, l) => {
    for (let r = 0; r < rows; r++) {
      const y = top + l * (height + space) + r * pitch;
      const row = Math.floor(y + pitch / 2) * ink.width;
      for (let x = 0, start = -1; x <= ink.width; x++) {
        const on = x < ink.width && data[(row + x) * 4 + 3] > 127;
        if (on && start < 0) start = x;
        if (!on && start >= 0) {
          runs.push([start, y, x - start]);
          start = -1;
        }
      }
    }
  });
  const slots = divide(runs, n, pitch);
  // Two lines read from left to right, then down.
  const line = (s) => (s.y > top + height ? 1 : 0);
  return slots.sort((a, b) => line(a) - line(b) || a.x + a.w / 2 - b.x - b.w / 2);
}

/** Where the screenshot of an app goes on the stage. */
function shotBox(img) {
  const ratio = img.width_ / img.height_;
  const tall = ratio < 1;
  const gutter = parseFloat(getComputedStyle(built).left) || 16;
  if (narrow.matches) {
    const top = 64;
    const w = tall ? Math.min(230, W * 0.6) : Math.min(W - gutter * 2, (H - top) * ratio * 1.15);
    const free = H - 12 - top - w / ratio;
    return { x: (W - w) / 2, y: top + Math.max(0, free / 2), w, h: w / ratio };
  }
  const w = tall ? Math.min(330, W * 0.28) : Math.min(W * 0.52, (H - 84) * ratio);
  const x = tall ? W * 0.71 - w / 2 : W - gutter - w - 20;
  return { x, y: tall ? 34 : (H - 12 - w / ratio) / 2, w, h: w / ratio };
}

/** The slots that make a screenshot. Each slot has the color of the picture below it. */
function shotSlots(img, box, n) {
  const h = Math.min(box.h, H - box.y);
  const rows = Math.max(1, Math.round(h / Math.sqrt((box.w * h) / n / 3.4)));
  const pitch = h / rows;
  const runs = Array.from({ length: rows }, (_, r) => [box.x, box.y + r * pitch, box.w]);
  const small = new OffscreenCanvas(96, Math.max(1, Math.round((96 * box.h) / box.w)));
  const c = small.getContext("2d", { willReadFrequently: true });
  // Before the picture is there, the bricks are dark.
  if (img.naturalWidth) c.drawImage(img, 0, 0, small.width, small.height);
  const { data } = c.getImageData(0, 0, small.width, small.height);
  return divide(runs, n, pitch).map((s) => {
    const px = Math.min(small.width - 1, Math.floor(((s.x + s.w / 2 - box.x) / box.w) * small.width));
    const py = Math.min(small.height - 1, Math.floor(((s.y + s.h / 2 - box.y) / box.h) * small.height));
    const i = (py * small.width + px) * 4;
    // The pictures are dark. More light makes the bricks visible on the way.
    s.c = [0, 1, 2].map((k) => Math.min(255, data[i + k] * 1.5 + 18));
    return s;
  });
}

/** Gives a brick its next place. "kick" throws it at the viewer on the way. */
function send(brick, to, color, delay, kick = 0) {
  brick.to = { z: 0, d: 6, fixed: 0, ...to };
  brick.color = color;
  if (calm.matches) return snap(brick);
  brick.wait = delay;
  brick.kick = kick;
}

const springs = ["x", "y", "w", "h", "z", "d", "rx", "rz"];

function snap(brick) {
  for (const key of springs) {
    brick[key] = brick.to[key] ?? 0;
    brick.v[key] = 0;
  }
  brick.fixed = brick.to.fixed;
  brick.wait = brick.kick = 0;
  brick.c = [...brick.color];
}

/** The place of a brick in the name. */
function home(brick) {
  if (brick === hover) return { ...brick.home, d: brick.depth + 60 * unit() };
  if (lit < 0) return { ...brick.home, d: brick.depth };
  return { ...brick.home, d: brick.repo === lit ? brick.depth + 46 * unit() : 4 };
}

const unit = () => (narrow.matches ? 0.4 : 1);
const pale = (c) => c.map((v) => v * 0.14 + 208);

/** Sends every brick to its place for the current state. */
function arrange(kick = 0) {
  if (!active) {
    for (const brick of bricks) send(brick, home(brick), lit < 0 || brick.repo === lit ? brick.own : pale(brick.own), kick ? Math.random() * 0.2 : 0, kick * 0.6);
    return;
  }
  const repo = repos.indexOf(active.dataset.repo);
  const mine = bricks.filter((b) => b.repo === repo);
  const slots = shotSlots(active.shot, shot, mine.length);
  const deep = 64 * unit();
  mine.forEach((brick, i) => {
    send(brick, { ...slots[i], z: -deep, d: deep - 0.5 }, slots[i].c, 0.05 + (slots[i].y / H) * 0.28 + Math.random() * 0.12, kick);
  });
  // The other commits wait in a line along the bottom, in order of time.
  const step = W / bricks.length;
  bricks.forEach((brick, i) => {
    if (brick.repo !== repo) send(brick, { x: i * step, y: H - 12, w: step + 0.4, h: 12, d: 1, z: -1, fixed: 1 }, brick.own, Math.random() * 0.1);
  });
}

function flood(color, from) {
  const layer = document.createElement("div");
  layer.className = "flood";
  layer.style.background = color;
  canvas.before(layer);
  const old = [...stage.querySelectorAll(".flood")].filter((l) => l !== layer);
  const clear = () => old.forEach((l) => l.remove());
  if (calm.matches) return clear();
  layer.animate({ clipPath: [from, "inset(0)"] }, { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" }).onfinish = clear;
}

let reveal;
function select(article) {
  if (article === active || !bricks.length) return;
  setHover(null);
  active = article;
  intro = false;
  lit = -1;
  clearTimeout(reveal);
  for (const a of articles) a.shot.classList.remove("on");
  caption.hidden = Boolean(article);
  built.hidden = !article;
  say();
  if (!article) {
    flood(css.getPropertyValue("--ground"), "inset(0 0 100% 0)");
  } else {
    const a = article.getBoundingClientRect();
    const from = narrow.matches ? "inset(100% 0 0 0)" : `inset(100% ${W - a.right}px 0 ${a.left}px)`;
    flood(getComputedStyle(article).backgroundColor, from);
    place();
    const mine = bricks.filter((b) => b.repo === repos.indexOf(article.dataset.repo));
    built.innerHTML = `${mine.length} of my commits built this.<span>The first was on ${day(mine[0].time)}.</span>`;
    reveal = setTimeout(() => article.shot.classList.add("on"), calm.matches ? 0 : 1150);
  }
  arrange(1);
  aim();
  wake();
}

/** Puts the screenshot and the text of the active app on the stage. */
function place() {
  shot = shotBox(active.shot);
  Object.assign(active.shot.style, { left: `${shot.x}px`, top: `${shot.y}px`, width: `${shot.w}px` });
  if (narrow.matches) {
    Object.assign(built.style, { top: "14px", fontSize: `${Math.min(30, W / 13)}px`, maxWidth: "none" });
  } else {
    const gutter = parseFloat(getComputedStyle(built).left);
    const room = W * 0.42 - gutter * 2;
    Object.assign(built.style, { top: "28px", fontSize: `${Math.min(room / 4.6, (H - 110) / 3.9)}px`, maxWidth: `${room}px` });
  }
}

function say(date) {
  const verb = touch.matches ? "Touch" : "Point at";
  const more = narrow.matches ? "" : ", from the oldest to the newest. A bigger change is a deeper brick";
  caption.textContent = date
    ? day(date)
    : `Every brick is one of my ${bricks.length.toLocaleString("en")} public commits${more}. ${verb} one to read it.`;
}

function setHover(brick, x, y) {
  if (brick !== hover) {
    const old = hover;
    hover = brick;
    for (const b of [old, brick]) if (b && !active) send(b, home(b), b.own, 0);
    tag.hidden = !brick;
    canvas.style.cursor = brick ? "pointer" : "";
    if (brick) {
      tag.style.setProperty("--c", `rgb(${brick.own})`);
      const title = document.createElement("b");
      title.textContent = brick.message;
      tag.replaceChildren(title, `${repos[brick.repo]}, ${day(brick.time)}, +${brick.added.toLocaleString("en")} −${brick.gone.toLocaleString("en")} lines`);
    }
    wake();
  }
  if (brick) {
    const w = tag.offsetWidth;
    const h = tag.offsetHeight;
    const left = Math.max(8, Math.min(W - w - 8, x + 18));
    const top = y + 24 + h > H ? y - h - 18 : y + 24;
    tag.style.transform = `translate(${left}px, ${Math.max(4, top)}px)`;
  }
}

function step(dt) {
  let moving = false;
  for (const b of bricks) {
    if (b.wait > 0) {
      b.wait -= dt;
      moving = true;
      continue;
    }
    if (b.kick) {
      b.v.z += b.kick * (900 + b.k * 14) * unit();
      b.v.rx += b.kick * (b.k - 125) * 0.32;
      b.v.rz += b.kick * (b.k - 125) * 0.12;
      b.kick = 0;
    }
    const damp = 1.75 * Math.sqrt(b.k);
    let rest = 0;
    for (const key of springs) {
      const off = (b.to[key] ?? 0) - b[key];
      b.v[key] += (off * b.k - b.v[key] * damp) * dt;
      b[key] += b.v[key] * dt;
      rest += (Math.abs(off) + Math.abs(b.v[key]) * 0.1) * (key[0] === "r" ? 40 : 1);
    }
    const mix = Math.min(1, dt * 6);
    b.fixed += (b.to.fixed - b.fixed) * mix;
    for (let i = 0; i < 3; i++) b.c[i] += (b.color[i] - b.c[i]) * mix;
    if (rest > 0.4 || Math.abs(b.color[0] - b.c[0]) + Math.abs(b.color[2] - b.c[2]) > 1.5) moving = true;
  }
  const ease = Math.min(1, dt * (intro ? 2 : 5));
  tilt.x += (tilt.toX - tilt.x) * ease;
  tilt.y += (tilt.toY - tilt.y) * ease;
  return moving || Math.abs(tilt.toX - tilt.x) + Math.abs(tilt.toY - tilt.y) > 0.0008;
}

/** Turns the scene toward the pointer. The values are from -1 to 1. */
function aim(x = 0, y = 0) {
  const turn = active ? 1 : 0.55;
  // The name turns to the right. A picture is on the right, so it turns to the left.
  tilt.toY = narrow.matches ? 0 : active ? 0.2 + x * 0.1 : turn * (-0.12 + x * 0.13);
  tilt.toX = narrow.matches ? 0 : turn * (0.05 - y * 0.08);
  if (calm.matches) Object.assign(tilt, { x: tilt.toX, y: tilt.toY });
}

function draw() {
  paint(bricks, W, H, tilt, active ? rgb(css.getPropertyValue(`--${active.dataset.repo}`).trim()) : null);
  if (active) {
    // The picture is the front of the bricks, so it turns with them.
    active.shot.style.transformOrigin = `${W / 2 - shot.x}px ${H / 2 - shot.y}px`;
    active.shot.style.transform = `perspective(${EYE}px) rotateX(${tilt.x}rad) rotateY(${tilt.y}rad)`;
  }
}

/** The place on the canvas of a point in the scene. */
function project(x, y, z) {
  const [px, py] = [x - W / 2, y - H / 2];
  const x1 = px * Math.cos(tilt.y) + z * Math.sin(tilt.y);
  const z1 = z * Math.cos(tilt.y) - px * Math.sin(tilt.y);
  const y2 = py * Math.cos(tilt.x) - z1 * Math.sin(tilt.x);
  const z2 = py * Math.sin(tilt.x) + z1 * Math.cos(tilt.x);
  const scale = EYE / (EYE - z2);
  return [x1 * scale + W / 2, y2 * scale + H / 2];
}

/** The brick below a point on the canvas. The brick that comes out most wins. */
function find(x, y) {
  let best = null;
  for (const b of bricks) {
    const [left, top] = project(b.home.x - 1, b.home.y - 1, b.depth);
    const [right, bottom] = project(b.home.x + b.home.w + 1, b.home.y + b.home.h + 1, b.depth);
    if (x >= left && x <= right && y >= top && y <= bottom && (!best || b.depth > best.depth)) best = b;
  }
  return best;
}

function frame(now) {
  if (!visible) return (running = false);
  const dt = Math.min(0.034, (now - last) / 1000);
  last = now;
  step(dt / 2);
  const moving = step(dt / 2);
  if (intro) {
    const newest = bricks.findLast((b) => b.wait <= 0);
    if (newest === bricks.at(-1)) {
      intro = false;
      say();
      aim();
    } else if (newest) say(newest.time);
  }
  draw();
  if (moving) requestAnimationFrame(frame);
  else running = false;
}

function wake() {
  if (running || !visible) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function layout() {
  const box = stage.getBoundingClientRect();
  if (box.width === W && box.height === H) return;
  W = box.width;
  H = box.height;
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const slots = nameSlots(bricks.length);
  // A logarithm keeps the very large changes in the picture.
  bricks.forEach((brick, i) => {
    brick.home = slots[i];
    brick.depth = (12 + Math.min(1, Math.log10(1 + brick.added + brick.gone) / 4.2) ** 1.6 * 58) * unit();
  });
  if (active) place();
  arrange();
  for (const b of bricks) snap(b);
  wake();
}

function listen() {
  let timer;
  const later = (article, ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => select(article), ms);
  };
  const focused = () => (apps.querySelector(":focus-visible") ? document.activeElement.closest("article") : null);

  for (const article of articles) {
    article.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && !narrow.matches && later(article, 90));
    article.addEventListener("click", () => !narrow.matches && later(article, 0));
    article.addEventListener("focusin", () => !narrow.matches && later(article, 0));
  }
  apps.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && !narrow.matches && later(focused(), 160));
  apps.addEventListener("focusout", (e) => !narrow.matches && !apps.contains(e.relatedTarget) && later(null, 160));
  addEventListener("keydown", (e) => e.key === "Escape" && !narrow.matches && later(null, 0));

  for (const item of document.querySelectorAll(".more li")) {
    const light = (on) => () => {
      lit = on ? repos.indexOf(item.dataset.repo) : -1;
      if (active || intro) return;
      arrange();
      wake();
    };
    item.addEventListener("pointerenter", light(true));
    item.addEventListener("pointerleave", light(false));
    item.addEventListener("focusin", light(true));
    item.addEventListener("focusout", light(false));
  }

  let px = 0;
  let py = 0;
  const point = (e) => {
    if (active || intro) return;
    const x = e.offsetX;
    const y = e.offsetY;
    const dx = x - px;
    const dy = y - py;
    [px, py] = [x, y];
    // A fast pointer pushes the bricks. A slow pointer reads them.
    const speed = Math.min(60, Math.hypot(dx, dy));
    if (speed > 12 && !calm.matches) {
      for (const b of bricks) {
        const near = 1 - Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) / 110;
        if (near <= 0) continue;
        b.v.x += dx * 9 * near;
        b.v.y += dy * 9 * near;
        b.v.z += speed * 22 * near;
        b.v.rx += (b.k - 125) * speed * 0.006 * near;
        b.v.rz += (b.k - 125) * speed * 0.003 * near;
      }
      wake();
    }
    setHover(speed > 24 ? null : find(x, y), x, y);
  };
  canvas.addEventListener("pointermove", point);
  canvas.addEventListener("pointerdown", point);
  canvas.addEventListener("pointerleave", () => setHover(null));
  canvas.addEventListener("click", (e) => {
    if (active) return narrow.matches || later(null, 0);
    // A touch shows the commit. Only a mouse opens it.
    if (hover && e.pointerType === "mouse") open(`https://github.com/nateships/${repos[hover.repo]}/commit/${hover.sha}`, "_blank", "noopener");
  });

  document.querySelector(".screen").addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || narrow.matches || calm.matches || intro) return;
    aim((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    wake();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(stage);

  const scroll = () => {
    if (!narrow.matches) return;
    if (scrollY < 60) return select(null);
    const line = stage.getBoundingClientRect().bottom + (innerHeight - H) * 0.45;
    select(articles.findLast((a) => a.getBoundingClientRect().top < line) ?? null);
  };
  addEventListener("scroll", scroll, { passive: true });
  new ResizeObserver(() => {
    layout();
    scroll();
  }).observe(stage);
}

async function start() {
  const [data] = await Promise.all([
    fetch("/commits.json").then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
    document.fonts.load('850 100px "Mona Sans"', "NATESHIPS"),
  ]);
  repos = data.repos;
  bricks = data.commits.map(([repo, sha, time, message, added, gone]) => ({
    repo, sha, time, message, added, gone, v: {},
    own: rgb(css.getPropertyValue(`--${repos[repo]}`).trim()),
    k: 70 + Math.random() * 110,
  }));
  paint = createBricks(canvas, bricks.length, EYE);
  // A phone can take the graphics memory away from a page in the background.
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    paint = createBricks(canvas, bricks.length, EYE);
    wake();
  });
  for (const article of articles) {
    const img = article.querySelector(".shot");
    img.width_ = Number(img.getAttribute("width"));
    img.height_ = Number(img.getAttribute("height"));
    article.shot = img;
    stage.append(img);
    img.decode().catch(() => {});
  }
  caption.hidden = false;
  aim();
  layout();
  if (!calm.matches) {
    // The history plays from the first commit to the last one.
    intro = true;
    tilt.y = narrow.matches ? -0.3 : -0.75;
    tilt.x = 0.3;
    bricks.forEach((b, i) => {
      b.x += (Math.random() - 0.2) * W * 0.5;
      b.y += (Math.random() - 0.7) * H * 1.2;
      b.z = EYE * (1.02 + Math.random() * 0.3);
      b.rx = (Math.random() - 0.5) * 9;
      b.rz = (Math.random() - 0.5) * 3;
      b.wait = (i / bricks.length) * 1.9;
    });
  }
  say();
  listen();
  wake();
}

// Without the commits, the page shows the name as text and the pictures in place.
start().catch(() => root.classList.remove("js"));
