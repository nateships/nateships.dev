// The lines of the name as strings on a canvas. You can pluck them, and they carry bits.
//
// A line starts at the row of its project, runs up the leg of the "n" and goes on through the other letters.
// In each letter it is one or two strings. The leg and the "n" are one string.

import { letters, NARROW, sample, spread, WIDE } from "./lines.js";

const INK = [239, 236, 230];
const DIM = [152, 149, 144];
const GROUND = "#0c0c0e";
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (color) => `rgb(${color.map(Math.round).join(" ")})`;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

const oneLine = matchMedia("(width >= 600px)"); // The name is on one line.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** `projects` have a `row`, a `color` and a `weight`. `frame` gives the left edge of the picture, if it is next to the rows. */
export function createStrings(board, projects, { frame, onPluck }) {
  const count = projects.length;
  // The first project takes the line on the inside of the leg, so no line crosses another.
  const lineOf = (project) => count - 1 - project;
  const owner = (line) => projects[count - 1 - line];
  for (const p of projects) p.shown = p.weight;

  const holder = document.createElement("div");
  holder.className = "wires";
  holder.setAttribute("aria-hidden", "true");
  const canvas = holder.appendChild(document.createElement("canvas"));
  const pen = canvas.getContext("2d");
  board.append(holder);

  let setting;
  let size = {}; // The size of the board, the width of a bundle and the distance between two points.
  let glyphs = []; // For each letter: how strong each line is, and its strings.
  let ends = []; // For each line: the part from its row to the leg.

  /* --------------------------------------------------------------- Shape */

  function string(line, points, old) {
    const n = points.length;
    const s = {
      line, n, x: new Float32Array(n), y: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n),
      d: new Float32Array(n), v: new Float32Array(n), heat: old?.heat ?? 0, moving: old?.moving ?? false,
    };
    points.forEach(([x, y, nx, ny], j) => ([s.x[j], s.y[j], s.nx[j], s.ny[j]] = [x, y, nx, ny]));
    for (let j = 1; old && j <= Math.min(n, old.n); j++) [s.d[n - j], s.v[n - j]] = [old.d[old.n - j], old.v[old.n - j]];
    s.box = [Math.min(...s.x), Math.min(...s.y), Math.max(...s.x), Math.max(...s.y)];
    return s;
  }

  function layout() {
    const box = board.getBoundingClientRect();
    const next = oneLine.matches ? WIDE : NARROW;
    const scale = box.width / next.width;
    const fresh = setting !== next || size.width !== box.width;
    const width = next.m.w * scale;
    if (fresh || box.height > size.room) {
      const room = box.height + (frame() === undefined ? 400 : 0); // Rows that open make the board higher.
      const density = Math.min(devicePixelRatio, 3, Math.sqrt(8e6 / (box.width * room)));
      Object.assign(size, { width: box.width, room, density, bundle: width, gap: Math.max(4, width / 8), bit: Math.max(3, width / 11), scale });
      canvas.width = Math.round(box.width * density);
      canvas.height = Math.round(room * density);
      canvas.style.height = `${room}px`;
    }
    const scaled = ([x, y, steps]) => [x * scale, y * scale, steps.map(([way, length, radius = 0]) => [way, length * scale, radius * scale])];
    const shapes = letters(next);
    if (fresh) {
      glyphs = shapes.map(({ bundles }, i) => ({
        strong: glyphs[i]?.strong ?? projects.map(() => 0),
        strings: i ? projects.flatMap((_, line) => bundles.map((b) => string(line, sample(scaled(b), size.gap)))) : [],
      }));
      setting = next;
    }

    const right = projects[0].row.getBoundingClientRect().right - box.left;
    const edge = frame();
    const rules = projects.map(({ row }) => row.getBoundingClientRect().bottom - box.top);
    ends = projects.map((_, line) => ({ bottom: rules[lineOf(line)], right, frame: edge === undefined ? right : edge - box.left }));
    // The leg goes on down from the "n" to the corner before its row.
    const [x, , steps] = scaled(shapes[0].bundles[0]);
    glyphs[0].strings = ends.map(({ bottom }, line) => {
      const start = bottom - 14;
      const [, up, radius] = steps[0];
      const top = (setting.lines[0][2] + setting.m.x) * scale - up;
      return string(line, sample([x, start, [["u", start - top, radius], ...steps.slice(1)]], size.gap), glyphs[0].strings[line]);
    });

    tracks = projects.map((_, line) => {
      let at = ends[line].right - size.bundle;
      return glyphs.map(({ strings }) => {
        const own = strings.filter((s) => s.line === line);
        const length = Math.max(...own.map((s) => s.n)) * size.gap;
        const part = { from: at, length, own };
        at += length;
        return part;
      });
    });
  }

  /* -------------------------------------------------------------- Strings */

  /** Moves a string as a wave, in steps of 1/240 s. Sharp bends wear off faster than wide ones. */
  function swing(s, steps) {
    const { d, v, n } = s;
    let most = 0;
    for (let i = 0; i < steps; i++) {
      let before = 0; // The speed of the last point, as it was.
      for (let j = 1; j < n - 1; j++) {
        const speed = v[j];
        v[j] = (speed + 0.42 * (d[j - 1] - 2 * d[j] + d[j + 1]) + 0.2 * (before - 2 * speed + v[j + 1])) * 0.988;
        before = speed;
      }
      most = 0;
      for (let j = 1; j < n - 1; j++) {
        d[j] += v[j];
        most = Math.max(most, Math.abs(d[j]), Math.abs(v[j]) * 3);
      }
      // A finger is wider than a point.
      for (let k = -5; s.held && k <= 5; k++) {
        const j = s.held.j + k;
        if (j < 1 || j > n - 2) continue;
        const grip = 0.5 + 0.5 * Math.cos((k / 6) * Math.PI);
        d[j] += (s.held.d * grip - d[j]) * grip;
        v[j] *= 1 - grip;
      }
    }
    if (most < 0.2 && !s.held) {
      d.fill(0);
      v.fill(0);
      s.moving = false;
    }
  }

  /** The point of a string that is nearest to a position, and how far to its right the position is. */
  function nearest(s, x, y, reach) {
    if (x < s.box[0] - reach || y < s.box[1] - reach || x > s.box[2] + reach || y > s.box[3] + reach) return;
    let j = 0;
    let best = Infinity;
    for (let i = 1; i < s.n - 1; i++) {
      const far = (x - s.x[i]) ** 2 + (y - s.y[i]) ** 2;
      if (far < best) [best, j] = [far, i];
    }
    if (best > reach * reach) return;
    return { j, side: (x - s.x[j]) * s.nx[j] + (y - s.y[j]) * s.ny[j] };
  }

  const each = (callback) => glyphs.forEach((glyph) => glyph.strings.forEach((s) => callback(s, glyph)));

  /** A finger or a pointer goes from one position to the next one. It takes the strings with it until they slip off. */
  function sweep(x0, y0, x1, y1) {
    const pull = size.bundle * 0.3;
    const parts = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3) || 1;
    for (let i = 1; i <= parts; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / parts, y0 + ((y1 - y0) * i) / parts];
      each((s, glyph) => {
        const near = nearest(s, x, y, size.bundle);
        const away = near && near.side - glyph.lines[s.line].offset;
        if (s.held && (!near || Math.abs(away) > pull)) s.held = undefined;
        else if (s.held) s.held = { j: near.j, d: away };
        else if (near && s.side && Math.sign(away) !== s.side && Math.abs(away) < pull) {
          s.heat = 1;
          if (!calm.matches) {
            s.held = { j: near.j, d: away };
            s.moving = true;
          }
          onPluck(s.line);
        }
        s.side = near ? Math.sign(away) : 0;
      });
    }
    wake();
  }
  function letGo() {
    each((s) => {
      s.held = undefined;
      s.side = 0;
    });
  }

  /** The project whose line is under a position. */
  function at(x, y) {
    let best = size.bundle * 0.3;
    let found;
    each((s, glyph) => {
      const near = nearest(s, x, y, size.bundle);
      if (!near) return;
      const { offset, thickness } = glyph.lines[s.line];
      const far = Math.max(0, Math.abs(near.side - offset) - thickness / 2);
      if (far < best) [best, found] = [far, lineOf(s.line)];
    });
    return found;
  }

  /* ----------------------------------------------------------------- Bits */

  let tracks = []; // For each line: where each letter starts along it.
  let packets = [];
  const bitsOf = (bytes) => [...bytes].flatMap((byte) => Array.from({ length: 8 }, (_, i) => (byte >> (7 - i)) & 1));
  const lengthOf = (line) => tracks[line].at(-1).from + tracks[line].at(-1).length;

  /** Sends bytes along the line of a project: out from its row, or back to it. */
  function send(project, bytes, back = false) {
    if (calm.matches) return;
    const line = lineOf(project);
    const bits = bitsOf(bytes);
    const long = bits.length * size.bit;
    const speed = lengthOf(line) * 0.62;
    packets.push({ line, bits, long, at: back ? lengthOf(line) + long : 0, speed: back ? -speed : speed });
    wake();
  }
  /** The commits of a project go round on its line for as long as the page is open. */
  function traffic(project, hashes) {
    const line = lineOf(project);
    packets = packets.filter((p) => !(p.loop && p.line === line));
    hashes.forEach((hash, i) => {
      const bits = bitsOf(hash.match(/../g).slice(0, 3).map((hex) => Number.parseInt(hex, 16)));
      packets.push({ line, bits, loop: true, at: ((i + (line * 0.37) % 1) / hashes.length) * lengthOf(line) });
    });
    wake();
  }

  function drawBits(p) {
    const long = p.bits.length * size.bit;
    pen.lineCap = "butt";
    for (const [i, part] of tracks[p.line].entries()) {
      if (p.at < part.from || p.at - long > part.from + part.length) continue;
      const { offset, thickness } = glyphs[i].lines[p.line];
      const strong = glyphs[i].strong[p.line] > 0.5;
      pen.strokeStyle = strong ? GROUND : css(owner(p.line).color);
      pen.lineWidth = strong ? thickness * 0.4 : Math.max(thickness + 1, 2.5);
      for (const s of part.own) {
        const place = (far) => (far - part.from) / size.gap;
        const move = (t, first) => {
          const j = Math.min(s.n - 2, Math.floor(t));
          const f = t - j;
          const point = (k) => [s.x[k] + s.nx[k] * (offset + s.d[k]), s.y[k] + s.ny[k] * (offset + s.d[k])];
          const [a, b] = [point(j), point(j + 1)];
          pen[first ? "moveTo" : "lineTo"](a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
        };
        pen.beginPath();
        for (let b = 0; b < p.bits.length; b++) {
          if (!p.bits[b]) continue;
          const start = b;
          while (p.bits[b + 1]) b++;
          const from = clamp(place(p.at - (b + 1) * size.bit), 0, s.n - 1);
          const to = clamp(place(p.at - start * size.bit), 0, s.n - 1);
          if (to <= from) continue;
          move(from, true);
          for (let j = Math.floor(from) + 1; j < to; j++) move(j);
          move(to);
        }
        pen.stroke();
      }
    }
  }

  /* ----------------------------------------------------------------- Draw */

  /** The thickness and the place of each line in a letter, when some lines stand out. */
  function arrange(strong) {
    const rest = projects.map((_, line) => owner(line).shown);
    const total = rest.reduce((a, b) => a + b, 0);
    return spread(size.bundle, rest.map((weight, line) => weight * (1 - strong[line] * 0.4) + strong[line] * total * 0.8));
  }

  /** From the leg, a line goes round a corner and becomes the rule under the name of its project. */
  function drawEnd(line, { thickness, offset }, strong, color, shown) {
    const { bottom: rule, right, frame: edge } = ends[line];
    const [a, b] = [offset - thickness / 2, offset + thickness / 2].map((x) => x + size.bundle / 2);
    const bottom = rule + strong * 1.5;
    const top = bottom - 1.5 - strong * 2.5;
    const far = right + (edge - right) * strong;
    pen.save();
    pen.beginPath();
    pen.rect(far - (far + 1) * shown, 0, far + 10, size.room);
    pen.clip();
    pen.beginPath();
    pen.moveTo(a, rule - 14.5);
    pen.lineTo(a, bottom - 14);
    pen.arcTo(a, bottom, a + 14, bottom, 14);
    pen.lineTo(far, bottom);
    pen.lineTo(far, top);
    pen.arcTo(b, top, b, top - 7, 7);
    pen.lineTo(b, rule - 14.5);
    pen.fillStyle = color;
    pen.fill();
    pen.restore();
  }

  function draw() {
    pen.setTransform(size.density, 0, 0, size.density, 0, 0);
    pen.clearRect(0, 0, size.width, size.room);
    glyphs.forEach((glyph, i) => {
      const { strong } = glyph;
      glyph.lines = arrange(strong);
      const most = Math.max(...strong);
      const shown = grown(i);
      // The strings that stand out are in front.
      for (const s of glyph.strings.toSorted((a, b) => strong[a.line] - strong[b.line])) {
        const { thickness, offset } = glyph.lines[s.line];
        const color = css(mix(mix(INK, DIM, most), owner(s.line).color, Math.max(strong[s.line], s.heat)));
        if (s.moving || s.offset !== offset) {
          s.path = new Path2D();
          const at = (j) => [s.x[j] + s.nx[j] * (offset + s.d[j]), s.y[j] + s.ny[j] * (offset + s.d[j])];
          s.path.moveTo(...at(0));
          for (let j = 1; j < s.n - 1; j++) {
            const [x, y] = at(j);
            const [a, b] = at(j + 1);
            s.path.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2);
          }
          s.path.lineTo(...at(s.n - 1));
          s.offset = s.moving ? undefined : offset;
        }
        pen.setLineDash(shown < 1 ? [s.n * size.gap * 1.3 * shown, 1e5] : []);
        pen.strokeStyle = color;
        pen.lineWidth = thickness;
        if (s.fall) {
          pen.save();
          pen.translate((s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2 + s.fall.y);
          pen.rotate(s.fall.turn);
          pen.translate(-(s.box[0] + s.box[2]) / 2, -(s.box[1] + s.box[3]) / 2);
        }
        if (shown > 0) pen.stroke(s.path);
        if (s.fall) pen.restore();
        else if (i === 0) drawEnd(s.line, glyph.lines[s.line], strong[s.line], color, clamp(age / 0.3, 0, 1));
      }
    });
    pen.setLineDash([]);
    if (age > 1.6 && !falling) packets.forEach(drawBits);
  }

  /* ----------------------------------------------------------------- Time */

  let clock = 0;
  let age = calm.matches ? 9 : 0; // The lines grow from the projects through the letters when this starts at 0.
  let falling = 0;
  let paused = calm.matches;
  let changes = []; // [time, line]. Each letter follows a moment after the one before it, so a change runs through the name.
  let request = 0;
  let last = 0;
  let seen = true;
  let tick; // See follow().

  const grown = (letter) => {
    const t = clamp((age - (letter ? 0.34 + letter * 0.07 : 0.2)) / 1, 0, 1);
    return t * t * (3 - 2 * t);
  };

  function step(now) {
    request = 0;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt;
    if (age < 9) age += dt;
    const follow = (from, to, speed) => {
      const next = calm.matches ? to : to + (from - to) * Math.exp(-dt * speed);
      return Math.abs(to - next) < 0.003 ? to : next;
    };
    let moving = age < 3 || falling > 0;
    for (const p of projects) {
      if (p.shown === p.weight) continue;
      p.shown = follow(p.shown, p.weight, 5);
      moving = true;
    }
    glyphs.forEach(({ strong }, i) => {
      const line = changes.findLast(([time]) => time <= clock - (calm.matches ? 0 : i * 0.04))?.[1];
      if (line !== changes.at(-1)?.[1]) moving = true;
      strong.forEach((value, k) => {
        strong[k] = follow(value, k === line ? 1 : 0, 13);
        if (strong[k] !== value) moving = true;
      });
    });
    each((s) => {
      if (s.moving) swing(s, Math.max(1, Math.round(dt * 240)));
      if (s.heat && !s.held) s.heat = follow(s.heat, 0, 1.8);
      if (s.fall) {
        s.fall.wait -= dt;
        if (s.fall.wait < 0) {
          s.fall.speed += 2600 * dt;
          s.fall.y += s.fall.speed * dt;
          s.fall.turn += s.fall.spin * dt;
        }
      }
      if (s.moving || s.heat) moving = true;
    });
    if (falling && clock > falling) {
      falling = 0;
      age = 0;
      each((s) => (s.fall = undefined));
    }
    for (const p of packets) {
      if (p.loop && paused) continue;
      p.at += (p.speed ?? size.bundle * 2.2) * dt;
      if (p.loop) p.at %= lengthOf(p.line) + p.bits.length * size.bit;
      moving = true;
    }
    packets = packets.filter((p) => p.loop || (p.at > 0 && p.at - p.long < lengthOf(p.line)) || p.at === 0);
    if (tick) {
      if (!tick()) tick = undefined;
      layout();
      moving = true;
    }
    draw();
    if (moving) wake();
    else changes = changes.slice(-1);
  }
  function wake() {
    if (request || !seen) return;
    last = performance.now();
    request = requestAnimationFrame(step);
  }
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) wake();
  }).observe(canvas);

  return {
    sweep, letGo, at, send, traffic, wake,
    redraw() {
      layout();
      glyphs.forEach((g) => (g.lines = arrange(g.strong)));
      draw();
      wake();
    },
    select(project) {
      changes.push([clock, lineOf(project)]);
      wake();
    },
    /** Each project lights up once, and the selected one is last. */
    intro(selected) {
      if (!calm.matches) projects.forEach((_, i) => changes.push([clock + 0.9 + i * 0.1, i]));
      changes.push([clock + (calm.matches ? 0 : 0.9 + count * 0.1), lineOf(selected)]);
      wake();
    },
    /** Plucks all the strings from left to right. */
    strum() {
      const line = setting.lines.map(([, left, top]) => [left * size.scale - 9, (top + setting.m.x * 0.62) * size.scale]);
      const start = performance.now();
      let done = 0;
      letGo();
      (function go() {
        const t = Math.min(1, (performance.now() - start) / 900);
        const [i, j] = [done, t * line.length].map((v) => Math.min(line.length - 1, Math.floor(v)));
        const x = (v, k) => line[k][0] + (size.width + 9 - line[k][0]) * (v - k);
        if (i !== j) letGo();
        sweep(x(i === j ? done : j, j), line[j][1], x(t * line.length, j), line[j][1]);
        done = t * line.length;
        if (t < 1) requestAnimationFrame(go);
        else letGo();
      })();
    },
    /** All the strings fall off the page, and then they grow back. */
    drop() {
      if (calm.matches) return;
      falling = clock + 1.7;
      each((s) => (s.fall = { y: 0, turn: 0, speed: -120, wait: Math.random() * 0.5, spin: (Math.random() - 0.5) * 1.6 }));
      wake();
    },
    paused: () => paused,
    /** Stops the commits, or lets them go on. */
    pause(value) {
      paused = value;
      wake();
    },
    /** Calls back on each frame until it returns false. The rows can move while it returns true. */
    follow(callback) {
      tick = callback;
      wake();
    },
  };
}
