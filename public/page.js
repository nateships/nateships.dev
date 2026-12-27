import { letters, NARROW, spread, trace, WIDE } from "./lines.js";

/* ------------------------------------------------------------------ Copy */

const status = document.querySelector("[role=status]");
for (const button of document.querySelectorAll(".install button")) {
  const code = button.previousElementSibling;
  button.setAttribute("aria-label", `Copy the command: ${code.textContent}`);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
      status.textContent = "Copied to the clipboard";
    } catch {
      // The browser refused, so select the text for a manual copy.
      getSelection().selectAllChildren(code);
    }
    setTimeout(() => {
      button.textContent = "Copy";
      status.textContent = "";
    }, 2000);
  });
}

/* ----------------------------------------------------------------- Lines */

const board = document.querySelector(".board");
const title = document.querySelector("h1");
const main = document.querySelector("main");
const projects = [...document.querySelectorAll("article")].map((element) => {
  const color = element.style.getPropertyValue("--c").trim();
  return { element, repo: element.dataset.repo, color: [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16)), weight: 1, shown: 1 };
});
const count = projects.length;
const oneLine = matchMedia("(width >= 600px)"); // The name is on one line.
const wide = matchMedia("(width >= 1160px)"); // The pictures are next to the rows, not between them.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const INK = [239, 236, 230];
const DIM = [152, 149, 144];

// The first project takes the line on the inside of the leg, so no line crosses another.
const lineOf = (project) => count - 1 - project;

const SVG = "http://www.w3.org/2000/svg";
const wires = document.createElementNS(SVG, "svg");
wires.classList.add("wires");
wires.setAttribute("aria-hidden", "true");
const add = (parent, tag, attributes = {}) => {
  const element = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return parent.appendChild(element);
};
const leg = add(wires, "g");
const legs = projects.map(() => add(leg, "path"));
const name = add(wires, "g", { class: "name", fill: "none" });

let place; // What layout() measures.
let glyphs = [];

