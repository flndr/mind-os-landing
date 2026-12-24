# Mind OS

[![Deploy to GitHub Pages](https://github.com/flndr/mind-os-landing/actions/workflows/pages.yml/badge.svg)](https://github.com/flndr/mind-os-landing/actions/workflows/pages.yml)

![Mind OS: The planner I wanted. A personal, AI-assisted notebook and to-do app. Two windows of the app on a pale green ground: Today, with one task to start on a soft landscape of a lake at dusk, and the task list grouped by priority.](assets/social.jpg)

Mind OS is a personal, AI-assisted notebook and to-do app. It shows you one task to start and keeps the rest out of sight. Everything you write is sealed on your own devices.

**The page: https://flndr.github.io/mind-os-landing/** (in German: https://flndr.github.io/mind-os-landing/de.html)

This repository is that landing page, in English and German. It walks through the app section by section, using real screenshots: the English page shows the app in English, the German page the app in German. Each section stands in one of the app's five colour schemes, and a switcher near the end puts the whole page into one scheme.

## Status

Mind OS is a personal, self-hosted project and is not publicly released. There is no download.

## What is here

| Path | What it is |
|---|---|
| `index.html` | The page in English: its words, its sections and every picture with its size |
| `de.html` | The same page in German; the same elements in the same order, only the words differ |
| `styles.css` | The look, with the five colour schemes as CSS variables; the first screen's two windows are laid over each other here |
| `site.js` | The scheme switcher, the List / Matrix switch, the bar's ground as you scroll, the Contents menu of narrow windows, and the language switch opening the same section; without it the page is complete, and the two switches stay hidden |
| `assets/shots/` | Screenshots of the app, per scheme: desktop at twice their size on the page, and phone screens for narrow windows; the English ones in `assets/shots/<scheme>/`, the German ones in `assets/shots/<scheme>/de/` |
| `assets/land/` | The app's landscape pictures and its grain tile |
| `assets/fonts/` | Inter and Playfair Display, self-hosted, with their licences |
| `assets/social.jpg`, `social-de.jpg` | The pictures for links shared elsewhere, in English and German |
| `scripts/` | How the screenshots are taken (`capture.sh`, `shots.mjs`, `sizes.mjs`, below), and `languages.mjs`, which checks that both pages still match |
| `.github/workflows/pages.yml` | The deployment |
| `LICENSE`, `LICENSE-CONTENT.md` | The licences (below) |

It is plain HTML, one stylesheet and one small script. There is no framework and no build step, no trackers and no requests to other hosts. Every link is relative, so the page works at any path.

The two languages are two files, `index.html` at the page's address and `de.html` beside it, so each has its own address and `<html lang>` and works without the script. When you change one, change the other: `node scripts/languages.mjs` compares their structure and names the first difference, and the deployment runs it before it publishes anything.

## Look at it locally

    python3 -m http.server 8000
    # then open http://127.0.0.1:8000/

Any static web server will do.

## How the screenshots are made

`scripts/capture.sh` takes the pictures again from the running app, in English and in German: for each language a fresh development copy filled with the app's invented sample data, told in that language, on a fixed Tuesday in December, in each of the five schemes (`scripts/shots.mjs` says how each picture is taken). The English pictures go into `assets/shots/<scheme>/`, the German ones into `assets/shots/<scheme>/de/`. The page's first screen is not a picture of its own: it lays two of them over each other, Today and the task list. The script needs the app's own repository, which is private, along with its development tools, so others cannot run it. The people and tasks in the pictures are sample content.

The assistant's pictures (`assistant-*` and `assist-*`) are taken with a scripted stand-in for the AI provider, with no real requests; that tooling stays in the app's repository, so `capture.sh` leaves those pictures as they are.

`scripts/sizes.mjs` writes each picture's width and height into `index.html` and `de.html`. Run it after replacing a picture.

## Deployment

Every push to `main` runs `.github/workflows/pages.yml`, which can also be started by hand. The workflow first checks that both languages match (`scripts/languages.mjs`), then copies only the site (`index.html`, `de.html`, `styles.css`, `site.js`, `assets/`) into a folder and deploys it to GitHub Pages with GitHub's own Pages actions.

## Licence

- **Text and pictures** (the page's words, the screenshots, the landscape pictures and the social pictures): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit "Mind OS landing page by Tom Flander". See [LICENSE-CONTENT.md](LICENSE-CONTENT.md).
- **Code** (the markup, `styles.css`, `site.js`, `scripts/`, the workflow): [MIT](LICENSE).
- **Not covered**: the name "Mind OS" and its logo, which may be shown when referring to the project but not used as one's own; and the fonts, which keep the SIL Open Font License (files in `assets/fonts/`). See [LICENSE-CONTENT.md](LICENSE-CONTENT.md).
