# Mind OS

[![Deploy to GitHub Pages](https://github.com/flndr/mind-os-landing/actions/workflows/pages.yml/badge.svg)](https://github.com/flndr/mind-os-landing/actions/workflows/pages.yml)

![Mind OS: Begin one thing. The Today window of the app on a soft landscape of a lake at dusk.](assets/social.jpg)

Mind OS is a calm, private notebook and task list for one person. It shows you one task to start and keeps the rest out of sight. Everything you write is sealed on your own devices.

**The page: https://flndr.github.io/mind-os-landing/**

This repository is that landing page. It walks through the app section by section, using real screenshots. Each section stands in one of the app's five colour schemes, and a switcher near the end puts the whole page into one scheme.

## Status

Mind OS is a personal project and is not publicly released. There is no download.

## What is here

| Path | What it is |
|---|---|
| `index.html` | The page: its words, its sections and every picture with its size |
| `styles.css` | The look, with the five colour schemes as CSS variables |
| `site.js` | The scheme switcher and the List / Matrix switch; without it the page is complete, and the two controls stay hidden |
| `assets/shots/` | Screenshots of the app, per scheme: desktop at twice their size on the page, and phone screens for narrow windows |
| `assets/land/` | The app's landscape pictures and its grain tile |
| `assets/fonts/` | Inter and Playfair Display, self-hosted, with their licences |
| `assets/social.jpg` | The picture for links shared elsewhere |
| `scripts/` | How the screenshots are taken (below) |
| `.github/workflows/pages.yml` | The deployment |
| `LICENSE`, `LICENSE-CONTENT.md` | The licences (below) |

It is plain HTML, one stylesheet and one small script. There is no framework and no build step, no trackers and no requests to other hosts. Every link is relative, so the page works at any path.

## Look at it locally

    python3 -m http.server 8000
    # then open http://127.0.0.1:8000/

Any static web server will do.

## How the screenshots are made

`scripts/capture.sh` takes every picture again from the running app: a fresh development copy filled with the app's invented sample data, on a fixed Tuesday in December, in each of the five schemes. It needs the app's own repository, which is private, along with its development tools, so others cannot run it. The people and tasks in the pictures are sample content.

`scripts/sizes.mjs` writes each picture's width and height into `index.html`. Run it after replacing a picture.

## Deployment

Every push to `main` runs `.github/workflows/pages.yml`, which can also be started by hand. The workflow copies only the site (`index.html`, `styles.css`, `site.js`, `assets/`) into a folder and deploys it to GitHub Pages with GitHub's own Pages actions.

## Licence

- **Text and pictures** (the page's words, the screenshots, the landscape pictures and the social image): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit "Mind OS landing page by Tom Flander". See [LICENSE-CONTENT.md](LICENSE-CONTENT.md).
- **Code** (the markup, `styles.css`, `site.js`, `scripts/`, the workflow): [MIT](LICENSE).
- **Not covered**: the name "Mind OS" and its logo, which may be shown when referring to the project but not used as one's own; and the fonts, which keep the SIL Open Font License (files in `assets/fonts/`). See [LICENSE-CONTENT.md](LICENSE-CONTENT.md).
