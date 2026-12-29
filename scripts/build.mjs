import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { icon, wordmark } from "./icons.mjs";

const root = new URL("../", import.meta.url);
const projects = JSON.parse(readFileSync(new URL("projects.json", root), "utf8"));
const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const repoURL = (repo) => "https://github.com/nateships/" + repo;
const seen = new Set();
for (const p of projects) {
  if (!/^[\w.-]+$/.test(p.repo) || seen.has(p.repo) || !p.description)
    throw Error("Check project " + p.repo);
  seen.add(p.repo);
  p.name ??= p.repo;
  p.source = repoURL(p.repo);
  if (p.featured && !p.screenshot) throw Error("Missing screenshot for " + p.repo);
}

// Refresh release links at deploy time. A rate limit or network outage leaves
// the verified version from the catalog in place, even with JS disabled.
if (process.env.VERCEL || process.argv.includes("--refresh")) {
  await Promise.all(
    projects
      .filter((p) => p.version)
      .map(async (p) => {
        try {
          const res = await fetch(
            "https://api.github.com/repos/nateships/" + p.repo + "/releases/latest",
            { signal: AbortSignal.timeout(4000) },
          );
          if (!res.ok) throw Error(res.status);
          const { tag_name } = await res.json();
          if (/^v\d+\.\d+\.\d+$/.test(tag_name)) {
            if (p.command?.startsWith("uses: "))
              p.command = p.command.replace("@" + p.version, "@" + tag_name);
            p.version = tag_name;
          }
        } catch (error) {
          console.warn("Using saved release for", p.repo, error.message);
        }
      }),
  );
}

const featured = projects.filter((p) => p.featured);
const more = projects.filter((p) => !p.featured);
const mark = (p) =>
  p.icon ? `<img class="mark" src="/${esc(p.icon)}" alt="">` : icon(p.symbol || "terminal");
const profile = (key, name, url) =>
  `<a class="profile" href="${url}" aria-label="${name}">${icon(key)}<span>${name}</span>${icon("out")}</a>`;
const profiles =
  profile("github", "GitHub", "https://github.com/nateships") +
  profile("linkedin", "LinkedIn", "https://www.linkedin.com/in/nateofarrell/");
const release = (p) =>
  p.version
    ? `<a class="version" aria-label="${esc(p.name)} release ${esc(p.version)}"
  href="${p.source}/releases/tag/${encodeURIComponent(p.version)}">${esc(p.version)}</a>`
    : "";
const links = (p) => `<div class="links">
  ${p.website ? `<a href="${esc(p.website)}">Website ${icon("out")}</a>` : ""}
  ${p.guide ? `<a href="${esc(p.guide)}">Setup ${icon("out")}</a>` : ""}
  <a href="${p.source}">${icon("github")}Source</a>
</div>`;
const command = (p) =>
  p.command
    ? `<div class="command">
  <code>${esc(p.command)}</code>
  <button type="button" class="copy-btn enhanced" aria-label="Copy ${esc(p.name)} ${p.command.startsWith("uses:") ? "workflow step" : "install command"}">
    ${icon("copy")}${icon("done")}<span>Copy</span>
  </button>
</div>`
    : "";
function spotlight(p, i) {
  const [width, height] = p.size;
  return `<div class="feature" role="group" id="${p.repo}" data-scene="${esc(p.scene || "")}" aria-label="${esc(p.name)}">
    <article class="intro">
      <div class="title"><h3><a href="${esc(p.website || p.source)}">${
        p.logo ? `<img class="logo" src="/${esc(p.logo)}" alt="${esc(p.name)}">` : mark(p) + esc(p.name)
      }</a></h3>${release(p)}</div>
      <p>${p.intro ? `<strong>${esc(p.intro)}</strong> ` : ""}${esc(p.description)}</p>
      ${command(p)}
      ${links(p)}
    </article>
    <a class="shot${width < height ? " portrait" : ""}" href="/${esc(p.screenshot)}" aria-label="Enlarge ${esc(p.name)} screenshot">
      <img src="/${esc(p.screenshot)}" alt="${esc(p.alt)}" width="${width}" height="${height}"${i ? ' loading="lazy" fetchpriority="low"' : ""}>
      <span>${icon("zoom")}</span>
    </a>
  </div>`;
}
const row = (p) => `<article class="row" id="${p.repo}">
  <div class="title"><h3><a href="${esc(p.website || p.source)}">${mark(p)}${esc(p.name)}</a></h3>${release(p)}</div>
  <div><p>${esc(p.description)}</p>${command(p)}</div>
  ${links(p)}
</article>`;

const close = `<button class="close" type="button" aria-label="Close">${icon("close")}</button>`;
const site = "https://nateships.dev/";
const title = "nateships — Open source Mac apps and developer tools";
const description =
  "Open source apps by Nate O’Farrell. Compare files with hemodiff, get temporary cloud credentials with rolle, and set a Mac sleep timer with SleepBar.";
const image = site + "og.png";
const imageAlt =
  "nateships — I ship open source apps and developer tools. Emma sits beside a pixel-art computer overlooking the city at sunset.";
