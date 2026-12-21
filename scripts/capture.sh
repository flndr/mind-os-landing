#!/bin/sh
# Takes every screenshot of the landing page again from the real app, in all
# five colour schemes, and writes them as WebP into assets/shots/<scheme>/.
# Also copies the app's landscape pictures into assets/land/.
#
#   sh scripts/capture.sh                 # everything (about 12 minutes)
#   KEEP=1 sh scripts/capture.sh          # keep the work folder (the PNGs) afterwards
#   sh scripts/capture.sh --convert <work folder>   # only the WebP step, from kept PNGs
#
# It needs the app's own repository, which is private: its folder in MINDOS,
# or ../mind-os next to this repository. It uses that repository's tools, by
# path: a development set with the sample
# data (app/dev/dev-set.sh, --seed), a throwaway local gateway so the
# sidebar can say "synced just now" (server/tests/serve-local.sh, podman),
# and headless Chromium (app/dev/browse.mjs, with --dpr 2). Everything runs
# on 127.0.0.1 and is stopped at the end; nothing is fetched from the
# network. Ports: ENGINE_PORT (7491), UI_PORT (5691), GATEWAY_PORT (7498).
#
# The pictures (scripts/shots.mjs says how each is taken), in assets/shots/<scheme>/:
#   <view>-2x.webp     desktop, device pixel ratio 2, twice the size the page shows it at
#                      (today-1x.webp too, for screens of ratio 1)
#   <view>-phone.webp  the phone (390 wide, touch, ratio 2): 780 pixels wide
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
site="$(cd "$here/.." && pwd)"
MINDOS="${MINDOS:-$site/../mind-os}"
if [ ! -x "$MINDOS/app/dev/dev-set.sh" ]; then
  echo "The app's repository was not found at $MINDOS." >&2
  echo "It is private: the screenshots can only be taken where it is checked out (set MINDOS to its folder)." >&2
  exit 2
fi
MINDOS="$(cd "$MINDOS" && pwd)"
ENGINE_PORT="${ENGINE_PORT:-7491}"
UI_PORT="${UI_PORT:-5691}"
GATEWAY_PORT="${GATEWAY_PORT:-7498}"
SCHEMES="${SCHEMES:-lake fjord dusk dune night}"
QUALITY="${QUALITY:-82}"

# Each picture's files: "<name>:<width in pixels>", the width twice its width
# on the page at 1440 wide ("-": as taken, for a detail the page shows at the
# size it has in the app).
files() {
  case "$1" in
    today) echo "today-2x:2400 today-1x:1200" ;;
    tasks|matrix) echo "$1-2x:2400" ;;
    working|review|notnow) echo "$1-2x:1568" ;;
    plan|projects|search) echo "$1-2x:1360" ;;
    capture|notebook|unlock|context) echo "$1-2x:-" ;;
    p-*) echo "${1#p-}-phone:-" ;;
    *) echo "no files for $1" >&2; exit 1 ;;
  esac
}

