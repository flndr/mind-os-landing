// The pictures of the landing page, taken from the real app: one run of
// mind-os's app/dev/browse.mjs per viewport (capture.sh calls it), each
// picture a PNG in --out. Options (browse.mjs passes them through):
//
//   --run       seed | measure | hero | details | tasks | projects | work | phone | phonetall | phonework
//   --scheme    lake | fjord | dusk | dune | night | basalt (the app's colour scheme, set as Settings does it)
//   --language  en | de (browse.mjs stores it for the page before the first load, so the app and,
//               on the seed run, its sample world are in that language)
//   --out       the folder for this scheme's PNGs
//   --work      capture.sh's work folder (measure.json is written there)
//
// The same runs in English and in German: only the words the steps look for and type differ
// (WORDS below); every step, size and crop is the same. The page's first screen lays two of these
// pictures over each other, Today (hero) and the Tasks list (tasks).
//
// Every picture is a whole window (the viewport) or a deliberate detail: one
// element's rectangle (a dialog, a menu) or a region whose edges lie in empty
// space, so nothing in it is cut by the picture's edge.
import { readFileSync, writeFileSync, existsSync } from "node:fs"

// A test value only: the default setup secret of the throwaway local test gateway the capture starts
// (it exists only for the length of a capture).
const GATEWAY_SECRET = "mindos-web-test-setup-secret"

// The words the steps look for and type, in each language.
const WORDS = {
  en: {
    start: "Start", startOrResume: "/^(Start|Resume)$/", moreToday: "/more today/", earlierPlans: "/Earlier plans/",
    notNow: "Not now", captured: "Ask Mara who owns the on-call budget next year", search: "staff",
    contextLabel: "Show Work, Private or Both", notebook: "Q1 staffing: planning notes", breadcrumb: "Breadcrumb",
    list: "List", matrix: "Matrix", leadership: "Leadership and management",
    no: "No", undo: "Undo", skip: "/^Skip$/", finish: "Finish review",
    captureThought: "Capture a thought", searchEverything: "Search everything", browse: "Browse",
  },
  de: {
    start: "Starten", startOrResume: "/^(Starten|Weitermachen)$/", moreToday: "/Noch \\d+ für heute/", earlierPlans: "/[Ff]rühere(r)? Pl/",
    notNow: "Nicht jetzt", captured: "Mara fragen, wer nächstes Jahr das Bereitschaftsbudget verantwortet", search: "q1",
    contextLabel: "Arbeit, Privat oder Beides zeigen", notebook: "Stellenplan Q1: Planungsnotizen", breadcrumb: "Navigationspfad",
    list: "Liste", matrix: "Matrix", leadership: "Teamleitung",
    no: "Nein", undo: "Rückgängig", skip: "/^Überspringen$/", finish: "Abschließen",
    captureThought: "Gedanken festhalten", searchEverything: "Alles durchsuchen", browse: "Menü",
  },
}

