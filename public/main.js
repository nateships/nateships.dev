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

// The version comes from GitHub, so a release needs no change here. It is kept
// for the visit, because GitHub allows 60 requests an hour. If a request fails,
// the link still says "Latest release".
async function version(repo) {
  const saved = sessionStorage.getItem(repo);
  if (saved) return saved;
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`);
  if (!response.ok) throw new Error(response.status);
  const tag = (await response.json()).tag_name.replace(/^v?/, "v");
  sessionStorage.setItem(repo, tag);
  return tag;
}

for (const link of document.querySelectorAll("[data-release]")) {
  version(link.dataset.release).then(
    (tag) => {
      link.textContent = tag;
    },
    () => {},
  );
}