convert_all() { # convert_all <work folder>
  for scheme in $SCHEMES; do
    mkdir -p "$site/assets/shots/$scheme"
    for png in "$1/png/$scheme"/*.png; do
      for f in $(files "$(basename "$png" .png)"); do
        name="${f%%:*}"; w="${f#*:}"
        resize=""; [ "$w" = "-" ] || resize="-resize ${w}x"
        # shellcheck disable=SC2086
        magick "$png" -strip -filter Lanczos $resize -quality "$QUALITY" -define webp:method=6 \
          "$site/assets/shots/$scheme/$name.webp"
      done
    done
  done
  # The landscapes (the app's own pictures; blurred, so 2400 and 860 pixels wide are
  # plenty for a page at most 1440 wide) and a corner of the grain tile laid over them.
  mkdir -p "$site/assets/land"
  for scheme in $SCHEMES; do
    src="$MINDOS/ui/src/assets/landscapes/$scheme"
    magick "$src.webp" -resize 2400x -quality 80 "$site/assets/land/$scheme.webp"
    magick "$src-tall.webp" -resize 860x -quality 80 "$site/assets/land/$scheme-tall.webp"
    cp "$src-thumb.webp" "$site/assets/land/"
  done
  magick "$MINDOS/ui/src/assets/grain.png" -crop 128x128+0+0 +repage -define webp:lossless=true "$site/assets/land/grain.webp"
  echo "pictures: $(find "$site/assets/shots" -name '*.webp' | wc -l) files, $(du -sh "$site/assets/shots" | cut -f1)"
  node "$here/sizes.mjs"
}

if [ "${1:-}" = "--convert" ]; then
  convert_all "$(cd "${2:?the work folder}" && pwd)"
  exit 0
fi

work="${WORK:-$(mktemp -d "${TMPDIR:-/tmp}/mindos-landing-XXXXXX")}"
mkdir -p "$work"
work="$(cd "$work" && pwd)"
echo "work folder: $work"

cleanup() {
  "$MINDOS/app/dev/dev-set.sh" stop "$work/set" > /dev/null 2>&1 || true
  sh "$MINDOS/server/tests/serve-local.sh" stop "$GATEWAY_PORT" > /dev/null 2>&1 || true
  [ "${KEEP:-}" = 1 ] || rm -rf "$work"
}
trap cleanup EXIT INT TERM

# A throwaway gateway, then a fresh set with the sample data (the clock fixed at a Tuesday morning).
sh "$MINDOS/server/bin/build-deploy.sh" --out "$work/upload" --no-config > /dev/null
sh "$MINDOS/server/tests/serve-local.sh" start "$work/upload" "$GATEWAY_PORT"
"$MINDOS/app/dev/dev-set.sh" start "$work/set" "$ENGINE_PORT" "$UI_PORT" --seed \
  --clock 2026-12-15T09:40:00Z --utc-offset 60 --passphrase "sample vault passphrase" > /dev/null
url="$("$MINDOS/app/dev/dev-set.sh" url "$work/set")"

# The browser's clock in the set's offset (UTC+1; "Etc/GMT-1" is that fixed offset), so the
# pictures show the same times as the app's own sample day.
browse() { # browse <run> <scheme> <width> <height> [browse.mjs options…]
  run="$1"; scheme="$2"; w="$3"; h="$4"; shift 4
  mkdir -p "$work/png/$scheme"
  echo "  $run ($scheme, ${w}x$h)"
  if ! timeout 300 node "$MINDOS/app/dev/browse.mjs" --url "$url" --script "$here/shots.mjs" \
      --run "$run" --scheme "$scheme" --out "$work/png/$scheme" --work "$work" \
      --gateway "http://127.0.0.1:$GATEWAY_PORT" --width "$w" --height "$h" --tz Etc/GMT-1 "$@" > "$work/browse.log" 2>&1; then
    grep -v '^screenshot\|^\[console\.\(debug\|info\)\]' "$work/browse.log" | tail -20
    echo "the run $run ($scheme) failed"; exit 1
  fi
  grep '^FAILED\|^tasks window\|^projects window' "$work/browse.log" || true
}

start=$(date +%s)
echo "sample data and sync"
browse seed lake 1440 900
browse measure lake 1440 900
browse measure lake 1024 680
tasks_h=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$work/measure.json')).tasksHeight)")
projects_h=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$work/measure.json')).projectsHeight)")

# First every picture that changes nothing, in every scheme; then the two that
# change the vault (working on a task leaves it to resume; a review answer is undone).
for scheme in $SCHEMES; do
  echo "$scheme"
  browse hero "$scheme" 1440 900 --dpr 2
  browse details "$scheme" 1440 1400 --dpr 2
  browse tasks "$scheme" 1440 "$tasks_h" --dpr 2
  browse projects "$scheme" 1024 "$projects_h" --dpr 2
  browse phone "$scheme" 390 844 --dpr 2 --touch 1
  browse phonetall "$scheme" 390 1700 --dpr 2 --touch 1
done
for scheme in $SCHEMES; do
  echo "$scheme, working and review"
  browse work "$scheme" 1120 800 --dpr 2
  browse phonework "$scheme" 390 844 --dpr 2 --touch 1
done

echo "WebP"
convert_all "$work"
echo "done in $(( $(date +%s) - start )) s"
