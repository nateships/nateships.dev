// The command line at the bottom of the page. The output goes where the picture of the project is.

import { ago, commits, files } from "./github.js";

const encode = (text) => new TextEncoder().encode(text);
const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};

/** A hash as a bar code: 160 bits. */
function code(sha) {
  const bits = [...sha].map((hex) => Number.parseInt(hex, 16).toString(2).padStart(4, "0")).join("");
  const bars = [...bits.matchAll(/1+/g)].map(({ index, 0: run }) => `M${index} 0h${run.length}v1h-${run.length}z`).join("");
  const box = element("span", { className: "code" });
  box.innerHTML = `<svg viewBox="0 0 160 1" preserveAspectRatio="none" aria-hidden="true"><path d="${bars}"/></svg>`;
  return box;
}

const bytes = (n) => (n < 1000 ? `${n} B` : `${(n / 1000).toFixed(1)} kB`);

export function createShell({ projects, strings, current, select, copy, sound }) {
  const form = document.querySelector(".shell");
  const input = form.querySelector("input");
  const where = form.querySelector("label span");
  const keys = form.querySelector(".keys");
  const out = element("div", { className: "out", tabIndex: 0, role: "log", ariaLabel: "Output" });
  let run = 0; // Only the last command can print.
  let ringing = false;

  const commands = {
    log: {
      about: "the last commits, tap one to send its bits",
      async *run(p) {
        for (const { sha, date } of await answer(p, `repos/${p.repo}/commits`, commits(p.repo))) {
          const when = element("span", {}, ago(date));
          const onclick = async () => {
            strings.send(current(), sha.match(/../g).map((hex) => Number.parseInt(hex, 16)));
            if (!(await copy(sha))) return;
            when.textContent = "copied";
            setTimeout(() => (when.textContent = ago(date)), 1500);
          };
          yield element("button", { type: "button", className: "commit", onclick }, element("b", {}, sha.slice(0, 7)), code(sha), when);
        }
      },
    },
    strum: { about: "play all the lines", now: () => strings.strum() },
    ls: {
      about: "the files in the repo",
      async *run(p) {
        const all = await answer(p, `repos/${p.repo}/contents`, files(p.repo));
        for (const { name, type, size } of all.toSorted((a, b) => (a.type === "dir" ? 0 : 1) - (b.type === "dir" ? 0 : 1)))
          yield element("a", { className: "file", href: `https://github.com/${p.repo}/${type === "dir" ? "tree" : "blob"}/HEAD/${name}` }, element("b", {}, type === "dir" ? `${name}/` : name), element("span", {}, type === "dir" ? "" : bytes(size)));
      },
    },
    ping: {
      about: "how long its server takes to answer you",
      async *run(p) {
        const { origin, host } = new URL(p.website ?? "https://github.com");
        yield `ping ${host}`;
        const times = [];
        for (let i = 1; i <= 5; i++) {
          strings.send(current(), encode("ping"));
          const start = performance.now();
          try {
            await fetch(`${origin}/?ping=${i}`, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(5000) });
          } catch {
            yield `no answer from ${host}`;
            break;
          }
          times.push(performance.now() - start);
          strings.send(current(), encode("pong"), true);
          yield `${i}  ${"▪".repeat(Math.min(24, Math.ceil(times.at(-1) / 15)))} ${Math.round(times.at(-1))} ms`;
          await new Promise((next) => setTimeout(next, 350));
        }
        if (times.length) yield `best ${Math.round(Math.min(...times))} ms, worst ${Math.round(Math.max(...times))} ms`;
      },
    },
    sound: { about: "hear the lines when you drag across them", for: () => !ringing, now: () => (sound((ringing = true)), strings.strum()) },
    mute: { about: "turn the sound off", for: () => ringing, now: () => sound((ringing = false)) },
    install: {
      about: "copy the command that installs it",
      for: (p) => Boolean(p.install),
      async *run(p) {
        yield p.install;
        yield (await copy(p.install)) ? "Copied. Paste it in your terminal." : "Your browser did not let me copy it.";
      },
    },
    open: {
      about: "go to its website or its source",
      async *run(p) {
        const url = p.website ?? `https://github.com/${p.repo}`;
        yield element("a", { href: url }, url);
        window.open(url, "_blank", "noopener");
      },
    },
    pause: { about: "stop the bits on the lines", for: () => !strings.paused(), now: () => strings.pause(true) },
    play: { about: "let the bits go on", for: () => strings.paused(), now: () => strings.pause(false) },
    clear: { about: "back to the picture", now: () => clear() },
    help: {
      about: "this list",
      async *run() {
        for (const name of names()) yield element("button", { type: "button", className: "entry", onclick: () => enter(name) }, element("b", {}, name), element("span", {}, commands[name].about));
        yield "A project name selects it. The arrow keys go up and down.";
        yield "Each bit on a line is real: the hashes of its last commits, and what you type.";
      },
    },
    rm: { now: () => (strings.drop(), "All gone. Good thing it is in Git.") },
    sudo: { now: () => "You are not in the sudoers file. The lines will hear about this." },
  };
  const other = { git: "log", dir: "ls", ll: "ls", exit: "clear", brew: "install", "?": "help", cd: "", cat: "ls", vim: "ls", vi: "ls" };

  /** The question goes out along the line as bits, and the answer comes back. */
  async function answer(p, path, promise) {
    const i = projects.indexOf(p);
    strings.send(i, encode(`GET /${path}`));
    const data = await promise;
    strings.send(i, encode(JSON.stringify(data).slice(0, 48)), true);
    return data;
  }

  /** The commands that the selected project has now. */
  const names = () => Object.keys(commands).filter((name) => commands[name].about && (commands[name].for?.(projects[current()]) ?? true));
  const find = (word) => projects.findIndex((p) => word && [p.id, p.name].some((n) => n.toLowerCase().startsWith(word)));

  function clear() {
    run++;
    out.replaceChildren();
    out.remove();
    document.querySelector(".frame.shows")?.classList.remove("shows");
    suggest();
  }
  function show(line) {
    out.append(typeof line === "string" ? element("p", {}, line) : line);
  }

  async function enter(text) {
    const [first, ...rest] = text.trim().toLowerCase().split(/\s+/);
    input.value = "";
    if (!first) return document.querySelector("article.on h2 a").click();
    strings.send(current(), encode(text.trim()));
    let name = Object.hasOwn(commands, first) ? first : (other[first] ?? "");
    const target = [first, ...rest].map(find).find((i) => i >= 0) ?? -1;
    if (target >= 0) select(target);
    if (!name && target >= 0) return clear();

    const me = ++run;
    const project = projects[current()];
    const command = commands[name];
    const frame = document.querySelector("article.on .frame");
    if (command?.now) {
      const said = command.now();
      if (!said) return suggest();
      clear();
      run = me;
      attach(frame, text);
      show(said);
      return;
    }
    attach(frame, text);
    if (!command) {
      show(`${first}: there is no such command.`);
      name = "help";
    }
    try {
      for await (const line of commands[name].run(project)) {
        if (me !== run) return;
        show(line);
      }
    } catch (error) {
      if (me === run) show(error.message);
    }
  }
  function attach(frame, text) {
    document.querySelector(".frame.shows")?.classList.remove("shows");
    frame.classList.add("shows");
    frame.prepend(out);
    out.replaceChildren(element("p", { className: "said" }, `$ ${text}`));
    out.scrollTop = 0;
    suggest();
    const { top, bottom } = out.getBoundingClientRect();
    if (top < 0 || bottom > form.getBoundingClientRect().top) out.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  /** Buttons for what you can type next. */
  function suggest() {
    const word = input.value.trim().toLowerCase();
    const list = word
      ? [...names(), ...projects.map((p) => p.name)].filter((name) => name.toLowerCase().startsWith(word))
      : names().filter((name) => (name === "clear" ? out.isConnected : true));
    if (!word && out.isConnected) list.unshift(...list.splice(list.indexOf("clear"), 1));
    keys.replaceChildren(...list.map((name) => element("button", { type: "button", onclick: () => enter(name) }, name)));
    keys.scrollLeft = 0;
    return list;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    enter(input.value);
  });
  input.addEventListener("input", (e) => {
    if (e.data) strings.send(current(), encode(e.data));
    suggest();
    const word = input.value.trim().toLowerCase();
    if (word.length > 1 && !Object.keys(commands).some((name) => name.startsWith(word)) && find(word) >= 0) select(find(word));
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !e.shiftKey && input.value) {
      const [best] = suggest();
      if (!best) return;
      e.preventDefault();
      input.value = best;
      suggest();
    }
  });
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const free = document.activeElement === document.body || document.activeElement === input;
    if (e.key === "Escape") {
      input.value = "";
      clear();
    } else if (free && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      select((current() + (e.key === "ArrowDown" ? 1 : projects.length - 1)) % projects.length);
    } else if (e.key.length === 1 && e.key !== " " && document.activeElement !== input) input.focus();
  });

  form.hidden = false;
  suggest();
  return {
    /** The project that is on has changed. */
    changed() {
      where.textContent = projects[current()].name;
      if (out.isConnected) clear();
      else suggest();
    },
  };
}