const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: title,
  description,
  url: site,
  image,
  isPartOf: { "@type": "WebSite", name: "nateships", url: site },
};
const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#0b0b13">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${site}">

  <meta property="og:type" content="website">
  <meta property="og:site_name" content="nateships">
  <meta property="og:locale" content="en_US">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${site}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(imageAlt)}">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@nateships_">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${image}">
  <meta name="twitter:image:alt" content="${esc(imageAlt)}">

  <link rel="icon" sizes="32x32" href="/favicon.ico">
  <link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png">
  <link rel="icon" type="image/png" sizes="96x96" href="/icon-96.png">
  <link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <script type="application/ld+json">${JSON.stringify(structuredData).replaceAll("<", "\\u003c")}</script>

  <link rel="preload" as="font" type="font/woff2" crossorigin href="/fonts/mona-sans.woff2">
  <link rel="preload" as="image" href="/after-hours.webp" fetchpriority="high">
  <link rel="stylesheet" href="/style.css">
  <link rel="stylesheet" href="/responsive.css">
  <script type="module" src="/main.js"></script>
</head>
<body id="top">
  <div class="pixel-grid" aria-hidden="true"></div>
  <a href="#projects" class="skip">Skip to projects</a>
  <header>
    <nav class="wrap" aria-label="Main navigation">
      <a class="author" href="https://nate.cx"><img src="/favicon.svg" alt="" width="34" height="28">Nate O’Farrell</a>
      <details class="menu">
        <summary>Projects ${icon("chevron")}</summary>
        <div>${projects.map((p) => `<a href="#${p.repo}">${mark(p)}${esc(p.name)}</a>`).join("")}</div>
      </details>
      ${profiles}
    </nav>
    <div class="studio">
      <div class="scene">
        <img class="art" src="/after-hours.webp" width="1983" height="793" fetchpriority="high" alt="A pixel-art coding desk at sunset. Emma, a tan and white dog, licks her nose next to the computer.">
        <canvas class="motion" width="1200" height="600" aria-hidden="true"></canvas>
        <button class="spot weather enhanced" aria-label="Toggle rain" aria-pressed="false"></button>
        <button class="spot sky enhanced" aria-label="Toggle night sky" aria-pressed="false"><span></span></button>
        <button class="spot computer enhanced" aria-label="Switch featured app on the computer">
          <span class="display" aria-hidden="true">
            <svg class="cloud" viewBox="0 0 48 32">
              <path fill="#69bcfb" d="M5 13h3V9h5V5h4V2h10v3h4v4h4v4h5v3h3v7h-3v3H6v-3H3v-8h2z"/>
              <path fill="#bdedff" d="M5 15h5v-4h5V7h4V4h6v3h-5v3h-3v4h-5v3H5z"/>
              <path class="key" fill="#ff9659" stroke="#171123" fill-rule="evenodd" d="M17 14h9v3h2v2h13v7h-3v-3h-3v3h-3v-3h-4v3h-2v2h-9v-2h-3V17h3zm1 5v4h4v-4z"/>
            </svg>
            <svg class="sleep" viewBox="0 0 48 32">
              <path fill="#fdd897" d="M14 6h6v3h-4v8h3v3h9v3h-2v3h-4v2H12v-2H8v-4H6V12h3V9h5z"/>
              <path class="snooze" fill="#a9caff" d="M24 9h7v4h-2v2h-2v1h4v2h-7v-4h2v-2h2v-1h-4zm10-7h9v4h-2v2h-2v2h-2v1h6v2h-9V9h2V7h2V5h2V4h-6z"/>
            </svg>
            <span></span>
          </span>
        </button>
        <button class="spot dog enhanced" aria-label="Pet Emma"></button>
        <button class="spot mug enhanced" aria-label="Warm up the coffee"></button>
        <button class="spot keyboard enhanced" aria-label="Ship it"></button>
        <button class="spot disks enhanced" aria-label="Toggle screensaver" aria-pressed="false"></button>
      </div>
      <div class="wrap">
        <div class="hero">
          <div class="wordmark">
            <h1>${wordmark}</h1>
            <button class="motion-toggle enhanced" aria-label="Pause animations"></button>
          </div>
          <p>I ship open source apps and developer tools.</p>
          <div class="actions">
            <a class="browse" href="#projects">Explore projects ${icon("down")}</a>
          </div>
        </div>
      </div>
    </div>
  </header>
  <main class="wrap" id="projects">
    <section aria-labelledby="featured">
      <div class="bar">
        <h2 id="featured">${icon("apps")}Featured apps</h2>
        <div class="tabs" aria-label="Featured apps">${featured
          .map((p) => `<a id="tab-${p.repo}" href="#${p.repo}">${mark(p)}${esc(p.name)}</a>`)
          .join("")}</div>
      </div>
      <div class="showcase">${featured.map(spotlight).join("")}</div>
    </section>
    <section aria-labelledby="more" class="more">
      <div class="bar"><h2 id="more">${icon("folder")}More projects</h2></div>
      ${more.map(row).join("")}
    </section>
  </main>
  <footer class="wrap"><a href="#top"><img src="/favicon.svg" alt="" width="24" height="20">nateships.dev</a>
    <a href="https://nate.cx">nate.cx ${icon("out")}</a>${profiles}</footer>
  <dialog class="viewer" aria-label="Product screenshot">
    <div class="image-area" role="button" tabindex="0" aria-label="Toggle actual size"></div>${close}
  </dialog>
  <div role="status" class="notice"></div>
  <div role="status" class="copy-status"></div>
  <script>
    if (location.hostname === 'nateships.dev') {
      window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments) }
      const insights = document.createElement('script')
      insights.src = '/_vercel/insights/script.js'
      insights.defer = true
      document.head.append(insights)
    }
  </script>
</body>
</html>`;
cpSync(new URL("public", root), new URL("dist", root), { recursive: true });
writeFileSync(new URL("dist/index.html", root), html);
console.log("Built", projects.length, "projects.");
