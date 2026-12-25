import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

/** Serves the single-file build. Chromium drops localStorage on file:// reloads, so tests need a real origin. */
export const serve = () => new Promise(done => { const html = readFileSync(new URL('../dist-web/index.html', import.meta.url)), srv = createServer((_, r) => { r.setHeader('content-type', 'text/html'); r.end(html); }).listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${srv.address().port}/`)); srv.unref(); });

// Steers the drill inside the real page the way a player would. Shared by the tests and the screenshots.
export const botScript = () => {
  window.__fastAds = true;
  window.__bot = setInterval(() => {
    const g = window.__game, r = g?.run; if (!g?.playing || !r) return;
    let best = r.x, score = -1e9;
    for (let x = 1; x <= 9; x += 0.5) {
      let s = -Math.abs(x - r.x) * 0.25;
      for (const e of r.ents) { const dy = e.y - r.y; if (e.dead || dy < 0.8 || dy > 9) continue; const reach = Math.abs(e.x - (r.x + (x - r.x) * Math.min(1, dy / 3)));
        if (e.k === 'rock' || e.k === 'lava') { if (r.rush <= 0 && reach < e.r + 0.8) s -= 9 / (1 + dy * 0.2); }
        else if (reach < r.st.magnet + e.r) s += ({ ore: 1, rich: 2.4, gem: 6, fuel: 9, tnt: 6, chest: 8, relic: 12, bug: 5 })[e.k] / (1 + dy * 0.15); }
      if (s > score) { score = s; best = x; }
    }
    r.target = best;
  }, 60);
};
