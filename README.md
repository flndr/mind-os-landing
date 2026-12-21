# Mind OS: the landing page

A single static page that shows what Mind OS is: a calm, private notebook and task list for one person. It walks through the app section by section, using real screenshots of the app with its sample data. Each section stands in one of the app's five colour schemes (Lake, Fjord, Dusk, Dune, Night), on that scheme's landscape or on paper. A switcher near the end puts the whole page into one scheme.

No framework and no build step: `index.html`, `styles.css`, `site.js` and `assets/`. Every link is relative, and the page requests nothing from another host. The fonts are self-hosted, and there are no analytics and no service worker.

## Look at it

    python3 -m http.server 7495
    # then open http://127.0.0.1:7495/

Any static web server works, at any path. Without JavaScript the page is complete: every section in its own scheme, and the task list as a list. Only the scheme switcher and the List | Matrix switch need `site.js`, and they stay hidden without it.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page: the copy, the sections, and every picture with its width and height |
| `styles.css` | The look. The five schemes' colours as variables at the top, copied from the Mind OS repository's `design/tokens.json` |
| `site.js` | The scheme switcher (it changes each section's class and the scheme in every picture's path) and List \| Matrix |
| `assets/shots/<scheme>/<view>-2x.webp` | Desktop screenshots, twice the size the page shows them at (`today-1x.webp` for screens of ratio 1) |
| `assets/shots/<scheme>/<view>-phone.webp` | Phone screenshots or details at phone width (390 wide, 780 pixels). On a narrow page, every picture shows these |
| `assets/land/` | The app's own landscape pictures (wide and tall, reduced to 2400 and 860 pixels wide; the small ones for the switcher) and a corner of its grain tile |
| `assets/fonts/` | Inter and Playfair Display, Latin, variable weight, with their licences (SIL Open Font License 1.1) |
| `scripts/capture.sh`, `scripts/shots.mjs` | Take every screenshot again from the real app |
| `scripts/sizes.mjs` | Writes each picture's real size into `index.html` |

## Refresh the screenshots

When the app changes:

    sh scripts/capture.sh

This takes about 12 to 13 minutes (747 seconds on 2026-12-21) and needs a Mind OS checkout next to this folder (or `MINDOS=/path/to/mind-os`), with what its development tools need: Rust, Node, the interface's `node_modules`, podman with the gateway's images, Chromium and ImageMagick with WebP. The script:

1. starts a throwaway local gateway (`server/tests/serve-local.sh`) and a fresh development set with the sample data and a fixed clock (`app/dev/dev-set.sh --seed`, Tuesday 15 December);
2. sets the context to Work and enrols the set at the gateway, so the sidebar says "synced just now";
3. for each scheme, takes each picture in headless Chromium at device pixel ratio 2 (`app/dev/browse.mjs --dpr 2`), as a whole window or as a detail whose edges lie in empty space (`scripts/shots.mjs` says how, picture by picture). The two pictures that change the vault come last: working on a task, and a review answer that is then undone;
4. converts the pictures to WebP, copies the landscapes, writes the sizes into `index.html` (`scripts/sizes.mjs`), and stops everything it started.

To keep the PNGs, use `KEEP=1 WORK=/some/folder sh scripts/capture.sh`. To redo only the WebP step from kept PNGs, use `sh scripts/capture.sh --convert /some/folder`. Ports used: 7491, 5691 and 7498 (`ENGINE_PORT`, `UI_PORT`, `GATEWAY_PORT`).

The people and tasks in the pictures are the app's invented sample data.

## Deliberately absent

- **A download link or any call to get the app.** Mind OS is a personal project and is not publicly released; the page says so in one line at the end. Whether it ever is released is the owner's decision.
- **Claims beyond the app's documents.** The copy was checked against the Mind OS repository: `docs/STYLE-GUIDE.md`, `docs/RULES.md`, `docs/ARCHITECTURE.md`, `docs/ENCRYPTION.md` and the Help page's texts. Appointments and AI features are not mentioned, because they are not built.

## Where the design came from

The page is direction A, "On the landscape", of the two previews in the Mind OS repository (`docs/design/mockups/landing/`, `LANDING-A.md`). The owner chose it on 2026-12-21. It differs from the preview in four ways:

- the app's screens are real screenshots instead of live HTML (the HTML views did not scale on phones, and some were cut off);
- on a narrow page, every picture is a phone screen or a detail taken at phone width;
- there is no download placeholder;
- the privacy section adds what the app cannot protect against, from direction B.
