// Writes public/index.html from projects.json and page.html. Run `node build.mjs`.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { NARROW, still, WIDE } from "./public/lines.js";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const projects = JSON.parse(read("projects.json"));

function article({ id, name = id, color, title, about, website, repo, releases, install }, index) {
  for (const [key, value] of Object.entries({ id, color, title, about, repo })) if (!value) throw new Error(`projects.json: "${id}" has no "${key}"`);
  const source = `https://github.com/${repo}`;
  const picture = `/pictures/${id}.webp`;
  const image = existsSync(new URL(`public${picture}`, import.meta.url)) ? `<img src="${picture}" alt="" decoding="sync">` : `<p class="big">${escape(title)}</p>`;
  const links = [
    website && `<a href="${escape(website)}">Website</a>`,
    `<a href="${source}">Source</a>`,
    releases && `<a href="${source}/releases/latest" data-release>Latest release</a>`,
  ];
  return `<article id="${id}"${index === 0 ? ' class="on"' : ""} style="--c:${color}" data-repo="${escape(repo)}">
  <div class="row"><h2><a href="${escape(website ?? source)}">${escape(name)}</a></h2><p>${escape(title)}</p><time></time></div>
  <div class="detail"><div class="frame">
    ${image}
    <p class="about">${escape(about)}</p>
    <p class="links">${links.filter(Boolean).join("")}</p>
    ${install ? `<div class="install"><code>${escape(install)}</code><button type="button">Copy</button></div>` : ""}
  </div></div>
</article>`;
}

const names = `${projects.slice(0, 3).map((p) => p.name ?? p.id).join(", ")} and more`;
const parts = {
  names: escape(names),
  first: escape(projects[0].name ?? projects[0].id),
  name: still(WIDE, projects.length, "wide") + still(NARROW, projects.length, "narrow"),
  projects: projects.map(article).join("\n"),
};
writeFileSync(new URL("public/index.html", import.meta.url), read("page.html").replace(/{{(\w+)}}/g, (_, key) => parts[key]));
console.log(`public/index.html: ${projects.length} projects`);
