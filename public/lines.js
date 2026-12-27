// The name, drawn with one line for each project.
//
// A letter has one or two bundles of parallel lines. A bundle follows a path of straight parts and quarter
// circles, and each line keeps its distance from that path, so all the corners are concentric.
// build.mjs draws the name for the first paint, and strings.js draws it again as strings that move.

/** Shares the width of a bundle between its lines. Gives the thickness of each line and its distance from the middle. */
export function spread(width, weights) {
  const n = weights.length;
  const gap = Math.min((width / n) * 0.34, width * 0.07);
  const share = (width - gap * (n - 1)) / weights.reduce((a, b) => a + b, 0);
  let edge = -width / 2;
  return weights.map((weight) => {
    const thickness = weight * share;
    const line = { thickness, offset: edge + thickness / 2 };
    edge += thickness + gap;
    return line;
  });
}

const WAY = { r: [1, 0], l: [-1, 0], d: [0, 1], u: [0, -1] };
const round = (n) => Math.round(n * 100) / 100;

/** The path of one line. A step is [way, length, radius of the corner after it]. A positive offset is to the right of the way we go. */
export function trace([x, y, steps], offset) {
  let path = "";
  let before = 0;
  steps.forEach(([way, length, radius = 0], i) => {
    const [ax, ay] = WAY[way];
    const [ox, oy] = [-ay * offset, ax * offset];
    if (i === 0) path = `M${round(x + ox)} ${round(y + oy)}`;
    x += ax * length;
    y += ay * length;
    if (length - radius - before > 0.01) path += `L${round(x - ax * radius + ox)} ${round(y - ay * radius + oy)}`;
    before = radius;
    if (!radius) return;
    const [bx, by] = WAY[steps[i + 1][0]];
    const turn = ax * by - ay * bx; // 1 is a turn to the right.
    const r = round(radius - turn * offset);
    path += `A${r} ${r} 0 0 ${turn > 0 ? 1 : 0} ${round(x + bx * radius - by * offset)} ${round(y + by * radius + bx * offset)}`;
  });
  return path;
}

/** Points along the middle of a bundle, about `gap` apart: x, y, and the direction to the right of the way we go. */
export function sample([x, y, steps], gap) {
  const points = [];
  let before = 0;
  steps.forEach(([way, length, radius = 0], i) => {
    const [ax, ay] = WAY[way];
    const straight = length - before - radius;
    const parts = Math.max(1, Math.round(straight / gap));
    for (let j = 0; j < parts; j++) {
      const t = before + (straight * j) / parts;
      points.push([x + ax * t, y + ay * t, -ay, ax]);
    }
    x += ax * length;
    y += ay * length;
    before = radius;
    if (!radius) return points.push([x, y, -ay, ax]);
    const [bx, by] = WAY[steps[i + 1][0]];
    const bends = Math.max(8, Math.round((radius * Math.PI) / 2 / gap));
    for (let j = 0; j < bends; j++) {
      const [cos, sin] = [Math.cos((j / bends) * (Math.PI / 2)), Math.sin((j / bends) * (Math.PI / 2))];
      points.push([x + radius * (bx - ax - bx * cos + ax * sin), y + radius * (by - ay - by * cos + ay * sin), -(ay * cos + by * sin), ax * cos + bx * sin]);
    }
  });
  return points;
}

