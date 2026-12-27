const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const scene = $(".scene");
const tabs = $$(".tabs a");
const panels = $$(".feature");
const menu = $(".menu");
const viewer = $(".viewer");
let desk;
let current = 0;
let noticeTimer;
let nightMode;

function notify(text) {
  const status = $(".notice");
  clearTimeout(noticeTimer);
  status.textContent = text;
  noticeTimer = setTimeout(() => (status.textContent = ""), 2300);
}

document.addEventListener("click", (event) => {
  if (!menu.contains(event.target) || event.target.closest("a")) menu.open = false;
});
document.addEventListener("focusin", (event) => {
  if (!menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});

function show(i) {
  if (current !== i) desk?.resetScreen();
  current = i;
  panels.forEach((panel, k) => {
    panel.hidden = i !== k;
    tabs[k].setAttribute("aria-selected", i === k);
    tabs[k].tabIndex = i === k ? 0 : -1;
  });
  const display = $(".display");
  display.querySelector("img")?.remove();
  const mark = tabs[i].querySelector("img");
  display.dataset.scene = panels[i].dataset.scene;
  if (i && mark && !display.dataset.scene) display.append(mark.cloneNode());
  setNight(nightMode ?? display.dataset.scene === "sleep");
  $(".computer").setAttribute("aria-label", tabs[i].textContent + " · Switch app");
}
function choose(i) {
  show(i);
  if (location.hash !== tabs[i].hash) history.replaceState(null, "", tabs[i].hash);
}
function revealHash() {
  const i = tabs.findIndex((a) => a.hash === location.hash);
  if (i < 0) return;
  show(i);
  $("#projects").scrollIntoView();
}
$(".tabs").setAttribute("role", "tablist");
tabs.forEach((tab, i) => {
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", panels[i].id);
  panels[i].setAttribute("role", "tabpanel");
  panels[i].setAttribute("aria-labelledby", tab.id);
  tab.onclick = (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    choose(i);
  };
  tab.onkeydown = (event) => {
    const n = tabs.length;
    const next = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1, " ": i }[
      event.key
    ];
    if (next == null) return;
    event.preventDefault();
    choose(next);
    tabs[next].focus({ preventScroll: true });
  };
});
window.addEventListener("hashchange", revealHash);
for (const link of $$(".menu a")) {
  link.onclick = (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const i = tabs.findIndex((tab) => tab.hash === link.hash);
    if (i < 0) return;
    event.preventDefault();
    choose(i);
    $("#projects").scrollIntoView();
    tabs[i].focus({ preventScroll: true });
  };
}

function setNight(dark) {
  scene.classList.toggle("night", dark);
  $(".sky").setAttribute("aria-pressed", dark);
  desk?.redraw();
}
$(".sky").onclick = () => {
  nightMode = !scene.classList.contains("night");
  setNight(nightMode);
};
$(".computer").onclick = () => choose((current + 1) % panels.length);
for (const button of $$(".copy-btn")) {
  let timer;
  const code = button.previousElementSibling;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.classList.add("copied");
      button.querySelector("span").textContent = "Copied";
      clearTimeout(timer);
      timer = setTimeout(() => {
        button.classList.remove("copied");
        button.querySelector("span").textContent = "Copy";
        $(".copy-status").textContent = "";
      }, 1700);
      $(".copy-status").textContent = "Copied to clipboard";
    } catch {
      window.getSelection().selectAllChildren(code);
      notify("Text selected. Use your device’s Copy command.");
    }
  };
}

for (const dialog of $$("dialog")) {
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    }
  };
}
const area = $(".image-area");
for (const shot of $$(".shot")) {
  shot.onclick = (event) => {
    if (event.metaKey || event.ctrlKey || !viewer.showModal) return;
    event.preventDefault();
    area.classList.remove("large");
    area.replaceChildren(shot.querySelector("img").cloneNode());
    viewer.showModal();
  };
}
area.onkeydown = (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    area.click();
  }
};
area.onclick = (event) => {
  const img = area.firstChild;
  const x = event.detail ? event.offsetX / img.width : 0.5;
  const y = event.detail ? event.offsetY / img.height : 0.5;
  if (area.classList.toggle("large"))
    area.scrollTo(x * img.width - area.clientWidth / 2, y * img.height - area.clientHeight / 2);
};
show(0);
document.body.classList.add("ready");
revealHash();

// Desk effects are optional. Navigation and app controls work independently.
import("./desk.js")
  .then(({ animateDesk }) => {
    desk = animateDesk(scene);
  })
  .catch(() => {});
