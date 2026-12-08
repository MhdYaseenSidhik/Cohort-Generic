// Clicks every filter, tab and chart control in a real browser and records whether the page changed.
const { chromium } = require("playwright");
const port = process.env.PORT || 41002;
const base = `http://127.0.0.1:${port}`;
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  const snap = async () => ({ url: page.url().replace(base, ""), text: (await page.locator("main").innerText()).replace(/\s+/g, " ").length, hash: await page.locator("main").innerText().then((t) => t.length + ":" + t.slice(0, 400)), canvas: await page.locator("main canvas").evaluateAll((cs) => cs.map((c) => c.toDataURL().length).join(",")).catch(() => "") });
  const res = [];
  const step = async (name, fn) => {
    const a = await snap();
    try { await fn(); } catch (e) { res.push({ name, ok: false, why: String(e).slice(0, 120) }); return; }
    await page.waitForTimeout(500);
    const b = await snap();
    const changed = a.url !== b.url || a.hash !== b.hash || a.text !== b.text || a.canvas !== b.canvas;
    res.push({ name, ok: changed, url: b.url });
  };
  await page.goto(base + "/");
  await page.waitForSelector("canvas", { timeout: 15000 });
  await page.waitForTimeout(800);
  await step("plant: Plant 2", () => page.getByRole("radio", { name: "Plant 2" }).click());
  await step("plant: Compare", () => page.getByRole("radio", { name: "Compare" }).click());
  await step("plant: Plant 1", () => page.getByRole("radio", { name: "Plant 1" }).click());
  await step("type: ZSPR", () => page.getByRole("radio", { name: "ZSPR" }).click());
  await step("type: ZSPN", () => page.getByRole("radio", { name: "ZSPN" }).click());
  await step("type: All", () => page.getByRole("radio", { name: "All" }).click());
  await step("material picker: pick first", async () => { const i = page.getByRole("combobox"); await i.click(); await i.fill("HZL"); await page.getByRole("option").first().click(); });
  await step("material chip: clear", () => page.getByRole("button", { name: /Clear material/ }).click());
  const kpiBtns = page.locator("main button.kpi");
  const n = await kpiBtns.count();
  for (let i = 0; i < n; i++) await step(`health KPI card ${i + 1} (chart metric)`, () => kpiBtns.nth(i).click());
  await step("theme toggle", () => page.getByRole("button", { name: /Switch to/ }).click());
  await step("tab: Reorder", () => page.getByRole("tab", { name: /Reorder/ }).click());
  for (const u of ["Critical", "High", "Medium", "Low"]) await step(`urgency card ${u}`, () => page.locator("button.kpi", { hasText: `${u} urgency` }).click());
  await step("clear urgency filter", () => page.getByRole("button", { name: "Clear urgency filter" }).click());
  await step("sort: Order qty", () => page.getByRole("columnheader", { name: /Order qty/ }).getByRole("button").click());
  await step("sort: Cost", () => page.getByRole("columnheader", { name: /Cost/ }).getByRole("button").click());
  await step("row expander", () => page.getByRole("button", { name: /Show details/ }).first().click());
  await step("pager: Next", () => page.getByRole("button", { name: "Next" }).click());
  await step("pager: Previous", () => page.getByRole("button", { name: "Previous" }).click());
  await step("Export CSV (toast)", () => page.getByRole("button", { name: /Export CSV/ }).click());
  await step("tab: Inventory health", () => page.getByRole("tab", { name: /Inventory health/ }).click());
  await page.waitForSelector("canvas");
  // chart controls: dataZoom / legend / tooltip
  const charts = await page.locator("main canvas").count();
  const box = await page.locator("main canvas").first().boundingBox();
  await step("chart: hover shows tooltip", async () => { await page.mouse.move(box.x + box.width / 3, box.y + box.height / 2); });
  const legend = await page.evaluate(() => document.querySelectorAll("main [role=img]").length);
  console.log(JSON.stringify({ charts, chartRoleImg: legend, controlsClicked: res.length, noChange: res.filter((r) => !r.ok), all: res.map((r) => `${r.ok ? "OK " : "NO "} ${r.name}`), pageErrors: errs }, null, 1));
  await browser.close();
})();
