// Design audit: measures what the design checklist can measure, in a real browser.
// Usage: PORT=41002 node scripts/design-audit.cjs   (needs global playwright: NODE_PATH=$(npm root -g))
const { chromium } = require("playwright");
const port = process.env.PORT || 41002;
const views = [
  ["health", "/"],
  ["reorder", "/?screen=reorder"],
];
const lum = (c) => {
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

(async () => {
  const browser = await chromium.launch();
  const out = [];
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    for (const scheme of ["light", "dark"]) {
      for (const [name, path] of views) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
        const page = await ctx.newPage();
        const errors = [];
        page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
        page.on("pageerror", (e) => errors.push(String(e)));
        await page.goto(`http://127.0.0.1:${port}${path}`);
        await page.waitForTimeout(1500);
        const r = await page.evaluate(() => {
          const px = (el, p) => getComputedStyle(el)[p];
          const parse = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
          const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
          const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const fonts = [...new Set([...document.querySelectorAll("body, h1, h2, h3, p, button, input, td, th")].map((e) => px(e, "fontFamily").split(",")[0].trim()))];
          const sizes = [...new Set([...document.querySelectorAll("body *")].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => px(e, "fontSize")))].sort((a, b) => parseFloat(a) - parseFloat(b));
          const small = [...document.querySelectorAll("button, [role=radio], [role=tab], input, a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 32); }).map((e) => ({ t: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30), h: Math.round(e.getBoundingClientRect().height), w: Math.round(e.getBoundingClientRect().width) }));
          const touchSmall = [...document.querySelectorAll("button, [role=radio], [role=tab], input")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 40; }).length;
          const main = document.querySelector("main")?.getBoundingClientRect();
          const wide = [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > window.innerWidth + 1 && !e.closest(".table-wrap"); }).slice(0, 5).map((e) => e.className || e.tagName);
          // contrast of text nodes vs effective background
          const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); const a = getComputedStyle(e).backgroundColor; if (!/rgba\(.*,\s*0\)/.test(a) && a !== "transparent") return c; } return null; };
          const texts = [...document.querySelectorAll("body *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1) && e.getBoundingClientRect().width > 0);
          const pairs = texts.map((e) => ({ fg: parse(px(e, "color")), bg: bgOf(e) || bodyBg, t: e.textContent.trim().slice(0, 30), size: px(e, "fontSize") }));
          return { bodyBg, overflowX, fonts, sizes, small, touchSmall, mainW: main ? Math.round(main.width) : null, wide, pairs, focusOutline: null, h1: document.querySelector("h1")?.textContent, reduce: [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => r.media && /prefers-reduced-motion/.test(r.media.mediaText)); } catch { return false; } }) };
        });
        const worst = r.pairs.map((p) => ({ ...p, cr: ratio(p.fg, p.bg) })).sort((a, b) => a.cr - b.cr).slice(0, 3);
        const below = r.pairs.map((p) => ({ ...p, cr: ratio(p.fg, p.bg) })).filter((p) => p.cr < 4.5);
        await page.screenshot({ path: `shots/${name}-${w}-${scheme}.png`, fullPage: true });
        out.push({ view: `${name} ${w} ${scheme}`, overflowX: r.overflowX, fonts: r.fonts, sizes: r.sizes.join(" "), controlsUnder32px: r.small.length, controlsUnder40px: r.touchSmall, mainW: r.mainW, wideEls: r.wide, contrastBelow4_5: below.length, worstContrast: worst.map((p) => `${p.cr.toFixed(2)} "${p.t}" ${p.size}`), reducedMotionRule: r.reduce, consoleErrors: errors });
        await ctx.close();
      }
    }
  }
  // keyboard focus ring + hover/disabled/dark checks on 1440 light
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForTimeout(1200);
  await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { el: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 30), outline: s.outlineStyle + " " + s.outlineWidth + " " + s.outlineColor, offset: s.outlineOffset }; });
  const tabs = [];
  for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); tabs.push(await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return `${(e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 24)} | ${s.outlineStyle} ${s.outlineWidth}`; })); }
  console.log(JSON.stringify({ focus, tabOrder: tabs }, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
