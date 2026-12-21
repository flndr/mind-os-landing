// The pictures of the landing page, taken from the real app: one run of
// mind-os's app/dev/browse.mjs per viewport (capture.sh calls it), each
// picture a PNG in --out. Options (browse.mjs passes them through):
//
//   --run      seed | measure | hero | details | tasks | projects | work | phone | phonetall | phonework
//   --scheme   lake | fjord | dusk | dune | night (the app's colour scheme, set as Settings does it)
//   --out      the folder for this scheme's PNGs
//   --work     capture.sh's work folder (measure.json is written there)
//
// Every picture is a whole window (the viewport) or a deliberate detail: one
// element's rectangle (a dialog, a menu) or a region whose edges lie in empty
// space, so nothing in it is cut by the picture's edge.
import { readFileSync, writeFileSync, existsSync } from "node:fs"

// Test values only: the passphrase of the throwaway sample vault, and the default setup secret of the
// throwaway local test gateway the capture starts (both exist only for the length of a capture).
const PASSPHRASE = "sample vault passphrase"
// The opened plan's picture ends with "Earlier plans": the day's finished work below it was all seeded in the same minute.
const LAST_OF_PLAN = "[...document.querySelectorAll('main button, main a')].filter((b) => b.getClientRects().length).find((b) => /Earlier plans/.test(b.textContent)) || [...document.querySelectorAll('main button, main a')].filter((b) => b.getClientRects().length).pop()"
const GATEWAY_SECRET = "mindos-web-test-setup-secret"

