# nateships.dev

The home page of [nateships.dev](https://nateships.dev). The name is drawn with one line for each project, and each line runs down the page to its project. One static page, with no dependencies.

## Add a project

Add an entry to `projects.json`. The name gets one more line. The order in the file is the order on the page, and the first project is open when the page loads.

| Field | |
|---|---|
| `id`, `color`, `title`, `about`, `repo` | Necessary. `color` is `#rrggbb`, `title` has at most about 30 characters, and `repo` is `owner/name`. |
| `name` | The name, if it is not the same as `id`. |
| `website` | Adds a link, and the name goes there. |
| `install` | A command with a Copy button. |
| `releases` | `true` adds a link with the latest version from GitHub. |

For a picture, add `public/pictures/<id>.webp`, about 1600 x 1000 pixels. The page can cut off the right side and the bottom, so put the important part at the top left. Without a picture, the page shows `title` in large text.

The page and its pictures are public, so use only demo data in a screenshot.

## Work on it

```sh
node build.mjs && npx serve public
```

- `build.mjs` writes `public/index.html` from `projects.json` and `page.html`. Vercel runs it when it deploys `main`.
- `public/lines.js` has the shapes of the letters.
- `public/page.js` moves the lines. It also gets the versions and the last update of each project from GitHub: the more recent the update, the thicker the line.