function layout() {
  const setting = oneLine.matches ? WIDE : NARROW;
  const box = board.getBoundingClientRect();
  const scale = box.width / setting.width;
  if (place?.setting !== setting) {
    name.replaceChildren();
    glyphs = letters(setting).map(({ bundles }) => ({ bundles, paths: projects.map((_, k) => add(name, "path", { "data-line": k })) }));
  }
  name.setAttribute("transform", `scale(${scale})`);
  const rows = projects.map(({ element }) => element.querySelector(".row").getBoundingClientRect());
  // The leg takes over from the "n" on a whole pixel, so that the join does not show.
  const foot = Math.round((setting.lines[0][2] + setting.m.x) * scale);
  const [first] = glyphs[0].bundles;
  first[2][0][1] += foot / scale - first[1];
  first[1] = foot / scale;
  place = {
    setting,
    scale,
    foot,
    rules: rows.map((r) => r.bottom - box.top),
    end: rows[0].right - box.left,
    frame: wide.matches ? projects[0].element.querySelector(".detail").getBoundingClientRect().left - box.left + 2 : rows[0].right - box.left,
  };
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (color) => `rgb(${color.map(Math.round).join(" ")})`;
const px = (n) => Math.round(n * 100) / 100;

/** The lines of a bundle when some of them stand out. `strong` has a number from 0 to 1 for each line. */
function bundle(width, strong) {
  const rest = projects.map((_, k) => projects[lineOf(k)].shown);
  const total = rest.reduce((a, b) => a + b, 0);
  return spread(width, rest.map((weight, k) => weight * (1 - strong[k] * 0.4) + strong[k] * total * 0.8));
}
const colorOf = (k, strong) => css(mix(mix(INK, DIM, Math.max(...strong)), projects[lineOf(k)].color, strong[k]));

function drawLetter({ bundles, paths }, strong) {
  bundle(place.setting.m.w, strong).forEach(({ thickness, offset }, k) => {
    paths[k].setAttribute("d", bundles.map((b) => trace(b, offset)).join(""));
    paths[k].setAttribute("stroke-width", px(thickness));
    paths[k].setAttribute("stroke", colorOf(k, strong));
  });
}

/** The leg of the "n" goes on down the page. At each project one line turns off, and becomes the rule under its name. */
function drawLegs(strong) {
  const { setting, scale, foot, rules, end, frame } = place;
  bundle(setting.m.w * scale, strong).forEach(({ thickness, offset }, k) => {
    const [a, b] = [offset - thickness / 2, offset + thickness / 2].map((x) => x + (setting.m.w * scale) / 2);
    const bottom = rules[lineOf(k)] + strong[k] * 1.5;
    const top = bottom - 1.5 - strong[k] * 2.5;
    const right = end + (frame - end) * strong[k];
    const [out, inn] = [14, 7];
    legs[k].setAttribute("d", `M${px(a)} ${px(foot)}V${px(bottom - out)}A${out} ${out} 0 0 0 ${px(a + out)} ${px(bottom)}H${px(right)}V${px(top)}H${px(b + inn)}A${inn} ${inn} 0 0 1 ${px(b)} ${px(top - inn)}V${px(foot)}Z`);
    legs[k].setAttribute("fill", colorOf(k, strong));
  });
}

/* ------------------------------------------------------------- Selection */

let on = 0; // build.mjs opens the first project.
let clock = 0;
let changes = []; // [time, line]. Each letter follows a moment after the one before it, so a change runs through the name.
let states = []; // How strong each line is in each letter. The leg goes with the first letter.
let frame = 0;
let last = 0;
let held; // On a narrow screen: the row that must stay in its place while the page around it opens and closes.

function select(project) {
  if (project === on) return;
  const row = projects[project].element.querySelector(".row");
  if (!wide.matches) held = { row, top: row.getBoundingClientRect().top, until: clock + 0.5 };
  on = project;
  projects.forEach(({ element }, i) => element.classList.toggle("on", i === on));
  changes.push([clock, lineOf(on)]);
  wake();
}

function step(now) {
  frame = 0;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += dt;
  const follow = (from, to, speed) => {
    const next = calm.matches ? to : to + (from - to) * Math.exp(-dt * speed);
    return Math.abs(to - next) < 0.003 ? to : next;
  };

  const swelling = projects.some((p) => p.shown !== p.weight);
  for (const p of projects) p.shown = follow(p.shown, p.weight, 5);
  if (held) {
    scrollBy({ top: held.row.getBoundingClientRect().top - held.top, behavior: "instant" });
    layout();
  }

  let moving = swelling || Boolean(held);
  states.forEach((strong, i) => {
    const line = changes.findLast(([time]) => time <= clock - (calm.matches ? 0 : i * 0.04))?.[1];
    if (line !== changes.at(-1)?.[1]) moving = true;
    let changed = swelling || (i === 0 && held);
    strong.forEach((value, k) => {
      strong[k] = follow(value, k === line ? 1 : 0, 13);
      if (strong[k] !== value) changed = moving = true;
    });
    if (!changed) return;
    if (i === 0) drawLegs(strong);
    drawLetter(glyphs[i], strong);
  });
  if (held && clock > held.until) held = undefined;
  if (moving) wake();
  else changes = changes.slice(-1);
}
function wake() {
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(step);
}
function redraw() {
  layout();
  states = glyphs.map((_, i) => states[i] ?? projects.map(() => 0));
  drawLegs(states[0]);
  glyphs.forEach((g, i) => drawLetter(g, states[i]));
}

let rest;
let press = {}; // How the press began: with what, and which project was on. A press can also move the focus.
projects.forEach(({ element }, i) => {
  const row = element.querySelector(".row");
  // The pointer has to rest on a row, so that it can cross the rows on the way to the picture.
  row.addEventListener("pointermove", (e) => {
    clearTimeout(rest);
    if (e.pointerType === "touch" || i === on || !wide.matches) return;
    rest = setTimeout(select, Math.abs(e.movementX) > Math.abs(e.movementY) * 1.5 ? 140 : 30, i);
  });
  row.addEventListener("pointerleave", () => clearTimeout(rest));
  element.addEventListener("focusin", () => wide.matches && select(i));
  // Without a pointer that can rest on a row, the first press opens the project and the next one follows its link.
  row.addEventListener("pointerdown", (e) => (press = { type: e.pointerType, on }));
  row.addEventListener("click", (e) => {
    const opened = e.detail ? press.on === i || (wide.matches && press.type === "mouse") : on === i;
    if (opened || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    select(i);
  });
});
name.addEventListener("pointerover", (e) => {
  if (e.pointerType !== "touch" && e.target.dataset.line) select(lineOf(Number(e.target.dataset.line)));
});

/* ---------------------------------------------------------------- GitHub */

/** Asks GitHub once for each visit, because it allows 60 requests an hour. */
async function github(path) {
  const saved = sessionStorage.getItem(path);
  if (saved) return JSON.parse(saved);
  const response = await fetch(`https://api.github.com/${path}`);
  if (!response.ok) throw new Error(response.status);
  const data = await response.json();
  const small = Array.isArray(data) ? data.map(({ full_name, pushed_at }) => ({ full_name, pushed_at })) : { tag_name: data.tag_name };
  sessionStorage.setItem(path, JSON.stringify(small));
  return small;
}

const words = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function ago(days) {
  if (days < 1 / 24) return "just now";
  if (days < 1) return words.format(-Math.floor(days * 24), "hour");
  if (days < 14) return words.format(-Math.floor(days), "day");
  if (days < 60) return words.format(-Math.floor(days / 7), "week");
  if (days < 365) return words.format(-Math.floor(days / 30), "month");
  return words.format(-Math.floor(days / 365), "year");
}

async function recent() {
  const repos = new Map((await github("users/nateships/repos?per_page=100&sort=pushed")).map((r) => [r.full_name, r.pushed_at]));
  for (const p of projects) {
    const pushed = repos.get(p.repo);
    if (!pushed) continue;
    const days = Math.max(0, (Date.now() - new Date(pushed)) / 864e5);
    p.weight = 0.6 + 2.4 * 2 ** (-days / 5);
    const time = p.element.querySelector("time");
    time.dateTime = pushed;
    time.textContent = ago(days);
  }
  document.documentElement.classList.add("live");
  wake();
}
recent().catch(() => {});
for (const { element, repo } of projects) {
  const link = element.querySelector("[data-release]");
  if (link) github(`repos/${repo}/releases/latest`).then(({ tag_name }) => (link.textContent = tag_name.replace(/^v?/, "v")), () => {});
}

/* ----------------------------------------------------------------- Start */

/** The lines leave the projects, run up the leg and write the name. Then each project lights up once. */
function intro() {
  leg.animate({ clipPath: ["inset(100% 0 0 0)", "inset(0 0 0 0)"] }, { duration: 420, easing: "ease-in" });
  glyphs.forEach(({ paths }, i) => {
    for (const path of paths) {
      const length = path.getTotalLength() * 1.1;
      path.style.strokeDasharray = length;
      const draw = path.animate({ strokeDashoffset: [length, 0] }, { duration: 1100, delay: 340 + i * 70, easing: "cubic-bezier(.3, 0, .3, 1)", fill: "backwards" });
      draw.finished.then(() => (path.style.strokeDasharray = ""), () => {});
    }
  });
  projects.forEach((_, i) => changes.push([clock + 0.9 + i * 0.1, i]));
}

board.append(wires);
redraw();
document.documentElement.classList.add("drawn");
new ResizeObserver(redraw).observe(board);
document.fonts.ready.then(redraw);
if (calm.matches) changes.push([0, lineOf(on)]);
else intro();
wake();