export default async function (page, opts) {
  const run = opts.run
  const out = opts.out
  const phone = opts.touch === "1"
  const sleep = page.sleep

  const call = (name, args = {}) => page.eval(`window.__mindos.client.call(${JSON.stringify(name)}, ${JSON.stringify(args)})`)
  const ready = async () => {
    await page.waitFor("!!document.querySelector('main') && document.fonts.status === 'loaded'", 40000)
    await sleep(1800)
  }
  const go = async (hash) => {
    await page.goto(hash)
    await page.waitFor("!!document.querySelector('main')", 20000)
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
    const areas = await call("areas")
    const lead = areas.find((a) => a.area.name === "Leadership and management")
    page.assert(!!lead, "the sample area Leadership and management")
    writeMeasure({ leadership: lead.area.id })
    return
  }

  // Every other run: the scheme as Settings stores it, and a fresh sync round so the sidebar says "synced just now".
  await page.eval(`(localStorage.setItem('mindos.appearance', JSON.stringify({ scheme: ${JSON.stringify(opts.scheme ?? "lake")} })), true)`)
  await page.eval("(location.reload(), true)")
  await sleep(1500)
  await ready()
  await call("syncNow").catch(() => null)
  const measured = existsSync(`${opts.work}/measure.json`) ? JSON.parse(readFileSync(`${opts.work}/measure.json`, "utf8")) : {}

  // ---------------------------------------------------------------- measure: window heights that end at a row boundary
  if (run === "measure") {
    const width = Number(opts.width)
    if (width >= 1400) {
      await go("#/app/tasks")
      await press("button", "Matrix")
      await sleep(1000)
      // The matrix's grid: the lowest task in any quadrant.
      const matrixBottom = await page.eval("Math.max(...[...document.querySelectorAll('main section li, main section a')].map((e) => e.getBoundingClientRect().bottom + scrollY))")
      await press("button", "List")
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
    page.assert((await buttonText("/^Start$/")) === "Start", "Today offers Start")
    await shot("today")
    return
  }

  // ---------------------------------------------------------------- details (1440 x 1400): parts of screens, each with clean edges
  if (run === "details") {
    // Today's plan, opened in place: from the fine rule to "Add something you did".
    await go("#/app/today")
    const more = await buttonText("/more today/")
    await press("button", more)
    await sleep(900)
    const toggle = await rect(`[...document.querySelectorAll('main button')].find((b) => /more today/.test(b.textContent))`)
    const last = await rect(LAST_OF_PLAN)
    const column = await rect("document.querySelector('main')")
    const planEnd = await lowerEdge(last.y + last.height, 30)
    await shot("plan", { x: column.x - 56, y: toggle.y - 34, width: column.width + 80, height: planEnd - toggle.y + 34 })

    // Not now: Start, Not now and the chooser of days under them.
    await go("#/app/today")
    await page.eval("(location.reload(), true)")
    await ready()
    await press("button", "Not now")
    await sleep(900)
    const start = await rect(`[...document.querySelectorAll('main button, main a')].find((b) => /^(Start|Resume)$/.test(b.textContent.trim()))`)
    const chooser = await rect("document.querySelector('.glass-menu')")
    page.assert(!!chooser, "the chooser of days is open")
    await shot("notnow", pad(union(start, chooser), 28))
    await page.press("Escape")

    // Capture over Today: the dialog itself.
    await go("#/app/today")
    await page.press("Control+t")
    await sleep(500)
    await page.type("Ask Mara who owns the on-call budget next year")
    await sleep(500)
    const capture = await rect("document.querySelector('[role=dialog]')")
    await shot("capture", capture)
    await page.press("Escape")
    await sleep(500)

    // Search everything, over Tasks: the dialog itself.
    await go("#/app/tasks")
    await page.press("Control+f")
    await sleep(500)
    await page.type("staff")
    await sleep(900)
    await shot("search", await rect("document.querySelector('[role=dialog]')"))
    await page.press("Escape")
    await sleep(400)

    // The context: its menu, opened from "Work" in the top row.
    await pressAt('button[aria-label^="Show Work, Private or Both"]')
    await sleep(700)
    await shot("context", await rect("document.querySelector('[role=menu]')"))
    await page.press("Escape")

    // A notebook document: the title, its line and the first blocks, cut between two blocks.
    await go("#/app/notebook")
    const pos = await page.eval("(() => { const e = [...document.querySelectorAll('a, button')].find((x) => /^Q1 staffing: planning notes/.test(x.textContent.trim())); const r = e.getBoundingClientRect(); return [r.left + 24, r.top + 10] })()")
    await page.clickAt(pos[0], pos[1])
    await sleep(1500)
    const title = await rect("document.querySelector('main h1')")
    const editor = await rect("document.querySelector('.bn-editor') || document.querySelector('[contenteditable=true]')")
    const crumbBottom = await page.eval("Math.max(...[...document.querySelectorAll('nav[aria-label=Breadcrumb], p[aria-label=Breadcrumb], [aria-label=Breadcrumb]')].map((e) => e.getBoundingClientRect().bottom + scrollY), 0)")
    const blocks = await page.eval("[...document.querySelectorAll('.bn-block-outer')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.bottom + scrollY)] })")
    const limit = title.y + 830
    const fitting = blocks.filter(([, b]) => b <= limit)
    const end = fitting.length ? fitting[fitting.length - 1][1] : editor.y + editor.height
    const top = Math.max(crumbBottom + 10, title.y - 30)
    const nextBlock = blocks.map(([t]) => t).find((t) => t > end) ?? end + 60
    const bottom = Math.min(end + 30, nextBlock - 8)
    await shot("notebook", { x: editor.x - 30, y: top, width: editor.width + 60, height: bottom - top })

    // Unlock: the column on the landscape (the vault locked for the picture, then opened again).
    await call("lock")
    await sleep(1800)
    const parts = await page.eval("[...document.querySelectorAll('main h1, main p, main label, main input, main button')].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, width: r.width, height: r.height } })")
    page.assert(parts.length > 0, "the Unlock screen")
    await shot("unlock", pad(union(...parts), 40))
    await call("unlock", { secret: { kind: "passphrase", value: PASSPHRASE } })
    await sleep(1500)
    return
  }

  // ---------------------------------------------------------------- tasks: the list and the matrix, the window ending at a row boundary
  if (run === "tasks") {
    await go("#/app/tasks")
    if ((await buttonText("/^List$/")) === "List") await press("button", "List")
    await sleep(800)
    await shot("tasks")
    await press("button", "Matrix")
    await sleep(1200)
    await shot("matrix")
    await press("button", "List")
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
    await press("button", await buttonText("/^(Start|Resume)$/"))
    await sleep(1500)
    await shot(`${p}working`)
    await page.press("Escape")
    await sleep(800)
    await go(`#/app/focus-review?area=${measured.leadership}`)
    await sleep(800)
    await press("button", "No")
    await sleep(1000)
    await shot(`${p}review`)
    await press("button", "Undo")
    await sleep(800)
    page.assert((await buttonText("/^Skip$/")) === "", "the answer was undone")
    await press("button", "Finish review")
    await sleep(800)
    return
  }

  // ---------------------------------------------------------------- phone (390 x 844, touch): whole screens
  if (run === "phone") {
    await go("#/app/today")
    await shot("p-today")
    await page.tap('[aria-label="Capture a thought"]')
    await sleep(600)
    await page.type("Ask Mara who owns the on-call budget next year")
    await shot("p-capture")
    await page.press("Escape")
    await sleep(600)
    await page.tap('[aria-label="Search everything"]')
    await sleep(600)
    await page.type("staff")
    await sleep(900)
    await shot("p-search")
    await page.press("Escape")
    await sleep(600)
    await page.tapText("button, a", "Browse")
    await sleep(900)
    await shot("p-menu")
    await page.press("Escape")
    await go("#/app/tasks")
    if ((await buttonText("/^List$/")) === "List") await page.tapText("button", "List")
    await sleep(600)
    await shot("p-tasks")
    await page.tapText("button", "Matrix")
    await sleep(1000)
    await shot("p-matrix")
    await page.tapText("button", "List")
    await go("#/app/projects")
    await shot("p-projects")
    await go("#/app/notebook")
    await page.tapText("a, button", (await page.eval("[...document.querySelectorAll('a, button')].map((x) => x.textContent.trim()).find((t) => /^Q1 staffing: planning notes/.test(t))")))
    await sleep(1500)
    await shot("p-notebook")
    return
  }

  // ---------------------------------------------------------------- phonetall (390 wide, tall): details at phone width
  if (run === "phonetall") {
    await go("#/app/today")
    const more = await buttonText("/more today/")
    await page.tapText("button", more)
    await sleep(900)
    const toggle = await rect(`[...document.querySelectorAll('main button')].find((b) => /more today/.test(b.textContent))`)
    const last = await rect(LAST_OF_PLAN)
    const planEnd = await lowerEdge(last.y + last.height, 28)
    await shot("p-plan", { x: 0, y: toggle.y - 30, width: Number(opts.width), height: planEnd - toggle.y + 30 })

    await page.eval("(location.reload(), true)")
    await ready()
    await page.tapText("button", "Not now")
    await sleep(900)
    const start = await rect(`[...document.querySelectorAll('main button, main a')].find((b) => /^(Start|Resume)$/.test(b.textContent.trim()))`)
    const chooser = await rect("document.querySelector('.glass-menu')")
    page.assert(!!chooser && chooser.y > start.y, "the chooser opens under the actions")
    const region = union(start, chooser)
    await shot("p-notnow", { x: 0, y: region.y - 24, width: Number(opts.width), height: region.height + 48 })
    return
  }

  throw new Error(`unknown run ${run}`)
}
