// Contrast of flagged elements using the browser's own colour resolution (canvas), so color-mix()/oklab are handled.
const { chromium } = require("playwright");
const port = process.env.PORT || 41002;
(async () => {
  const browser = await chromium.launch();
  for (const scheme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
    const page = await ctx.newPage();
    for (const path of ["/", "/?screen=reorder"]) {
      await page.goto(`http://127.0.0.1:${port}${path}`);
      await page.waitForTimeout(1200);
      const res = await page.evaluate(() => {
        const cv = document.createElement("canvas"); cv.width = cv.height = 1;
        const g = cv.getContext("2d", { willReadFrequently: true });
        const rgba = (css) => { g.clearRect(0, 0, 1, 1); g.fillStyle = "#000"; g.fillStyle = css; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
        const over = (top, under) => top.slice(0, 3).map((c, i) => c * top[3] + under[i] * (1 - top[3]));
        const bgOf = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) stack.push(rgba(getComputedStyle(e).backgroundColor)); let base = [255, 255, 255]; for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base).concat(1).slice(0, 3); return base; };
        const lum = (c) => { const [r, g2, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g2 + 0.0722 * b; };
        const texts = [...document.querySelectorAll("body *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0) && e.getBoundingClientRect().width > 0 && !e.closest("canvas"));
        const bad = [];
        let n = 0;
        for (const e of texts) {
          const fgc = rgba(getComputedStyle(e).color);
          const bg = bgOf(e);
          const fg = over(fgc, bg);
          const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
          const cr = (a + 0.05) / (b + 0.05);
          n++;
          const large = parseFloat(getComputedStyle(e).fontSize) >= 24 || (parseFloat(getComputedStyle(e).fontSize) >= 18.66 && +getComputedStyle(e).fontWeight >= 700);
          if (cr < (large ? 3 : 4.5)) bad.push(`${cr.toFixed(2)} "${e.textContent.trim().slice(0, 28)}" ${getComputedStyle(e).fontSize}`);
        }
        return { checked: n, below: bad.length, sample: bad.slice(0, 8) };
      });
      console.log(scheme, path, JSON.stringify(res));
    }
    await ctx.close();
  }
  await browser.close();
})();