export default async function (page, opts) {
  const run = opts.run
  const out = opts.out
  const phone = opts.touch === "1"
  const sleep = page.sleep
  const W = WORDS[opts.language ?? "en"]
  // The opened plan's picture ends with "Earlier plans": the day's finished work below it was all seeded in the same minute.
  const LAST_OF_PLAN = `[...document.querySelectorAll('main button, main a')].filter((b) => b.getClientRects().length).find((b) => ${W.earlierPlans}.test(b.textContent)) || [...document.querySelectorAll('main button, main a')].filter((b) => b.getClientRects().length).pop()`
  // On a phone the web app shows no Assistant; the development server does, so its entry is hidden in the
  // phone's pictures, as the phone's browser has it.
  const asOnPhone = () =>
    phone
      ? page.eval("(() => { const s = document.createElement('style'); s.textContent = 'a[href=\"#/app/assistant\"], li:has(> a[href=\"#/app/assistant\"]) { display: none !important }'; document.head.append(s); return true })()")
      : null

  const call = (name, args = {}) => page.eval(`window.__mindos.client.call(${JSON.stringify(name)}, ${JSON.stringify(args)})`)
  const ready = async () => {
    await page.waitFor("!!document.querySelector('main') && document.fonts.status === 'loaded'", 40000)
    await sleep(1800)
  }
  const go = async (hash) => {
    await page.goto(hash)
    await page.waitFor("!!document.querySelector('main')", 20000)
    await asOnPhone()
    await sleep(1200)
  }
  const press = (sel, text) => (phone ? page.tapText(sel, text) : page.clickText(sel, text))
  const pressAt = (sel) => (phone ? page.tap(sel) : page.click(sel))
  /** The first visible button whose text matches. */
  const buttonText = (re) =>
    page.eval(`[...document.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => b.textContent.trim()).find((t) => ${re}.test(t)) || ''`)
  /** An element's rectangle in page coordinates (CSS pixels). */
  const rect = (expr) =>
    page.eval(`(() => { const e = ${expr}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height } })()`)
  const union = (...rs) => {
    const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y))
    const right = Math.max(...rs.map((r) => r.x + r.width)), bottom = Math.max(...rs.map((r) => r.y + r.height))
    return { x, y, width: right - x, height: bottom - y }
  }
  const pad = (r, p) => ({ x: r.x - p, y: r.y - p, width: r.width + 2 * p, height: r.height + 2 * p })
  const round = (r) => {
    const x = Math.floor(r.x), y = Math.floor(r.y)
    return { x, y, width: Math.ceil(r.x + r.width) - x, height: Math.ceil(r.y + r.height) - y }
  }
  const shot = async (name, clip) => {
    await sleep(700)
    await page.shot(`${out}/${name}.png`, clip ? { clip: round(clip) } : {})
  }
  /** The top of the first visible text below y (page coordinates): a region's lower edge stays above it. */
  const nextTop = (y) =>
    page.eval(`Math.min(1e6, ...[...document.querySelectorAll('main *')].filter((e) => !e.children.length && e.getClientRects().length && e.textContent.trim()).map((e) => e.getBoundingClientRect().top + scrollY).filter((t) => t > ${y} + 1))`)
  /** A region's lower edge: `want` below y, but never into the next text. */
  const lowerEdge = async (y, want) => Math.min(y + want, (await nextTop(y)) - 6)
  const writeMeasure = (values) => {
    const file = `${opts.work}/measure.json`
    const old = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}
    writeFileSync(file, JSON.stringify({ ...old, ...values }, null, 1))
  }

  /** A notebook document: the title, its line and the first blocks, cut between two blocks (never after a heading). */
  const notebookShot = async () => {
      // A notebook document: the title, its line and the first blocks, cut between two blocks.
      await go("#/app/notebook")
      const pos = await page.eval(`(() => { const e = [...document.querySelectorAll('a, button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(W.notebook)})); const r = e.getBoundingClientRect(); return [r.left + 24, r.top + 10] })()`)
      await page.clickAt(pos[0], pos[1])
      await sleep(1500)
      const title = await rect("document.querySelector('main h1')")
      const editor = await rect("document.querySelector('.bn-editor') || document.querySelector('[contenteditable=true]')")
      const crumbBottom = await page.eval(`Math.max(...[...document.querySelectorAll('[aria-label="${W.breadcrumb}"]')].map((e) => e.getBoundingClientRect().bottom + scrollY), 0)`)
      const blocks = await page.eval("[...document.querySelectorAll('.bn-block-outer')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.bottom + scrollY), !!e.querySelector(':scope > .bn-block > .bn-block-content[data-content-type=heading]')] })")
      const limit = title.y + 830
      const fitting = blocks.filter(([, b]) => b <= limit)
      while (fitting.length > 1 && fitting[fitting.length - 1][2]) fitting.pop()
      const end = fitting.length ? fitting[fitting.length - 1][1] : editor.y + editor.height
      const top = Math.max(crumbBottom + 10, title.y - 30)
      const nextBlock = blocks.map(([t]) => t).find((t) => t > end) ?? end + 60
      const bottom = Math.min(end + 30, nextBlock - 8)
      await shot("notebook", { x: editor.x - 30, y: top, width: editor.width + 60, height: bottom - top })
  }

  await ready()

  // ---------------------------------------------------------------- seed: sample data, the context, sync
  if (run === "seed") {
    // The page fills the vault on its first unlocked load (the set was started with --seed).
    await page.waitFor("window.__mindos.client.call('documents', {}).then((d) => d.length >= 6)", 120000)
    await page.waitFor("window.__mindos.client.call('inboxItems', {}).then((d) => d.length >= 4).catch(() => true)", 30000)
    await sleep(4000)
    // Work, as on a weekday morning; no inactivity lock during the capture.
    await call("setDeviceSettings", { context: "work", lockAfterMinutes: 0 })
    await call("configureSync", { serverUrl: opts.gateway })
    await call("enrollFirstDevice", { setupSecret: GATEWAY_SECRET })
    const report = await call("syncNow")
    page.assert(report.complete && report.refused === 0, `the first sync round: ${report.sent} sent`)
    // The sidebar counts workdays without hours: in this throwaway vault those days are marked off, so no
    // number that comes from the sample's hours shows in a picture.
    for (const date of (await call("workdaysWithoutHours")).dates) await call("setDayOff", { date, off: true })
    const areas = await call("areas")
    const lead = areas.find((a) => a.area.name === W.leadership)
    page.assert(!!lead, `the sample area ${W.leadership}`)
    writeMeasure({ leadership: lead.area.id })
    return
  }

  // Every other run: the scheme as Settings stores it, and a fresh sync round so the sidebar says "synced just now".
  await page.eval(`(localStorage.setItem('mindos.appearance', JSON.stringify({ scheme: ${JSON.stringify(opts.scheme ?? "lake")} })), true)`)
  await page.eval("(location.reload(), true)")
  await sleep(1500)
  await ready()
  await asOnPhone()
  const lang = await page.eval("document.documentElement.lang")
  page.assert(lang === (opts.language ?? "en"), `the page is in ${opts.language} (it says ${lang})`)
  await call("syncNow").catch(() => null)
  const measured = existsSync(`${opts.work}/measure.json`) ? JSON.parse(readFileSync(`${opts.work}/measure.json`, "utf8")) : {}

  // ---------------------------------------------------------------- measure: window heights that end at a row boundary
  if (run === "measure") {
    const width = Number(opts.width)
    if (width >= 1400) {
      await go("#/app/tasks")
      await press("button", W.matrix)
      await sleep(1000)
      // The matrix's grid: the lowest task in any quadrant.
      const matrixBottom = await page.eval("Math.max(...[...document.querySelectorAll('main section li, main section a')].map((e) => e.getBoundingClientRect().bottom + scrollY))")
      await press("button", W.list)
      await sleep(1000)
      const rows = await page.eval("[...document.querySelectorAll('main [role=row]')].map((e) => Math.round(e.getBoundingClientRect().bottom + scrollY)).sort((a, b) => a - b)")
      const goal = Math.max(matrixBottom + 30, 880)
      const boundary = rows.find((b) => b >= goal) ?? Math.ceil(goal)
      writeMeasure({ tasksHeight: boundary, matrixBottom: Math.round(matrixBottom) })
      console.log(`tasks window: ${boundary} high (matrix ends at ${Math.round(matrixBottom)})`)
    } else {
      await go("#/app/projects")
      const rows = await page.eval("[...document.querySelectorAll('main [role=row], main a[href*=project], main li')].map((e) => Math.round(e.getBoundingClientRect().bottom + scrollY)).sort((a, b) => a - b)")
      const boundary = rows.find((b) => b >= 720) ?? 760
      writeMeasure({ projectsHeight: boundary })
      console.log(`projects window: ${boundary} high`)
    }
    return
  }

  // ---------------------------------------------------------------- hero: Today, the whole window (1440 x 900)
  if (run === "hero") {
    await go("#/app/today")
    page.assert((await buttonText(`/^${W.start}$/`)) === W.start, "Today offers Start")
    await shot("today")
    return
  }

  // ---------------------------------------------------------------- details (1440 x 1400): parts of screens, each with clean edges
  if (run === "details") {
    // Today's plan, opened in place: from the fine rule to "Add something you did".
    await go("#/app/today")
    const more = await buttonText(W.moreToday)
    await press("button", more)
    await sleep(900)
    const toggle = await rect(`[...document.querySelectorAll('main button')].find((b) => ${W.moreToday}.test(b.textContent.trim()))`)
    const last = await rect(LAST_OF_PLAN)
    const column = await rect("document.querySelector('main')")
    const planEnd = await lowerEdge(last.y + last.height, 30)
    await shot("plan", { x: column.x - 56, y: toggle.y - 34, width: column.width + 80, height: planEnd - toggle.y + 34 })

    // Not now: Start, Not now and the chooser of days under them.
    await go("#/app/today")
    await page.eval("(location.reload(), true)")
    await ready()
    await press("button", W.notNow)
    await sleep(900)
    const start = await rect(`[...document.querySelectorAll('main button, main a')].find((b) => ${W.startOrResume}.test(b.textContent.trim()))`)
    const chooser = await rect("document.querySelector('.glass-menu')")
    page.assert(!!chooser, "the chooser of days is open")
    await shot("notnow", pad(union(start, chooser), 28))
    await page.press("Escape")

    // Capture over Today: the dialog itself.
    await go("#/app/today")
    await page.press("Control+t")
    await sleep(500)
    await page.type(W.captured)
    await sleep(500)
    const capture = await rect("document.querySelector('[role=dialog]')")
    await shot("capture", capture)
    await page.press("Escape")
    await sleep(500)

    // Search everything, over Tasks: the dialog itself.
    await go("#/app/tasks")
    await page.press("Control+f")
    await sleep(500)
    await page.type(W.search)
    await sleep(900)
    await shot("search", await rect("document.querySelector('[role=dialog]')"))
    await page.press("Escape")
    await sleep(400)

    // The context: its menu, opened from "Work" in the top row.
    await pressAt(`button[aria-label^="${W.contextLabel}"]`)
    await sleep(700)
    await shot("context", await rect("document.querySelector('[role=menu]')"))
    await page.press("Escape")

    await notebookShot()
    return
  }

  // ---------------------------------------------------------------- tasks: the list and the matrix, the window ending at a row boundary
  if (run === "tasks") {
    await go("#/app/tasks")
    if ((await buttonText(`/^${W.list}$/`)) === W.list) await press("button", W.list)
    await sleep(800)
    await shot("tasks")
    await press("button", W.matrix)
    await sleep(1200)
    await shot("matrix")
    await press("button", W.list)
    return
  }

  // ---------------------------------------------------------------- projects (1024 wide)
  if (run === "projects") {
    await go("#/app/projects")
    await shot("projects")
    return
  }

  // ---------------------------------------------------------------- work: working on a task, and a Focus Review card after No (undone)
  if (run === "work" || run === "phonework") {
    const p = run === "phonework" ? "p-" : ""
    await go("#/app/today")
    await press("button", await buttonText(W.startOrResume))
    await sleep(1500)
    await shot(`${p}working`)
    await page.press("Escape")
    await sleep(800)
    await go(`#/app/focus-review?area=${measured.leadership}`)
    await sleep(800)
    await press("button", W.no)
    await sleep(1000)
    await shot(`${p}review`)
    await press("button", W.undo)
    await sleep(800)
    page.assert((await buttonText(W.skip)) === "", "the answer was undone")
    await press("button", W.finish)
    await sleep(800)
    return
  }

  // ---------------------------------------------------------------- phone (390 x 844, touch): whole screens
  if (run === "phone") {
    await go("#/app/today")
    await shot("p-today")
    await page.tap(`[aria-label="${W.captureThought}"]`)
    await sleep(600)
    await page.type(W.captured)
    await shot("p-capture")
    await page.press("Escape")
    await sleep(600)
    await page.tap(`[aria-label="${W.searchEverything}"]`)
    await sleep(600)
    await page.type(W.search)
    await sleep(900)
    await shot("p-search")
    await page.press("Escape")
    await sleep(600)
    await page.tapText("button, a", W.browse)
    await sleep(900)
    await shot("p-menu")
    await page.press("Escape")
    await go("#/app/tasks")
    if ((await buttonText(`/^${W.list}$/`)) === W.list) await page.tapText("button", W.list)
    await sleep(600)
    await shot("p-tasks")
    await page.tapText("button", W.matrix)
    await sleep(1000)
    await shot("p-matrix")
    await page.tapText("button", W.list)
    await go("#/app/projects")
    await shot("p-projects")
    await go("#/app/notebook")
    await page.tapText("a, button", (await page.eval(`[...document.querySelectorAll('a, button')].map((x) => x.textContent.trim()).find((t) => t.startsWith(${JSON.stringify(W.notebook)}))`)))
    await sleep(1500)
    await shot("p-notebook")
    return
  }

  // ---------------------------------------------------------------- phonetall (390 wide, tall): details at phone width
  if (run === "phonetall") {
    await go("#/app/today")
    const more = await buttonText(W.moreToday)
    await page.tapText("button", more)
    await sleep(900)
    const toggle = await rect(`[...document.querySelectorAll('main button')].find((b) => ${W.moreToday}.test(b.textContent.trim()))`)
    const last = await rect(LAST_OF_PLAN)
    const planEnd = await lowerEdge(last.y + last.height, 28)
    await shot("p-plan", { x: 0, y: toggle.y - 30, width: Number(opts.width), height: planEnd - toggle.y + 30 })

    await page.eval("(location.reload(), true)")
    await ready()
    await page.tapText("button", W.notNow)
    await sleep(900)
    const start = await rect(`[...document.querySelectorAll('main button, main a')].find((b) => ${W.startOrResume}.test(b.textContent.trim()))`)
    const chooser = await rect("document.querySelector('.glass-menu')")
    page.assert(!!chooser && chooser.y > start.y, "the chooser opens under the actions")
    const region = union(start, chooser)
    await shot("p-notnow", { x: 0, y: region.y - 24, width: Number(opts.width), height: region.height + 48 })
    return
  }

  throw new Error(`unknown run ${run}`)
}
