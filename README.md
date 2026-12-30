# Native Shell Cloud website

The home page, the feature pages (`deploy/`, `package/`, `farm/`, `watch/`), the ecosystem page (`ecosystem/`) and the docs (`docs/` and the pages under it), each in English (`/`) and Chinese (`/zh-CN/`). Static output, no dependencies.
It is served at <https://nativeshell.cloud>.

```sh
node build.mjs                                      # writes dist/
python3 -m http.server 4322 --directory dist        # serves http://localhost:4322
```

The site was the `website/` directory of [nshc](https://github.com/NativeShellCloud/nshc) until 2026-12-30, and its
history up to then came with it. What the pages say about nshc is checked against that repository, its code and its `docs/`.
The record of the measured runs is in its history: `git show ab11a73:docs/verification.md`.

| File | What |
|---|---|
| `build.mjs` | The page templates, the measured data and the code samples; writes `dist/` |
| `docs.mjs` | What the docs show that is not prose: commands, code, output as printed, and the code columns of tables |
| `copy/en.json`, `copy/zh-CN.json` | Every word on the page. Same keys in both, or the build fails. It also fails for words no page shows, so delete them with the part that used them |
| `ecosystem.mjs` | The organization's other projects: names, versions and links |
| `services.json` | What `cloud.ts` declares and the service behind it on each cloud. Written by `nshc services --json > services.json` from the lists `nshc deploy` decides by. Write it again when nshc learns a service or a cloud |
| `assets/site.css` | Tokens and styles |
| `assets/hero.js` | The home page's pictures as one material, in WebGL: the mark in the hero, a picture for each feature, the branches under the last words. Without it the page shows the flat mark, boxes and lines |
| `assets/site.js` | Theme switch, copy button, the timeline's readout, the narrow screen's menu, the docs sidebar's marker. The page reads without it |
| `cloud.ts`, `cloud.members.json` | The site as an nshc project; `cloud/history/` is the model history nshc writes |

`dist/` is plain files and is not committed.

## The docs

The sidebar lists every document on every page, in the order a backend goes through: start, build it, deploy and update
it, test and watch it, and the reference. The document being read shows its pages there, and the page its sections on the
right ("On this page"). `docs/` lists the same documents with a line on each. nsh.dev lists all pages of its docs in
one sidebar, by task; ours are grouped by document, because each service here comes with the same set of pages.

There is **one document for each service, and a service only in its own document**:

| Page | What it holds |
|---|---|
| `docs/<service>/` | "What is ...?": what it does, what it is on each cloud, related services |
| `start/` | Getting started |
| pages of its own | One task each: `auth/members/`, `data/databases/`, `deploy/aws/` |
| `reference/` | Everything of this service in one place: `cloud.ts`, client calls, HTTP routes, commands |
| `limits/` | Sizes, and what it does not do |

`CATEGORIES` and `GUIDES` in `docs.mjs` are the order of the sidebar, the index and the pager. Something new about a service goes in that
service's document, and other documents link to it. Only what several services share is in `protocol/` (error codes,
write states), `cloud-ts/` (the syntax), `client/` and `cli/` (the list of all commands). The table of every service on
every cloud is `start/services/`.

The words are under `docs` in the two copy files; a page is a list of sections, and a section a list of blocks
(`docBlock` in `build.mjs` names the kinds). A `code` or `ref` block points by key into `docs.mjs`, so a command, an
output or a flag is written once for both languages. The build fails when the two languages differ in section ids,
samples or tables, when a table's words and code rows differ in number, when a row and its headings do, or when a link
names a page or a section that does not exist. `guide/`, the deploy guide until 2026-12-25, leads to `docs/deploy/`.

- The features are called Auth, Data, Storage and Hosting. Do not borrow the words nsh.dev has for its UI parts
  (elements, primitives, base): these are not UI.
- The names of the features come from `services.json`, never from the copy; `docs.products` only translates them. When nshc
  learns a new service, the build fails until `FEATURES` in `docs.mjs` names a page about it.

- A command in `docs.mjs` was run on local stand-ins as written, and an output is as printed. When nshc changes,
  run it again and paste what comes back.
