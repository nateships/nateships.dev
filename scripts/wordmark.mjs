// Draws the name as a contribution calendar: 53 weeks by 7 days.
// Run `node scripts/wordmark.mjs` after a change. It writes the SVG files in public/.
import { writeFileSync } from "node:fs";

const font = {
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
};
const green = [46, 160, 67];
const blue = [31, 111, 235];

const mix = (t) => `rgb(${green.map((g, i) => Math.round(g + (blue[i] - g) * t)).join(" ")})`;

/** The cells of some lines of text, seven rows for each line and one row between lines. */
function cells(lines) {
  const width = Math.max(...lines.map((l) => l.length * 6 - 1));
  let out = "";
  lines.forEach((line, n) => {
    for (let x = 0; x < width; x++) {
      const glyph = font[line[Math.floor(x / 6)]];
      for (let y = 0; y < 7; y++) {
        const on = glyph?.[y][x % 6] === "#";
        const at = `x="${x * 10}" y="${(n * 8 + y) * 10}"`;
        out += on
          ? `<rect class="on" ${at} fill="${mix(x / (width - 1))}" style="animation-delay:${x * 14 + y * 22 + n * 200}ms"/>`
          : `<rect class="off" ${at}/>`;
      }
    }
  });
  return { out, width: width * 10 - 2, height: lines.length * 80 - 12 };
}

function wordmark(file, lines) {
  const { out, width, height } = cells(lines);
  writeFileSync(
    new URL(`../public/${file}`, import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><style>
rect{width:8px;height:8px;rx:1.6px}
.off{fill:#e9ecef}
@media(prefers-color-scheme:dark){.off{fill:#1b2129}}
@media(prefers-reduced-motion:no-preference){.on{animation:commit .5s both}}
@keyframes commit{from{opacity:.08}to{opacity:1}}
</style>${out}</svg>\n`,
  );
}

wordmark("wordmark.svg", ["NATESHIPS"]);
wordmark("wordmark-phone.svg", ["NATE", "SHIPS"]);

const n = font.N.flatMap((row, y) =>
  [...row].map((c, x) => (c === "#" ? `<rect x="${x * 10 + 11}" y="${y * 10 + 1}" width="8" height="8" rx="1.6" fill="${mix(x / 4)}"/>` : "")),
).join("");
writeFileSync(new URL("../public/favicon.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 70">${n}</svg>\n`);
