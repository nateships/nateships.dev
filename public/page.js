import { ago, commits, release, repos } from "./github.js";
import { createShell } from "./shell.js";
import { createStrings } from "./strings.js";

const board = document.querySelector(".board");
const status = document.querySelector("[role=status]");
const wide = matchMedia("(width >= 1160px)"); // The pictures are next to the rows, not between them.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const projects = [...document.querySelectorAll("article")].map((element) => {
  const color = element.style.getPropertyValue("--c").trim();
  const title = element.querySelector("h2 a");
  return {
    id: element.id,
    name: title.textContent,
    element,
    row: element.querySelector(".row"),
    repo: element.dataset.repo,
    website: title.href.startsWith("https://github.com/") ? undefined : title.href,
    install: element.querySelector("code")?.textContent,
    color: [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16)),
    weight: 1,
  };
});

/* ------------------------------------------------------------------ Copy */

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "Copied to the clipboard";
    return true;
  } catch {
    return false;
  }
}
for (const button of document.querySelectorAll(".install button")) {
  const code = button.previousElementSibling;
  button.setAttribute("aria-label", `Copy the command: ${code.textContent}`);
  button.addEventListener("click", async () => {
    if (await copy(code.textContent)) button.textContent = "Copied";
    else getSelection().selectAllChildren(code); // The browser refused, so select the text for a manual copy.
    setTimeout(() => (button.textContent = "Copy"), 2000);
  });
}

/* ----------------------------------------------------------------- Sound */

let audio;
let ringing = false;
/** A short note. The line on the inside is the highest one. */
function note(line) {
  if (!ringing) return;
  const scale = [0, 3, 5, 7, 10];
  const now = audio.currentTime;
  const tone = new OscillatorNode(audio, { type: "triangle", frequency: 146.8 * 2 ** ((scale[line % 5] + 12 * Math.floor(line / 5)) / 12) });
  const gain = new GainNode(audio, { gain: 0 });
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.1);
  tone.connect(gain).connect(audio.destination);
  tone.start(now);
  tone.stop(now + 1.1);
}
function sound(value) {
  ringing = value;
  audio ??= new AudioContext();
  audio.resume();
}

/* ------------------------------------------------------------- Selection */

let on = 0; // build.mjs opens the first project.
let shell;
const strings = createStrings(board, projects, {
  frame: () => (wide.matches ? projects[on].element.querySelector(".detail").getBoundingClientRect().left + 2 : undefined),
  onPluck: note,
});

function select(project, keep) {
  if (project === on || project === undefined) return;
  // On a narrow screen the rows move when a project opens. Keep the row that was pressed in its place.
  if (!wide.matches) {
    const top = keep?.getBoundingClientRect().top;
    const until = performance.now() + 450;
    strings.follow(() => {
      if (keep) scrollBy({ top: keep.getBoundingClientRect().top - top, behavior: "instant" });
      return performance.now() < until;
    });
  }
  on = project;
  projects.forEach(({ element }, i) => element.classList.toggle("on", i === on));
  document.documentElement.style.setProperty("--on", projects[on].element.style.getPropertyValue("--c"));
  strings.select(on);
  shell.changed();
  version(projects[on]);
}

let rest;
let press = {}; // How the press began: with what, and which project was on. A press can also move the focus.
projects.forEach(({ element, row }, i) => {
  // The pointer has to rest on a row, so that it can cross the rows on the way to the picture.
  row.addEventListener("pointermove", (e) => {
    clearTimeout(rest);
    if (e.pointerType === "touch" || i === on || !wide.matches) return;
    rest = setTimeout(select, Math.abs(e.movementX) > Math.abs(e.movementY) * 1.5 ? 140 : 30, i);
  });
  row.addEventListener("pointerleave", () => clearTimeout(rest));
  element.addEventListener("focusin", (e) => wide.matches && e.target.closest(".out") === null && select(i));
  // Without a pointer that can rest on a row, the first press opens the project and the next one follows its link.
  row.addEventListener("pointerdown", (e) => (press = { type: e.pointerType, on }));
  row.addEventListener("click", (e) => {
    const opened = e.detail ? press.on === i || (wide.matches && press.type === "mouse") : on === i;
    if (opened || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    select(i, row);
  });
});

/* --------------------------------------------------------------- Plucking */

const title = document.querySelector("h1");
let finger; // Where the finger or the pointer was.
const spot = (e) => {
  const box = board.getBoundingClientRect();
  return [e.clientX - box.left, e.clientY - box.top];
};
board.addEventListener("pointerdown", (e) => {
  finger = spot(e);
  finger.start = [...finger];
});
board.addEventListener("pointermove", (e) => {
  const next = spot(e);
  if (finger) strings.sweep(...finger, ...next);
  finger = Object.assign(next, { start: finger?.start });
  if (e.pointerType === "touch" || !title.contains(e.target)) return;
  clearTimeout(rest);
  rest = setTimeout(() => select(strings.at(...next)), 220);
});
for (const type of ["pointerup", "pointercancel", "pointerleave"])
  board.addEventListener(type, (e) => {
    if (type === "pointerleave") clearTimeout(rest);
    if (type === "pointerup" && e.pointerType !== "touch") return;
    finger = undefined;
    strings.letGo();
  });
// A press on a line selects its project.
title.addEventListener("click", (e) => {
  const [x, y] = spot(e);
  select(strings.at(x, y));
  strings.sweep(x - 6, y - 6, x + 6, y + 6);
  strings.letGo();
});

/* ---------------------------------------------------------------- GitHub */

function version({ element, repo }) {
  const link = element.querySelector("[data-release]");
  if (link) release(repo).then((tag) => (link.textContent = tag.replace(/^v?/, "v")), () => {});
}

async function live() {
  const pushed = new Map((await repos()).map((r) => [r.full_name, r.pushed_at]));
  for (const p of projects) {
    const date = pushed.get(p.repo);
    if (!date) continue;
    p.weight = 0.6 + 2.4 * 2 ** (-(Date.now() - new Date(date)) / 864e5 / 5);
    const time = p.element.querySelector("time");
    time.dateTime = date;
    time.textContent = ago(date);
  }
  document.documentElement.classList.add("live");
  strings.wake();
  // The more commits in the last 30 days, the more bits on the line.
  projects.forEach(async (p, i) => {
    const all = await commits(p.repo).catch(() => []);
    const recent = all.filter(({ date }) => Date.now() - new Date(date) < 30 * 864e5);
    strings.traffic(i, recent.slice(0, 14).map(({ sha }) => sha));
  });
}

/* ----------------------------------------------------------------- Start */

shell = createShell({ projects, strings, copy, sound, current: () => on, select: (i) => select(i) });
document.documentElement.style.setProperty("--on", projects[on].element.style.getPropertyValue("--c"));
strings.redraw();
document.documentElement.classList.add("drawn");
new ResizeObserver(strings.redraw).observe(board);
document.fonts.ready.then(strings.redraw);
strings.intro(on);
version(projects[on]);
live().catch(() => {});
if (!calm.matches) setTimeout(strings.strum, 3000);
