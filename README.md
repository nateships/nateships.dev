# nateships.dev

The home page of [nateships.dev](https://nateships.dev): liquid glass in front of a 3D scene that is drawn with characters. One static page, with no dependencies.

## Add a project

Add an entry to `projects.json`. The order in the file is the order on the page.

| Field | |
|---|---|
| `id`, `color`, `about`, `repo` | Necessary. `color` is `#rrggbb`, and `repo` is `owner/name`. |
| `name` | The name, if it is not the same as `id`. |
| `website` | Adds a link, and the title goes there. |
| `install` | A command with a Copy button. |
| `releases` | `true` adds a link with the latest version from GitHub. |
| `stack` | A list of tools, for the terminal. |

Pictures are optional. Put them in `public/projects/<id>/`:

| File | Without it |
|---|---|
| `mark.svg`: a shape that becomes glass. Only its outline counts. Set `width` and `height`. | The name becomes glass. |
| `screen.webp`: a screenshot, about 1600 px wide. | A terminal shows `about` and `stack`. |
| `logo.svg`: the name as a picture. | The name is text. |
| `icon.webp`: a square icon, before the name. | |

The page and its pictures are public, so use only demo data in a screenshot.

## Work on it

```sh
node build.mjs && npx serve public
```

- `build.mjs` writes `public/index.html` from `projects.json` and `page.html`. Vercel runs it when it deploys `main`.
- `public/stage.js` draws the glass and the characters. Without WebGL the page shows the name as text.
- `public/main.js` has the Copy buttons and the versions.
