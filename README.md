# nateships.dev

Nate’s open source apps and projects, built as a static site. The CRT cycles through the featured apps. Tap the sun or moon to change the time of day, or the window to toggle rain. The site is silent. The desk uses a small 2D canvas over the two static illustrations and needs no WebGL.

Use the orange cursor at the end of the wordmark to pause or resume animations. The scene also stops when out of view and respects the system’s reduced-motion preference. Every desk control works by click, tap, or keyboard.

Move across the background to light up the grid. Tap, click, or tab through links to send a ripple across it. The lights follow the desk’s time of day. The grid stays still when animations are paused, reduced motion is on, or JavaScript is off.

<details>
<summary>Desk secrets</summary>

- Tap the keyboard to ship a release and light up the skyline.
- The floppy disks load Emma’s screensaver. Tap again to eject it.
- Pet Emma three times in quick succession for extra hearts.
- The coffee speeds up the typing in the hemodiff scene.

</details>

## Run locally

[mise](https://mise.jdx.dev) installs the tools and runs the tasks. No packages or credentials are needed.

```sh
mise install
mise run setup   # git hooks, once per clone
mise run dev     # build, then serve dist/
mise run check   # lint and build, the same as CI
```

Open [the local page](http://127.0.0.1:4327). Run `mise run build` again after editing. The generated HTML includes every project, screenshot, link, and applicable install command. JavaScript adds tabs, copying, a zoom viewer, and the desk interactions.

## Add a project

Append one object to [projects.json](./projects.json). The only required fields for a list entry are a unique GitHub repository slug in `repo` and a `description`. The build creates the GitHub URL, project menu item, and anchor automatically. Use `name` for an alternate display name.

Optional fields include `website`, `guide`, `version` (release tag), `command`, and `icon`. For a featured app, set `featured` to true and include a `screenshot`, its `size` in pixels as [width, height], and `alt` text. Images are relative to [public](./public). The optional `logo` is a complete wordmark. The optional `scene` selects custom CRT artwork.

Renovate checks the projects with a `version` for stable GitHub releases and groups updates into a pull request. Once checks pass, Renovate merges it and Vercel rebuilds the site. Keep `repo` before `version` and use `{version}` in a command to insert the same tag as the release link.

Vercel builds and `mise run build --refresh` also check public GitHub releases at build time. A failed lookup falls back to the version in the file. Visitors’ browsers make no GitHub API requests.

## Deployment

[vercel.json](./vercel.json) builds `dist/` with Node and redirects any incoming www requests to the canonical root. Use only `nateships.dev` as the site's custom domain. The root domain loads [Vercel Web Analytics](https://vercel.com/docs/analytics/quickstart). Collection requires Web Analytics to be enabled in the Vercel project.

## Design notes

[Teenage Engineering](https://teenage.engineering/products/ep-133) gives physical controls clear identities, [Rauno](https://rauno.me/) builds a page around one memorable visual, and [Linear](https://linear.app/) puts the product in front of readers early. [jdx.dev](https://jdx.dev/) informed the short, practical project summaries.

Five directions were explored. A live diff centered hemodiff, a role console favored rolle, and a timer favored SleepBar. A package shelf put installation first but left little room to play. The after-hours desk brings all three together. Code changes appear on the CRT, a key unlocks the cloud, and SleepBar turns day to night. Emma connects the desk, screensaver, favicon, and social preview.

## Assets

- The app marks and screenshots come from [hemodiff](https://github.com/nateships/hemodiff), [rolle](https://github.com/nateships/rolle), [SleepBar](https://github.com/nateships/sleepbar), and [NateOS](https://github.com/nateships/nateos).
- The Go gopher in the rolle artwork is by [Renee French](https://go.dev/blog/gopher), adapted by rolle under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Mona Sans and Geist Mono are served locally with their licenses in [public/fonts](./public/fonts).
- The desk scenes are original pixel illustrations. The site includes no reference photos or commit feed.