// Each letter gives its width and its bundles. The measures: `w` is the width of a bundle, `x` the height of a
// small letter, `up` and `down` what goes above and below it, `u` the width of a letter, `g` the space where
// one bundle meets another, and `r` the radius of a corner.
const half = (m) => (m.x - m.w) / 4; // The radius that turns one bar into the next.
const LETTERS = {
  n: (m) => [m.u, [m.w / 2, m.x, [["u", m.x - m.w / 2, m.r], ["r", m.u - m.w, m.r], ["d", m.x - m.w / 2]]]],
  a: (m) => [
    m.u,
    [m.u * 0.07, m.w / 2, [["r", m.u * 0.93 - m.w / 2, m.r], ["d", m.x - m.w / 2]]],
    [m.u - m.w - m.g, m.x / 2, [["l", m.u - m.w * 1.5 - m.g, half(m)], ["d", half(m) * 2, half(m)], ["r", m.u - m.w * 1.5 - m.g]]],
  ],
  t: (m) => [
    m.u * 0.74,
    [m.w / 2, -m.up * 0.8, [["d", m.x + m.up * 0.8 - m.w / 2, m.r], ["r", m.u * 0.74 - m.w / 2]]],
    [m.w + m.g, m.w / 2, [["r", m.u * 0.74 - m.w - m.g]]],
  ],
  e: (m) => [
    m.u,
    [m.w + m.g, m.x / 2, [["r", m.u - m.w * 1.5 - m.g, half(m)], ["u", half(m) * 2, half(m)], ["l", m.u - m.w, m.r], ["d", half(m) * 4, m.r], ["r", m.u - m.w / 2]]],
  ],
  s: (m) => [
    m.u,
    [m.u, m.w / 2, [["l", m.u - m.w / 2, half(m)], ["d", half(m) * 2, half(m)], ["r", m.u - m.w, half(m)], ["d", half(m) * 2, half(m)], ["l", m.u - m.w / 2]]],
  ],
  h: (m) => [m.u, [m.w / 2, -m.up, [["d", m.x + m.up]]], [m.w + m.g, m.w / 2, [["r", m.u - m.w * 1.5 - m.g, m.r], ["d", m.x - m.w / 2]]]],
  i: (m) => [m.w, [m.w / 2, 0, [["d", m.x]]], [m.w / 2, -m.up, [["d", m.up - m.g * 2]]]],
  p: (m) => [
    m.u,
    [m.w / 2, 0, [["d", m.x + m.down]]],
    [m.w + m.g, m.w / 2, [["r", m.u - m.w * 1.5 - m.g, m.r], ["d", m.x - m.w, m.r], ["l", m.u - m.w * 1.5 - m.g]]],
  ],
};

// Two settings of the name: one line for wide screens, two for narrow ones. The bundle on the left edge is the
// leg of the "n": it goes on down the page, so the second line starts to the right of it.
export const WIDE = { width: 1368, height: 330, leg: 0, m: { w: 51, x: 206, up: 62, down: 62, g: 8, r: 40 }, space: 20, lines: [["nateships", 0, 62]] };
export const NARROW = { width: 354, height: 292, m: { w: 25, x: 102, up: 28, down: 28, g: 4.5, r: 19 }, space: 11, lines: [["nate", 0, 28], ["ships", 36, 162]] };

/** Places the letters, each as wide as it takes to fill its line. */
export function letters({ width, m, space, lines }) {
  return lines.flatMap(([text, left, top]) => {
    const size = (u) => [...text].reduce((sum, c) => sum + LETTERS[c]({ ...m, u })[0], (text.length - 1) * space);
    const [a, b] = [size(100), size(200)];
    const u = 100 + ((width - left - a) / (b - a)) * 100;
    let x = left;
    return [...text].map((c) => {
      const [advance, ...bundles] = LETTERS[c]({ ...m, u });
      const letter = { x, bundles: bundles.map(([bx, by, steps]) => [x + bx, top + by, steps]) };
      x += advance + space;
      return letter;
    });
  });
}

/** The name as a still picture, with lines of the same thickness. */
export function still(setting, count, className) {
  const lines = spread(setting.m.w, Array(count).fill(1));
  const all = letters(setting);
  const paths = lines.map(({ thickness, offset }) => `<path d="${all.flatMap((l) => l.bundles.map((b) => trace(b, offset))).join("")}" stroke-width="${round(thickness)}"/>`);
  return `<svg class="${className}" viewBox="0 0 ${setting.width} ${setting.height}" fill="none" stroke="currentColor" aria-hidden="true">${paths.join("")}</svg>`;
}
