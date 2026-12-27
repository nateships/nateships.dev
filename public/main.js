const status = document.querySelector("[role=status]");

for (const button of document.querySelectorAll(".install button")) {
  const code = button.previousElementSibling;
  button.setAttribute("aria-label", `Copy the command: ${code.textContent}`);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
      status.textContent = "Copied to the clipboard";
    } catch {
      // The browser refused, so select the text for a manual copy.
      getSelection().selectAllChildren(code);
    }
    setTimeout(() => {
      button.textContent = "Copy";
      status.textContent = "";
    }, 2000);
  });
}

// The version comes from GitHub, so a release needs no change here. If the
// request fails, the link still says "Latest release".
for (const link of document.querySelectorAll("[data-release]")) {
  fetch(`https://api.github.com/repos/nateships/${link.dataset.release}/releases/latest`)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then(({ tag_name }) => {
      if (tag_name) link.textContent = tag_name.replace(/^v?/, "v");
    })
    .catch(() => {});
}
