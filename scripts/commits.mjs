// Gets the commits that nateships made in the projects on the page, without merges.
// Run `node scripts/commits.mjs` to refresh public/commits.json. It needs the gh CLI.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const repos = ["hemodiff", "rolle", "sleepbar", "homelab", "nateos", "abm-jamf-sync", "dotfiles"];

// Commits that do not go on the page, by the start of the hash.
const skip = ["c34020127c", "fbbf181973"];

const query = `query($name: String!, $author: ID!, $endCursor: String) {
  repository(owner: "nateships", name: $name) {
    isPrivate isFork
    defaultBranchRef { target { ... on Commit {
      history(first: 100, after: $endCursor, author: { id: $author }) {
        pageInfo { hasNextPage endCursor }
        nodes { oid authoredDate messageHeadline additions deletions parents { totalCount } }
      }
    } } }
  }
}`;

const gh = (...args) => execFileSync("gh", ["api", ...args], { encoding: "utf8", maxBuffer: 1e8 });
const author = gh("users/nateships", "--jq", ".node_id").trim();

const commits = repos.flatMap((name, index) => {
  const pages = JSON.parse(gh("graphql", "--paginate", "--slurp", "-f", `query=${query}`, "-f", `name=${name}`, "-f", `author=${author}`));
  // Only public work goes on the page.
  const { isPrivate, isFork } = pages[0].data.repository;
  if (isPrivate || isFork) throw new Error(`${name} is private or a fork`);
  return pages
    .flatMap((page) => page.data.repository.defaultBranchRef.target.history.nodes)
    .filter((c) => c.parents.totalCount < 2 && !skip.some((s) => c.oid.startsWith(s)))
    .map((c) => [index, c.oid.slice(0, 10), Date.parse(c.authoredDate) / 1000, c.messageHeadline, c.additions, c.deletions]);
});

commits.sort((a, b) => a[2] - b[2]);
writeFileSync(new URL("../public/commits.json", import.meta.url), JSON.stringify({ repos, commits }));
for (const [i, repo] of repos.entries()) console.log(repo, commits.filter((c) => c[0] === i).length);
console.log("total", commits.length);
