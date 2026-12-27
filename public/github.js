// Public data from GitHub. It allows 60 requests an hour, so an answer stays in the browser for half an hour.

const FRESH = 30 * 60 * 1000;
const asked = new Map();

function saved(path) {
  try {
    return JSON.parse(localStorage.getItem(path)) ?? {};
  } catch {
    return {}; // The browser can refuse to store.
  }
}

function github(path, pick) {
  const { time, data } = saved(path);
  if (time > Date.now() - FRESH) return Promise.resolve(data);
  if (!asked.has(path)) asked.set(path, ask(path, pick).finally(() => asked.delete(path)));
  // An old answer is better than an error.
  return asked.get(path).catch((error) => data ?? Promise.reject(error));
}

async function ask(path, pick) {
  const response = await fetch(`https://api.github.com/${path}`).catch(() => {
    throw new Error("GitHub did not answer.");
  });
  if (!response.ok && response.headers.get("x-ratelimit-remaining") === "0") {
    const reset = new Date(response.headers.get("x-ratelimit-reset") * 1000);
    throw new Error(`GitHub allows 60 requests an hour. Try again at ${reset.toLocaleTimeString([], { timeStyle: "short" })}.`);
  }
  if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
  const data = pick(await response.json());
  try {
    localStorage.setItem(path, JSON.stringify({ time: Date.now(), data }));
  } catch {}
  return data;
}

export const repos = () => github("users/nateships/repos?per_page=100&sort=pushed", (all) => all.map(({ full_name, pushed_at }) => ({ full_name, pushed_at })));
export const release = (repo) => github(`repos/${repo}/releases/latest`, ({ tag_name }) => tag_name);
// Only the hash and the date. The page does not show commit messages.
export const commits = (repo) => github(`repos/${repo}/commits?per_page=40`, (all) => all.map(({ sha, commit }) => ({ sha, date: commit.committer.date })));
export const files = (repo) => github(`repos/${repo}/contents`, (all) => all.map(({ name, type, size }) => ({ name, type, size })));

const words = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
export function ago(date) {
  const days = Math.max(0, (Date.now() - new Date(date)) / 864e5);
  if (days < 1 / 24) return "just now";
  if (days < 1) return words.format(-Math.floor(days * 24), "hour");
  if (days < 14) return words.format(-Math.floor(days), "day");
  if (days < 60) return words.format(-Math.floor(days / 7), "week");
  if (days < 365) return words.format(-Math.floor(days / 30), "month");
  return words.format(-Math.floor(days / 365), "year");
}
