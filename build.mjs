// Writes public/index.html from projects.json and page.html. Run `node build.mjs`.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const projects = JSON.parse(read("projects.json"));

/** The address of a picture of a project, if there is one in public/projects/<id>/. */
const picture = (id, file) => {
  const path = `/projects/${id}/${file}`;
  return existsSync(new URL(`public${path}`, import.meta.url)) ? path : null;
};

function card({ id, name = id, color, about, website, repo, releases, install, stack = [] }) {
  for (const [key, value] of Object.entries({ id, color, about, repo })) if (!value) throw new Error(`projects.json: "${id}" has no "${key}"`);
  const source = `https://github.com/${repo}`;
  const logo = picture(id, "logo.svg");
  const icon = picture(id, "icon.webp");
  const data = { project: name, repo, mark: picture(id, "mark.svg"), screen: picture(id, "screen.webp"), stack: stack.join(" · ") };
  const attributes = Object.entries(data).filter(([, value]) => value).map(([key, value]) => ` data-${key}="${escape(value)}"`).join("");
  const title = logo ? `<img src="${logo}" alt="${escape(name)}">` : (icon ? `<img src="${icon}" alt="">` : "") + escape(name);
  const links = [
    website && `<a href="${escape(website)}">Website</a>`,
    `<a href="${source}">Source</a>`,
    releases && `<a href="${source}/releases/latest" data-release="${escape(repo)}">Latest release</a>`,
  ];
  return `  <article id="${id}" style="--c:${color}"${attributes}>
    <h2><a href="${escape(website ?? source)}">${title}</a></h2>
    <p>${escape(about)}</p>
${install ? `    <div class="install"><code>${escape(install)}</code><button type="button">Copy</button></div>\n` : ""}    <p class="links">${links.filter(Boolean).join("")}</p>
  </article>`;
}

const names = projects.slice(0, 3).map((p) => p.name ?? p.id).join(", ") + " and more";
const html = read("page.html").replaceAll("{{names}}", escape(names)).replace("{{projects}}", () => projects.map(card).join("\n"));
writeFileSync(new URL("public/index.html", import.meta.url), html);
console.log(`public/index.html: ${projects.length} projects`);
