// node scripts/languages.mjs: checks that index.html (English) and de.html
// (German) are the same page in two languages. Their bodies must have the
// same elements in the same order, with the same classes, ids, links and
// pictures; only the words may differ (text, alt, aria-label, title, and
// which language link is aria-current). The screenshots are the app in each
// page's language: index.html shows assets/shots/<scheme>/<name>, de.html
// assets/shots/<scheme>/de/<name>, so a screenshot's path is compared without
// its language folder, and its width and height are left out (sizes.mjs writes
// each page's from its own files). Each head must name its own language and
// address. The deployment runs this first, so the two pages cannot drift
// apart unnoticed. Exits 1 and names the first difference.
import { readFileSync } from "node:fs"
import path from "node:path"

const site = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..")
const BASE = "https://flndr.github.io/mind-os-landing/"
const pages = { en: { file: "index.html", url: BASE }, de: { file: "de.html", url: `${BASE}de.html` } }
const WORDS = new Set(["alt", "aria-label", "title", "aria-current"])
const SHOT = /assets\/shots\/(?:lake|fjord|dusk|dune|night|basalt)\/(?:de\/)?/g
const SIZE = new Set(["width", "height"])

/** The body's tags, one line each, with every attribute but the words; line numbers for the message. */
function skeleton(file) {
  const html = readFileSync(path.join(site, file), "utf8")
  const start = html.indexOf("<body>")
  const body = html.slice(start).replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ""))
  const offset = html.slice(0, start).split("\n").length - 1
  const tags = []
  for (const m of body.matchAll(/<\/?[a-zA-Z][^>]*>/g)) {
    const line = offset + body.slice(0, m.index).split("\n").length
    const shot = /\s(?:src|srcset)="[^"]*assets\/shots\//.test(m[0])
    const kept = m[0]
      .replace(/\s([a-zA-Z:-]+)="[^"]*"/g, (a, name) => (WORDS.has(name) || (shot && SIZE.has(name)) ? "" : a))
      .replace(SHOT, (path) => path.replace(/de\/$/, ""))
    tags.push({ line, tag: kept })
  }
  return { html, tags }
}

let failed = false
const fail = (message) => {
  console.error(message)
  failed = true
}
const en = skeleton(pages.en.file)
const de = skeleton(pages.de.file)
const n = Math.max(en.tags.length, de.tags.length)
for (let i = 0; i < n; i++) {
  const a = en.tags[i]
  const b = de.tags[i]
  if (!a || !b || a.tag !== b.tag) {
    fail(`The pages differ: index.html line ${a?.line ?? "end"}: ${a?.tag ?? "(nothing)"}\n                  de.html line ${b?.line ?? "end"}: ${b?.tag ?? "(nothing)"}`)
    break
  }
}
for (const [lang, page] of Object.entries(pages)) {
  const html = lang === "en" ? en.html : de.html
  if (!html.includes(`<html lang="${lang}">`)) fail(`${page.file}: <html lang="${lang}"> is missing`)
  if (!html.includes(`<link rel="canonical" href="${page.url}">`)) fail(`${page.file}: its canonical address is not ${page.url}`)
  for (const other of Object.keys(pages)) {
    if (!html.includes(`<link rel="alternate" hreflang="${other}" href="${pages[other].url}">`)) fail(`${page.file}: the alternate link for ${other} is missing`)
  }
  if (!new RegExp(`<a href="${page.file}" hreflang="${lang}" lang="${lang}" aria-current="page">`).test(html)) fail(`${page.file}: its own language link is not marked current`)
  // Each page shows the screenshots of its own language.
  const body = html.slice(html.indexOf("<body>"))
  const shots = [...body.matchAll(/assets\/shots\/(?:lake|fjord|dusk|dune|night|basalt)\/(de\/)?[^"\s,]+/g)]
  const other = shots.filter((m) => (lang === "de") !== !!m[1]).map((m) => m[0])
  if (other.length) fail(`${page.file}: screenshots of the other language: ${[...new Set(other)].slice(0, 3).join(", ")}`)
}
if (failed) process.exit(1)
console.log(`languages: index.html and de.html match (${en.tags.length} elements)`)
