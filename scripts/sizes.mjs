// node scripts/sizes.mjs: writes each picture's real width and height into
// index.html and de.html (the width and height attributes of every <img> and <source>
// whose file is in assets/), so the page keeps its layout while pictures
// load. capture.sh runs it after new screenshots; run it by hand after
// replacing a picture. Reads WebP headers only (VP8, VP8L, VP8X).
import { readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

const site = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..")

function webpSize(p) {
  const b = readFileSync(p)
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") throw new Error(`${p} is not WebP`)
  const kind = b.toString("ascii", 12, 16)
  if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  if (kind === "VP8L") {
    const bits = b.readUInt32LE(21)
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)]
  }
  throw new Error(`${p}: unknown WebP kind ${kind}`)
}

for (const name of ["index.html", "de.html"]) {
  const file = path.join(site, name)
  let html = readFileSync(file, "utf8")
  let count = 0
  html = html.replace(/<(img|source)\b[^>]*>/g, (tag) => {
    // The file whose size counts: src for an <img>, else the first file of srcset.
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1] ?? tag.match(/\ssrcset="([^"\s,]+)/)?.[1]
    if (!src || !src.startsWith("assets/")) return tag
    const [w, h] = webpSize(path.join(site, src))
    count++
    return tag.replace(/\swidth="\d*"/, ` width="${w}"`).replace(/\sheight="\d*"/, ` height="${h}"`)
  })
  writeFileSync(file, html)
  console.log(`sizes: ${name}, ${count} pictures`)
}