- A claim comes from the code or from `docs/` in the nshc repository. What was never verified is on the Limits page.
- On a phone a table becomes one block a row (`data-th` labels the cells), and the sidebar becomes a menu.

## Deploying

This directory is itself an nshc project (`cloud.ts`: a site and nothing else), deployed with nshc like any app:

```sh
node build.mjs
NSHC_CF_REMOTE=1 nshc gen --endpoint https://<hostname>     # once: the public address
NSHC_CF_REMOTE=1 nshc deploy --target cf                    # first time and every update
```

It needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The state of the deployment is in `.nshc/` (not
committed). `cloud.members.json` holds a placeholder owner: the site has no mail sender, so nobody signs in.

## Design

The site follows the Native Shell website's design language (`website/DESIGN.md` in the nsh repository), so the two
read as one family:

- One ink blue-black ground (`#0e1016`; white in light), one citrus accent (`#c8f26d`), tinted status colours.
  Hierarchy comes from type, hairlines and surface depth.
- Bands are full-bleed sections separated by a hairline. A heading stands alone: no small label above it, and one
  scale for every band.
- Every button is a flat glass pill: citrus for the main action, clear for the other one. Light sits on two corners of
  the edge, as on the cloud; no gloss on the face and no full ring (that is nsh.dev's button). It is plain CSS
  (end of `assets/site.css`), so it looks the same without WebGL.
- Beside a longer list, the code stays in view (sticky) on a wide, tall window.
- Small text uses `--faint`, which keeps 4.5:1 on every ground. Do not lighten it.
- In the words of the home page and the feature pages, a flag is set as code by `say()` in `build.mjs`.
- **Show the real thing.** The Deploy page has the record of a real migration: one cell for each write sent during the
  Cloudflare to AWS run of 2026-12-22, coloured by the answer it got. The data is `PROBE` in `build.mjs`, taken from
  that run's log. Replace it only with another measured run.
- **Specifics over adjectives.** A claim comes from the code or from what was run. The "Limits" list is part of the page;
  keep it honest.
- The mark is a cloud with a command prompt in it.

## The navigation

Two entries open a panel as wide as the page (`drop()` in `build.mjs`): Features and Resources. Ecosystem is a link to its page. Features uses
the categories of the docs (`MENU`), so the menu and the sidebar sort things the same way. A docs page has only "Docs"
beside the logo, as its sidebar is the navigation.

Deploy, Package, Farm and Watch are called features. They are commands of `nshc` that work in the visitor's own account, so do not
call them products, and do not call any of this a platform: that name is kept for a hosted service that does not exist yet.
The code still says `PRODUCTS` for the four that have a page. Such a page opens with a heading of a few words and one
line under it.

## Writing

- Say what a thing does, with its number, command or file. No slogans, no "easy", "simple" or "free", no "new" tags, and
  no "not X, but Y". A heading names what the section shows.
- Say once per page that something needs no cloud account.
- The site is no test diary: no dates of a run, no "on one machine", no link to the test record. Say what works. What is
  not verified or not built goes on the feature's Limits page and in the "Limits" list of its feature page (`open`).
- A service has its English name in Chinese too, without a translation behind it: "Migration", not "Migration 迁移".
- Chinese says what the reader sees or does, in words a Chinese developer would use. It is not a translation of the
  English or of a name in the code: "重启后生效", not "从下次启动起运行"; "Lambda", not "入口函数".
- English and Chinese are written together. Numbers, commands and code stay in `build.mjs`.
- "Native Shell Cloud" is the product; `nshc` is the command, in code only.
- Chinese headings do not end with "。". The two lines of the hero do, on purpose.
- The hosted service is described as a design until it exists.

## The site's own backend

The site is a Native Shell Cloud app (`cloud.ts`): its pages are the static site, and `notes` is its one collection.
The home page had a demo that wrote notes; it was taken out in December 2026 and is in the git history. The backend stays:
the path of a request asks it which cloud answers, and the security section sends it five requests.

- The committed `cloud.members.json` holds a placeholder; deploy with `--members-file <path outside the repository>` to
  keep real addresses out of version control.
- Codes are mailed only when the deployment has a sender (`NSHC_MAIL_FROM`, on a domain onboarded to Cloudflare
  Email Service).

## The hero

The hero is for the whole project, not for one feature. Its heading says that everything runs in the visitor's own account,
the line under it what nshc does, and its picture is the mark, which no new feature changes. A new feature goes into the sections under it.

`assets/hero.js` draws the mark as liquid glass: the same shape as `LOGO`, the dot field bent through it, a few drops that
leave it and come back, and a cursor that blinks. When `LOGO` changes, change `sdBody()` and `sdPrompt()` with it.

The other pictures use the same pieces (`KIT`): one for each feature, and the branches at the end of the page. Each
feature has a picture of its own kind, which says how it works:

- **Deploy**, `PATH`: from the app through the fixed entry to a cloud. A solid cloud is a target nshc deploys to today;
  Container is the `docker` target. The page asks its own `/api/health` which cloud answered and marks that one.
- **Package**, `FLOW`: a signed build leaves its box, waits in the cloud until the release, then runs into the app and
  fills it. The wait is the point: a pushed build reaches no app.
- **Farm**, `MATRIX`: every test on every device. The keys fill device by device, because nshc farm runs one device at a
  time; when it runs them at once, let them fill at once. Seven devices and three tests are what passed.
- **Watch**, `SCOPE`: checks along a line and three gauges. It is an illustration: the page has no live data of a
  Watch. The alarm after two failures in a row is the rule nshc watch follows.

All four take their places from the HTML, so words and columns are changed in `build.mjs`, `copy/` and `site.css`. The
plain version stays in the page for browsers without WebGL.

The mark is a cloud with a command prompt in it (`LOGO` in `build.mjs`, `assets/favicon.svg`).

## The home page and the feature pages

The home page belongs to no feature. Under the cards it has one section a feature (`homeProduct()` in `build.mjs`), named
after it: the thing itself, three numbers, and a link to its page. Detail goes on the feature's page: the commands, `cloud.ts`, the table of clouds, the migration and the security
checks are on Deploy (`deployBands()`). Every feature page ends with what was run for real and what was not (`done` and
`open` of the feature in `copy/`).

A new feature with a page is a key in `PRODUCTS`, its words in both languages, and one more `homeProduct()`.

A migration that fails before the switch is rolled back by nshc; after the new end has taken a write, nothing is. Say
"automatic rollback" only for the first.

## The ecosystem page

`ecosystem/` is a map of the NativeShellCloud organization, after the CNCF landscape, in three areas:

- **Cloud for NSH**: nshc, and its features that have a page: Deploy, Package, Farm and Watch.
- **NSH for Cloud**: what is built with NSH for cloud work. The apps Petal and GrepDash, the libraries nsh-graph and nsh-o11y.
- **Tools for NSH apps**: nsh-otel, nsh-chaos and nsh-platform-rokid, which help to develop any NSH app.

A tile has the project's own icon, or two letters when it has none: do not draw a logo for a project. It opens a card (an
HTML popover, no script) with two or three sentences, the project's own page and its repository. The home page has a card
for each area but nshc's. A project's id on the page is its key, so `ecosystem/#petal` leads to it.

- A new project is an entry in `AREAS` in `ecosystem.mjs` and its words under `ecosystem.projects` in both languages;
  the build fails when the two differ.
- The version is the project's latest release. Change it when the project releases; a project without a release has
  no version, or `early` / `community`.
- A description comes from the project's own README or release. Features, install commands and docs stay on the project's
  own site. A project without one has only the link to its repository.
- Do not call a project open source here unless its repository has a licence that is. Petal and GrepDash have no
  licence file as of 2026-12-30, so their cards name none.

## What each section has to show

The site borrows one rule from nsh.dev and none of its pictures: a section's heading is a claim, and the section
shows the thing itself, not a description of it.

| Claim | What the visitor can check |
|---|---|
| The same backend runs on either cloud | The path of a request marks the cloud answering this page; the migration section shows the measured log of a move |
| One protocol on both clouds | `nshc conformance` output against this site, as printed |
| Rules you can test from outside | Five requests sent from the visitor's browser, each next to what must come back |

A number or an output on the page is copied from a run, with its date. When it goes stale, run it again and
replace it; do not round it or reword it.
