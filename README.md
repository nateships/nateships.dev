# nateships.dev

The home page of [nateships.dev](https://nateships.dev): static files, with no build step and no libraries.

The name is a wall of 3D bricks, one for each of my public commits. When you select an app, its commits leave the name and build its screenshot.

- `public/index.html` has the projects. All the content works without JavaScript.
- `public/stage.js` moves the bricks, and `public/bricks.js` draws them with WebGL 2.
- `public/main.js` copies the install commands and gets the latest version of each app from GitHub.
- `scripts/commits.mjs` gets the commits. Run `node scripts/commits.mjs` to add the new ones. It stops if a repository is private or a fork.

To add a project, add it to `public/index.html`, give it a color in `public/style.css`, and add it to the list in `scripts/commits.mjs`.

To see the page: `npx serve public`

Vercel deploys `main`.
