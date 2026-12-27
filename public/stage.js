// The stage: liquid glass in front of a 3D scene that is drawn with characters.
//
// 1. SCENE  raymarches a twisted bar that unrolls into a screen, at 2 x 3 samples for each character.
// 2. PICK   gives each character cell the glyph whose shape is closest to its samples.
// 3. WALL   draws the characters. The picture of a project decodes from characters into pixels.
// 4. GLASS  bends the wall through the name, or through the mark of the project that is on.
//
// The page has all the data: each <article> gives its color, and its mark and screen if it has them.
// A project without a mark gets its name in glass. One without a screen gets a terminal.
(() => {
const canvas = document.querySelector(".stage canvas");
const title = document.querySelector("h1");
const cards = [...document.querySelectorAll("article")];
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
if (!gl) return;

const still = matchMedia("(prefers-reduced-motion: reduce)");
const GREEN = [0.16, 1, 0.55];

/* ---------------------------------------------------------------- Shaders */

const VERTEX = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0, 1); }`;

// One unit is the height of the stage, and the origin is its center.
const COMMON = `#version 300 es
precision highp float;
uniform vec2 res, turn; uniform float t; uniform vec3 at, size, ink;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void ray(vec2 px, out vec3 ro, out vec3 rd) { ro = vec3(0, 0, 3.4); rd = normalize(vec3((px.x - res.x * .5) / res.y, .5 - px.y / res.y, -3.4)); }
mat3 basis() {
  vec3 n = vec3(sin(turn.x) * cos(turn.y), -sin(turn.y), cos(turn.x) * cos(turn.y)), x = vec3(cos(turn.x), 0, -sin(turn.x));
  return mat3(x, cross(n, x), n);
}
// Where a ray meets the front of the screen: the position from 0 to 1.
vec2 front(vec3 ro, vec3 rd) {
  mat3 m = basis(); vec3 o = (ro - at) * m, d = rd * m; vec3 q = o + d * (size.z - o.z) / d.z;
  return vec2(q.x / size.x * .5 + .5, .5 - q.y / size.y * .5);
}
bool inside(vec2 q) { return q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.; }
`;

const SCENE = `${COMMON}
uniform vec2 samples; uniform float spin, open, grow; uniform sampler2D screen; out vec4 o;
mat3 B; vec3 gq;
float map(vec3 p) {
  vec3 q = (p - at) * B; q.yz *= rot((1. - open) * (q.x * 1.9 + sin(q.x * 1.1 + t * .5) * .9) + spin); gq = q;
  vec3 w = abs(q) - size * vec3(grow, 1, 1); return length(max(w, 0.)) + min(max(w.x, max(w.y, w.z)), 0.) - .008;
}
void main() {
  vec2 px = gl_FragCoord.xy * res / samples; px.y = res.y - px.y;
  B = basis(); vec3 ro, rd; ray(px, ro, rd);
  // Behind everything: faint marks, and rings that run through them.
  vec2 g = (px - res * .5) / res.y; float r = length(g * vec2(1.7 * res.y / res.x, 1.25));
  vec3 col = ink * (.05 + .24 * pow(sin(r * 11. - t * 1.7) * .5 + .5, 5.)) * smoothstep(1.15, .15, r) * step(.45, hash(floor(px / vec2(9, 16))));
  float d = 2., s = 1.; for (int i = 0; i < 72; i++) { s = map(ro + rd * d); if (s < .002 || d > 5.) break; d += s * .7; }
  if (s < .004) {
    vec3 p = ro + rd * d; map(p); vec3 q = gq; vec2 e = vec2(.004, 0);
    vec3 n = normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
    vec3 a = abs(q) / size; bool flat_ = a.z > a.y; float side = flat_ ? (q.z > 0. ? 0. : 2.) : (q.y > 0. ? 1. : 3.);
    float tone = side == 0. ? 1. : side == 1. ? .42 : side == 2. ? .78 : .3;
    // Bits run along each side of the bar.
    float across = flat_ ? q.y / size.y : q.z / size.z;
    vec2 cell = vec2(floor(q.x * 13. + (side - 1.5) * t * 1.4), floor(across * 2.99 + side * 9.));
    float bit = mix(.42, 1., step(.42, hash(cell))) * smoothstep(1.02, .9, abs(across));
    float light = max(dot(n, normalize(vec3(-.35, .6, .9))), 0.), rim = pow(1. - abs(dot(n, rd)), 3.);
    vec3 bar = mix(ink, vec3(1), pow(light, 9.) * .55) * (tone * bit * (.12 + .88 * light) + rim * .25);
    vec3 pic = side == 0. ? pow(texture(screen, vec2(q.x / size.x, -q.y / size.y) * .5 + .5).rgb, vec3(.7)) * 1.1 + .05 : ink * .5;
    col = mix(bar, pic, smoothstep(.45, .9, open));
  }
  o = vec4(sqrt(clamp(col, 0., 1.)), 1);
}`;

const PICK = `#version 300 es
precision highp float; uniform sampler2D scene, glyphs; uniform float t, boil; out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); float v[6]; vec3 sum = vec3(0); float hi = 0.;
  for (int y = 0; y < 3; y++) for (int x = 0; x < 2; x++) {
    vec3 s = texelFetch(scene, c * ivec2(2, 3) + ivec2(x, y), 0).rgb; float l = max(dot(s, vec3(.35, .5, .25)), max(s.r, max(s.g, s.b)) * .72);
    v[(2 - y) * 2 + x] = l; sum += s; hi = max(hi, l);
  }
  float best = 9., n = hash(vec2(c) + floor(t * 9.) * .17); int id = 0;
  for (int g = 0; g < 95; g++) {
    vec4 a = texelFetch(glyphs, ivec2(g, 0), 0), b = texelFetch(glyphs, ivec2(g, 1), 0); float k[6] = float[6](a.x, a.y, a.z, a.w, b.x, b.y), e = 0.;
    for (int i = 0; i < 6; i++) e += (v[i] - k[i]) * (v[i] - k[i]);
    e += hash(vec2(c) * 1.7 + float(g) * 3.1) * (.018 + boil * .25 * n); if (e < best) { best = e; id = g; }
  }
  vec3 col = sum / 6.; float m = max(col.r, max(col.g, col.b)); col = m > .02 ? col / m * clamp(hi * 1.15, 0., 1.) : vec3(0);
  o = vec4(col * col, float(id) / 255.);
}`;

const WALL = `${COMMON}
uniform vec2 cell; uniform float decode, dpr; uniform sampler2D cells, atlas, screen; out vec4 o;
void main() {
  vec2 px = vec2(gl_FragCoord.x / dpr, res.y - gl_FragCoord.y / dpr); ivec2 n = textureSize(cells, 0); ivec2 c = ivec2(px / cell); c.y = n.y - 1 - c.y;
  vec4 s = texelFetch(cells, clamp(c, ivec2(0), n - 1), 0); vec2 f = fract(px / cell);
  vec3 col = s.rgb * (texture(atlas, vec2((floor(s.a * 255. + .5) + f.x) / 95., f.y)).r * 1.25 + .1);
  vec3 glow = vec3(0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) glow += texelFetch(cells, clamp(c + ivec2(x, y) * 2, ivec2(0), n - 1), 0).rgb; col += glow * .011;
  if (decode > 0.) {
    vec3 ro, rd; ray(px, ro, rd); vec2 q = front(ro, rd); float k = decode * 1.3 - q.x - .25 * hash(vec2(c));
    if (inside(q) && k > 0.) {
      vec2 e = min(q, 1. - q) * size.xy * 2. * res.y; col = mix(ink, texture(screen, vec2(q.x, 1. - q.y)).rgb, smoothstep(.5, 1.6, min(e.x, e.y))) + ink * exp(-k * 26.) * .9;
    }
  }
  o = vec4(col, 1);
}`;

const GLASS = `#version 300 es
precision highp float;
uniform vec2 res, ptr; uniform vec4 rect; uniform vec3 ink; uniform float dpr, t, grow, melt, scaleA, scaleB, bend, open; uniform sampler2D wall, from, to; out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 back(vec2 p) { vec2 q = p / res; return texture(wall, vec2(q.x, 1. - q.y)).rgb; }
// A field has the surface normal, the height, and the distance to the edge in pixels.
vec4 read(sampler2D s, vec2 q, float k) { vec2 c = clamp(q, 0., 1.); vec4 f = texture(s, c); f.w = f.w * k + length((q - c) * rect.zw); return f; }
vec4 shape(vec2 p) {
  vec2 q = (p - rect.xy) / rect.zw; if (melt <= 0.) return read(from, q, scaleA);
  vec4 f = mix(read(from, q, scaleA), read(to, q, scaleB), smoothstep(.1, .9, melt)); f.w -= 15. * sin(melt * 3.1416) * (.6 + .8 * noise(p * .02 + t)); return f;
}
float bar(float x, float c, float w, float s) { return smoothstep(w + s, w - s, abs(x - c)); }
// The room that the glass reflects: strips of light that follow the pointer.
vec3 room(vec3 r) {
  vec2 l = (ptr - .5) * vec2(1.1, .8); vec3 c = vec3(.015, .018, .02);
  c += vec3(1, .98, .95) * 1.9 * bar(r.y, -.62 + l.y * .5, .13, .05) * bar(r.x, l.x, .85, .25);
  c += ink * mix(2.4, 1.7, open) * bar(r.y, .66, .12, .06) * bar(r.x, l.x * .5, .95, .2);
  c += vec3(.75, .9, 1) * 1.2 * bar(r.x, -.8 + l.x * .4, .07, .05) * bar(r.y, 0., .6, .3);
  return c + ink * mix(2., 1.2, open) * bar(r.x, .82 + l.x * .4, .07, .05) * bar(r.y, .1, .6, .3);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x / dpr, res.y - gl_FragCoord.y / dpr), pp = ptr * res; float d = length(p - pp);
  // The surface moves: a slow swell, and ripples around the pointer.
  vec2 swell = vec2(noise(p * .011 + vec2(0, t * .35)), noise(p * .011 + vec2(7, -t * .31))) - .5;
  vec2 q = p + (swell * 7. + (p - pp) / max(d, 1.) * sin(d * .055 - t * 5.) * 6. * exp(-d * d / 26000.)) * min(1., bend * 1.3);
  vec4 f = shape(q); float sd = f.w + (1. - grow) * 70.;
  vec3 col = back(p) * mix(.9, 1., open);
  float shade = smoothstep(30., -8., shape(q - vec2(0, 16)).w + (1. - grow) * 70.); col *= 1. - .72 * shade;
  col += ink * exp(-max(sd, 0.) / 24.) * grow * .07 * (1. - shade);
  float cover = smoothstep(.75, -.75, sd);
  if (cover > 0.) {
    vec2 n = f.xy;
    if (melt > 0.) { vec2 e = vec2(2, 0); vec2 slope = vec2(shape(q + e).w - shape(q - e).w, shape(q + e.yx).w - shape(q - e.yx).w); n = mix(n, slope / max(length(slope), 1e-3) * smoothstep(-24., 0., sd), sin(melt * 3.1416)); }
    n *= min(1., .985 / max(length(n), 1e-4)); float nz = sqrt(1. - dot(n, n));
    vec2 mid = rect.xy + rect.zw * .5, m = mix((p - mid) / 1.7 + mid, p, open); float k = mix(62., 78., open) * (1. - nz * .5) * bend;
    vec3 g = vec3(back(m - n * k).r, back(m - n * k * 1.09).g, back(m - n * k * 1.18).b); g = pow(g, vec3(mix(1.05, .8, open))) * mix(1.75, 1.25, open);
    g *= mix(vec3(1), mix(vec3(.8, .95, 1), ink, .35), f.z * .5) * mix(.25, 1., smoothstep(.1, .8, nz));
    g += mix(vec3(.05, .075, .08), ink * mix(.13, .26, open), .7) * f.z;
    vec3 r = reflect(vec3(0, 0, -1), vec3(n, nz)); g += room(r) * (.2 + 1.1 * (.05 + .95 * pow(1. - nz, 3.2))) + mix(vec3(1), ink, .35) * pow(1. - nz, 5.) * .35;
    vec3 h = normalize(normalize(vec3((pp - p) / 260., 1)) + vec3(0, 0, 1)); g += pow(max(dot(vec3(n, nz), h), 0.), 420.) * 1.6 * exp(-d * d / 120000.);
    col = mix(col, pow(1. - exp(-g * 1.25), vec3(.95)), cover);
  }
  vec2 v = abs(p / res - .5) * 2.; col *= 1. - .5 * pow(v.x, 8.); o = vec4(col + (hash(gl_FragCoord.xy + fract(t)) - .5) / 160., 1);
}`;

/* ------------------------------------------------------------------ WebGL */

const UNIT = { scene: 0, cells: 1, wall: 2, glyphs: 3, atlas: 4, screen: 5, from: 6, to: 7 };

function program(fragment) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
  }
  gl.linkProgram(p);
  const at = {};
  const place = (name) => (at[name] ??= gl.getUniformLocation(p, name));
  gl.useProgram(p);
  for (const [name, unit] of Object.entries(UNIT)) gl.uniform1i(place(name), unit);
  /** Draws to a target. A value is a number or a list of 2 to 4 numbers. */
  return (target, width, height, values) => {
    gl.useProgram(p);
    for (const [name, value] of Object.entries(values)) {
      if (typeof value === "number") gl.uniform1f(place(name), value);
      else gl[`uniform${value.length}fv`](place(name), value);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, width, height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

function texture(filter = gl.LINEAR) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE8); // A unit that no shader reads.
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
const bind = (unit, t) => {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
};

const draw = { scene: program(SCENE), pick: program(PICK), wall: program(WALL), glass: program(GLASS) };
if (gl.getError()) return;
const targets = Object.fromEntries(
  ["scene", "cells", "wall"].map((name) => [name, { texture: texture(name === "wall" ? gl.LINEAR : gl.NEAREST), buffer: gl.createFramebuffer() }]),
);
const glyphs = texture(gl.NEAREST);
const atlas = texture();

/* ------------------------------------------------- Glass: outline to field */

/** The signed distance to the edge of a mask, in its pixels. */
function distance(mask, w, h) {
  const big = 1e6;
  const pass = (inside) => {
    const f = new Float32Array(w * h);
    for (let i = 0; i < f.length; i++) f[i] = mask[i] > 0.5 === inside ? 0 : big;
    const line = (start, step, length) => {
      const v = new Int32Array(length);
      const z = new Float32Array(length + 1);
      const g = new Float32Array(length);
      for (let i = 0; i < length; i++) g[i] = f[start + i * step];
      z[0] = -big;
      z[1] = big;
      for (let q = 1, k = 0; q < length; q++) {
        let s;
        do {
          const r = v[k];
          s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r);
        } while (s <= z[k] && --k > -1);
        v[++k] = q;
        z[k] = s;
        z[k + 1] = big;
      }
      for (let q = 0, k = 0; q < length; q++) {
        while (z[k + 1] < q) k++;
        f[start + q * step] = (q - v[k]) ** 2 + g[v[k]];
      }
    };
    for (let x = 0; x < w; x++) line(x, w, h);
    for (let y = 0; y < h; y++) line(y * w, 1, w);
    return f;
  };
  const out = pass(true);
  const inn = pass(false);
  return out.map((v, i) => Math.sqrt(v) - Math.sqrt(inn[i]) + (Math.abs(v - inn[i]) <= 1.01 ? 0.5 - mask[i] : 0));
}

/** Inflates a drawing like a balloon, so that its flat outline gets a round glass surface. */
function inflate(width, height, paint) {
  const k = Math.min(1.25, 1500 / width);
  const w = Math.round(width * k);
  const h = Math.round(height * k);
  const x = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true });
  x.scale(k, k);
  paint(x);
  const pixels = x.getImageData(0, 0, w, h).data;
  const mask = new Float32Array(w * h);
  const cells = [];
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4 + 3] / 255;
  for (let y = 1; y < h - 1; y++) for (let i = y * w + 1; i < y * w + w - 1; i++) if (mask[i] > 0.5) cells.push(i);

  const u = new Float32Array(w * h);
  for (let n = 0; n < 170; n++) for (const i of cells) u[i] += 1.9 * ((u[i - 1] + u[i + 1] + u[i - w] + u[i + w] + 1) / 4 - u[i]);
  let top = 0;
  for (const i of cells) {
    u[i] = ((2 * Math.max(0, u[i])) / k / k) ** 0.33 * 4.4 * k;
    top = Math.max(top, u[i]);
  }
  const edge = distance(mask, w, h);
  const field = new Float32Array(w * h * 4);
  for (let i = 0; i < mask.length; i++) field[i * 4 + 3] = edge[i] / k;
  for (const i of cells) {
    const gx = (u[i + 1] - u[i - 1]) / 2;
    const gy = (u[i + w] - u[i - w]) / 2;
    const s = 1 / Math.hypot(gx, gy, 0.8);
    field.set([-gx * s, -gy * s, u[i] / top], i * 4);
  }
  for (let n = 0; n < 2; n++) {
    const c = field.slice();
    const r = w * 4;
    for (let y = 1; y < h - 1; y++)
      for (let i = (y * w + 1) * 4; i < (y * w + w - 1) * 4; i++)
        field[i] = (c[i] * 4 + (c[i - 4] + c[i + 4] + c[i - r] + c[i + r]) * 2 + c[i - r - 4] + c[i - r + 4] + c[i + r - 4] + c[i + r + 4]) / 16;
  }
  const t = texture();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, field);
  return t;
}

/** Glass letters that fill a box. Gives the field and its place on the stage. */
function word(lines, box) {
  const pad = 26;
  const face = (x, size) => {
    x.font = `900 ${size}px Anybody`;
    x.letterSpacing = `${size * 0.022}px`;
  };
  const probe = document.createElement("canvas").getContext("2d");
  face(probe, 100);
  const wide = Math.max(...lines.map((l) => probe.measureText(l).width)) / 100;
  const size = Math.min(box.w / wide, box.h / (lines.length * 0.98));
  const w = wide * size + pad * 2;
  const h = lines.length * 0.98 * size + pad * 2;
  const field = inflate(w, h, (x) => {
    face(x, size);
    x.textAlign = "center";
    lines.forEach((l, i) => x.fillText(l, w / 2, pad + (i * 0.98 + 0.765) * size));
  });
  return { field, rect: [box.x - w / 2, box.y - h / 2, w, h], bend: Math.min(1, size / 300) };
}

/** Glass in the shape of a picture. */
function mark(image, box) {
  const pad = 26;
  const k = Math.min(box.w / image.naturalWidth, box.h / image.naturalHeight);
  const w = image.naturalWidth * k + pad * 2;
  const h = image.naturalHeight * k + pad * 2;
  const field = inflate(w, h, (x) => x.drawImage(image, pad, pad, w - pad * 2, h - pad * 2));
  return { field, rect: [box.x - w / 2, box.y - h / 2, w, h], bend: Math.min(1, h / 330) };
}

/* --------------------------------------------------------------- Projects */

const load = (src) =>
  new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = fail;
    image.src = src;
  });

/** The screen of a project that has no picture. */
function terminal({ repo, stack }, about, color) {
  const c = Object.assign(document.createElement("canvas"), { width: 1280, height: 800 });
  const x = c.getContext("2d");
  x.fillStyle = "#07100c";
  x.fillRect(0, 0, 1280, 800);
  let y = 104;
  const size = 50;
  x.font = `500 ${size}px "Geist Mono"`;
  const print = (text, style) => {
    x.fillStyle = style;
    let line = "";
    for (const part of `${text} `.split(/(?<= )/)) {
      if (x.measureText(line + part.trimEnd()).width > 1090) {
        x.fillText(line, 120, y);
        y += size * 1.45;
        line = "";
      }
      line += part;
    }
    x.fillText(line, 120, y);
    y += size * 1.45;
  };
  print(`$ gh repo view ${repo}`, "#7d978a");
  y += 40;
  print(about, "#e9fff3");
  y += 40;
  if (stack) print(stack, color);
  if (stack) y += 40;
  print("$ █", "#7d978a");
  return c;
}

const home = { id: "", color: GREEN, lines: () => (portrait() ? ["nate", "ships"] : ["nateships"]) };
const projects = cards.map((card) => {
  const color = card.style.getPropertyValue("--c").trim();
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16) / 255);
  return { id: card.id, card, css: color, color: [r, g, b], lines: () => split(card.dataset.project) };
});

/** A long name takes two lines, so that its letters stay large. */
function split(name) {
  if (name.length < 9) return [name];
  const cuts = [...name.matchAll(/[-. _]/g)].map((m) => m.index + 1);
  const cut = cuts.sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2))[0];
  return cut ? [name.slice(0, cut), name.slice(cut)] : [name];
}

let W, H, dpr, cell, grid;
let detail = 1;
let round = 0; // The number of the layout, so that slow work for an old one is dropped.
const portrait = () => W < 620;

/** Loads the pictures of a project and makes its glass, once for each layout. */
function prepare(p) {
  if (p.asked !== round) {
    p.asked = round;
    p.job = make(p);
  }
  return p.job;
}
async function make(p) {
  const now = round;
  if (p !== home && !p.image) {
    const { mark: m, screen } = p.card.dataset;
    const about = p.card.querySelector("p").textContent;
    [p.mark, p.image] = await Promise.all([m && load(m), screen ? load(screen) : terminal(p.card.dataset, about, p.css)]);
    p.ratio = (p.image.naturalWidth ?? p.image.width) / (p.image.naturalHeight ?? p.image.height);
    p.screen = texture();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }
  if (now !== round) return;
  if (p.glass) gl.deleteTexture(p.glass.field);
  if (p === home) {
    p.glass = word(home.lines(), { x: W / 2, y: H / 2, w: W * (portrait() ? 0.86 : 0.93), h: H * 0.86 });
  } else {
    // The screen is on the right, and the glass is over its left edge.
    const tall = portrait();
    const h = Math.min(H * (tall ? 0.74 : 0.84), (W * (tall ? 0.8 : 0.6)) / p.ratio);
    const w = h * p.ratio;
    const g = p.mark ? { w: H * (tall ? 0.44 : 0.72), h: H * (tall ? 0.42 : 0.68) } : { w: W * (tall ? 0.56 : 0.4), h: H * (tall ? 0.36 : 0.62) };
    const gw = p.mark ? Math.min(g.w, (g.h * p.mark.naturalWidth) / p.mark.naturalHeight) : g.w;
    const over = tall ? 0.72 : p.mark ? 0.24 : 0.08;
    const all = Math.min(w + gw * (1 - over), W * 0.95);
    const left = (W - all) / 2;
    const box = { ...g, x: left + gw / 2, y: H * (tall ? 0.7 : 0.52) };
    p.glass = p.mark ? mark(p.mark, box) : word(p.lines(), box);
    p.at = [(left + all - w / 2 - W / 2) / H, tall ? 0.04 : 0, 0];
    p.size = [w / H / 2, h / H / 2, 0.02];
  }
  p.ready = round;
}

/* ----------------------------------------------------------------- Layout */

function layout() {
  const box = canvas.getBoundingClientRect();
  W = box.width;
  H = box.height;
  round++;
  dpr = Math.min(devicePixelRatio, 2) * detail;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  cell = portrait() ? [6, 10] : [7, 12];
  grid = [Math.ceil(W / cell[0]), Math.ceil(H / cell[1])];
  const sizes = { scene: [grid[0] * 2, grid[1] * 3], cells: grid, wall: [canvas.width, canvas.height] };
  for (const [name, target] of Object.entries(targets)) {
    bind(UNIT[name], target.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ...sizes[name], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
  }
  characters();
}

/** Draws the 95 characters, and measures how much ink each has in 2 x 3 parts. */
function characters() {
  const w = Math.round(cell[0] * dpr);
  const h = Math.round(cell[1] * dpr);
  const c = Object.assign(document.createElement("canvas"), { width: w * 95, height: h });
  const x = c.getContext("2d", { willReadFrequently: true });
  x.fillRect(0, 0, c.width, h);
  x.fillStyle = "#fff";
  x.font = `700 ${h * 0.94}px "Geist Mono"`;
  x.textAlign = "center";
  for (let i = 0; i < 95; i++) {
    x.save();
    x.beginPath();
    x.rect(i * w, 0, w, h);
    x.clip();
    x.fillText(String.fromCharCode(32 + i), (i + 0.5) * w, h * 0.79);
    x.restore();
  }
  bind(UNIT.atlas, atlas);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);

  const pixels = x.getImageData(0, 0, c.width, h).data;
  const parts = new Float32Array(95 * 2 * 4);
  let top = 0;
  for (let g = 0; g < 95; g++)
    for (let r = 0; r < 6; r++) {
      const [x0, y0] = [Math.floor(g * w + (r % 2) * (w / 2)), Math.floor((Math.floor(r / 2) * h) / 3)];
      let sum = 0;
      let n = 0;
      for (let b = y0; b < y0 + h / 3; b++)
        for (let a = x0; a < x0 + w / 2; a++, n++) sum += pixels[(Math.min(h - 1, b) * c.width + a) * 4];
      const ink = sum / n / 255;
      parts[r < 4 ? g * 4 + r : (95 + g) * 4 + r - 4] = ink;
      top = Math.max(top, ink);
    }
  bind(UNIT.glyphs, glyphs);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 95, 2, 0, gl.RGBA, gl.FLOAT, parts.map((v) => Math.min(1, (v / top) * 1.2)));
}

/* -------------------------------------------------------------- Animation */

const ease = (x) => x * x * (3 - 2 * x);
const mix = (a, b, k) => (typeof a === "number" ? a + (b - a) * k : a.map((v, i) => v + (b[i] - v) * k));

let from = home; // What the stage shows, or leaves.
let to = home; // Where it goes.
let wanted = home;
let melt = 0;
let decode = 0;
let spin = 0;
let age = 0;
let clock = 0;
let pointer = [0.62, 0.4];
let aim = null;

function step(dt) {
  if (still.matches) {
    if (wanted.ready === round) from = to = wanted;
    [melt, decode, age, clock] = [0, to === home ? 0 : 1, 9, 9];
    spin = to === home ? 0.5 : 0;
    return;
  }
  clock += dt;
  age += dt;
  const target = aim ?? [0.5 + 0.34 * Math.sin(clock * 0.5), 0.42 + 0.2 * Math.cos(clock * 0.8)];
  pointer = mix(pointer, target, 1 - Math.exp(-dt * 5));

  if (from === to && wanted !== to && wanted.ready === round) {
    to = wanted;
    melt = 0;
  }
  if (from !== to) {
    decode = Math.max(0, decode - dt * 5);
    melt = Math.min(1, melt + dt * (wanted === to ? 1.25 : 3));
    if (melt === 1) {
      from = to;
      melt = 0;
    }
  } else if (to !== home) decode = Math.min(1, decode + dt * 1.1);

  // The bar turns, and stops with its front to the viewer when it opens.
  const flat = Math.round(spin / Math.PI / 2) * Math.PI * 2;
  if (to === home) spin += dt * 0.55;
  else spin += (flat - spin) * (1 - Math.exp(-dt * 7));
}

function render() {
  const k = ease(melt);
  const [a, b] = [from, to];
  const near = melt < 0.5 ? a : b; // The project whose screen is up.
  const show = near === home ? (a === home ? b : a) : near;
  // Open is 0 for the bar and 1 for the screen. Between two projects it closes for a moment.
  const open = from === to ? (to === home ? 0 : 1) : a === home ? k : b === home ? 1 - k : 1 - 0.9 * Math.sin(melt * Math.PI) ** 2;
  const grow = 1 - (1 - Math.min(1, age / 1.7)) ** 3;
  const color = mix(a.color, b.color, k);
  const sway = [(pointer[0] - 0.5) * 0.25, (pointer[1] - 0.5) * 0.18];
  const bar = [(W / H) * 0.62, 0.27, 0.27];
  const place = {
    res: [W, H],
    t: clock,
    ink: color,
    at: show === home ? [0, 0, -0.1] : mix([0, 0, -0.1], show.at, open),
    size: show === home ? bar : mix(bar, show.size, open),
    turn: [mix(sway[0] * 0.6, -0.16 + sway[0], open), sway[1] * mix(0.6, 1, open)],
  };
  if (show !== home) bind(UNIT.screen, show.screen);
  bind(UNIT.from, a.glass.field);
  bind(UNIT.to, b.glass.field);

  draw.scene(targets.scene.buffer, grid[0] * 2, grid[1] * 3, { ...place, samples: [grid[0] * 2, grid[1] * 3], spin, open, grow });
  draw.pick(targets.cells.buffer, ...grid, { t: clock, boil: Math.max(4 * open * (1 - open), 1 - age / 1.6, 0) });
  draw.wall(targets.wall.buffer, canvas.width, canvas.height, { ...place, cell, dpr, decode });
  const rect = mix(a.glass.rect, b.glass.rect, k);
  const scale = (g) => Math.sqrt((rect[2] / g.rect[2]) * (rect[3] / g.rect[3]));
  draw.glass(null, canvas.width, canvas.height, {
    res: [W, H], dpr, t: clock, ink: color, ptr: pointer, rect, grow, melt, open,
    scaleA: scale(a.glass), scaleB: scale(b.glass), bend: mix(a.glass.bend, b.glass.bend, k),
  });
}

/* ------------------------------------------------------------------ Input */

function show(p) {
  if (p === wanted) return;
  wanted = p;
  for (const { card } of projects) card.classList.toggle("on", card === p.card);
  prepare(p).then(wake, () => {});
}

const main = document.querySelector("main");
const hover = matchMedia("(hover: hover)");
let tour = null;
const stopTour = () => clearTimeout(tour);

for (const p of projects) {
  const on = () => {
    stopTour();
    show(p);
  };
  p.card.addEventListener("pointerenter", (e) => e.pointerType !== "touch" && on());
  p.card.addEventListener("focusin", on);
}
// The last cell is a link, not a project.
for (const type of ["pointerenter", "focusin"]) document.querySelector(".rest").addEventListener(type, () => show(home));
main.addEventListener("pointerleave", (e) => e.pointerType !== "touch" && show(home));
main.addEventListener("focusout", (e) => main.contains(e.relatedTarget) || show(home));
addEventListener("pointermove", (e) => {
  const box = canvas.getBoundingClientRect();
  aim = [(e.clientX - box.left) / W, (e.clientY - box.top) / H];
});

// Without a mouse, the project that you scroll to is on. The line that picks it
// moves down the page with the scroll, so the first and the last one get their turn.
function scrolled() {
  if (hover.matches) return;
  if (scrollY < 60) return show(home);
  const top = canvas.getBoundingClientRect().bottom;
  const line = top + 40 + (innerHeight - top - 40) * Math.min(1, scrollY / (document.documentElement.scrollHeight - innerHeight));
  show(projects.findLast((p) => p.card.getBoundingClientRect().top <= line) ?? projects[0]);
}
addEventListener("scroll", scrolled, { passive: true });

/** Shows each of the first projects once, so that a visitor sees what the stage does. */
function play(list = [...projects.slice(0, 3), home], wait = 3800) {
  if (!hover.matches || still.matches) return;
  tour = setTimeout(() => {
    show(list[0]);
    if (list.length > 1) play(list.slice(1), 4200);
  }, wait);
}

/* -------------------------------------------------------------------- Run */

let seen = true;
let last = 0;
let slow = 0;
let frame = 0;

function loop(now) {
  frame = 0;
  const gap = now - last;
  last = now;
  step(Math.min(0.05, gap / 1000));
  render();
  // A slow machine gets fewer pixels. The limit is above 33 ms, because Low Power Mode draws 30 frames a second.
  if (gap < 200 && age > 2) slow = Math.max(0, slow + (gap > 40 ? 1 : -1));
  if (slow > 50 && detail > 0.5) {
    detail *= 0.75;
    slow = 0;
    resize();
  }
  if (!still.matches) wake();
}
function wake() {
  if (!frame && seen && !document.hidden && !window.manual) frame = requestAnimationFrame(loop);
}
async function resize() {
  layout();
  await Promise.all([home, from, to, wanted].map(prepare));
  wake();
}

const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 200));
const quiet = () => new Promise((done) => idle(done, { timeout: 1500 }));

async function start() {
  await Promise.all([document.fonts.load("900 100px Anybody"), document.fonts.load('700 20px "Geist Mono"'), document.fonts.load('500 20px "Geist Mono"')]);
  layout();
  await prepare(home);
  document.documentElement.classList.add("live");
  let width = innerWidth;
  let timer;
  addEventListener("resize", () => {
    // On a phone, the browser bars change the height all the time.
    if (innerWidth === width && !hover.matches) return;
    width = innerWidth;
    clearTimeout(timer);
    timer = setTimeout(resize, 120);
  });
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  }).observe(canvas);
  document.addEventListener("visibilitychange", wake);
  still.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", () => {
    seen = false;
    document.documentElement.classList.remove("live");
    canvas.remove();
  });
  wake();
  play();
  scrolled();
  for (const p of projects) {
    await quiet();
    await prepare(p).catch(() => {});
  }
}

// For the tests: `stage.step(seconds)` moves the clock by hand after `manual = true`.
window.stage = { step: (dt) => (step(dt), render()), show: (id) => show(projects.find((p) => p.id === id) ?? home), stopTour, projects };
start();
})();
