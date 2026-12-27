# nateships.dev

The home page of [nateships.dev](https://nateships.dev): one static page, with no build step.

- `public/index.html` has the projects. To add an app, copy an `<article>` and give it a color in `public/style.css`.
- `public/main.js` gets the latest version of each app from GitHub.
- `scripts/wordmark.mjs` draws the name and the favicon. Run `node scripts/wordmark.mjs` after a change.

To see the page: `npx serve public`

Vercel deploys `main`.
