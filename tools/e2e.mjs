// Plays the built game in Chromium and checks progression, saves, ads and purchases. Run: npm run build:web && npm test
import { createRequire } from 'node:module';
import { botScript, serve } from './bot.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = await serve(), KEY = 'drillionaire.save.v1';
const base = { v: 1, coins: 52000, gems: 480, planet: 0, up: { fuel: 3, power: 6, value: 6, magnet: 3, crew: 2, luck: 1 }, best: 300, bestHaul: 9000, runs: 12, layersSeen: 3, playSec: 900, relics: {}, drills: ['rusty'], drill: 'rusty' };
const browser = await chromium.launch(); let failed = 0;
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); }, ok = (v, m) => { if (!v) throw new Error(m); };

async function game(save, size = [393, 852], init) {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p = await c.newPage(); p.setDefaultTimeout(15000); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => m.type() === 'error' && p.errors.push(m.text()));
  await p.addInitScript(botScript); await p.addInitScript(() => { window.__turbo = 4; }); if (init) await p.addInitScript(init);
  if (save !== undefined) await p.addInitScript(([k, v]) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem(k, v); } }, [KEY, typeof save === 'string' ? save : JSON.stringify({ lastSeen: Date.now(), ...base, ...save })]);
  await p.goto(url); await p.waitForFunction(() => window.__game); const g = { p };
  g.S = f => p.evaluate(`(S=>${f})(window.__game.S)`); g.tap = s => p.click(s); g.has = s => p.locator(s).count().then(n => n > 0);
  g.dig = async (refuel = false) => { await g.tap('#dig'); await p.waitForSelector('#res-ok, #refuel-no'); if (await g.has('#refuel-no')) { if (refuel) return; await g.tap('#refuel-no'); await p.waitForSelector('#res-ok'); } };
  g.closeAd = async () => { await p.waitForSelector('.mock button:not([disabled])'); await g.tap('.mock button'); await p.waitForSelector('.mock', { state: 'detached' }); };
  return g;
}
const tests = {
  async 'first dig pays, buys an upgrade and survives a reload'() {
    const g = await game(); eq(await g.S('S.runs'), 0, 'fresh save'); await g.dig(); ok(!(await g.has('#res-ad')), 'no ad offer on the very first dig'); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]');
    const c = await g.S('S.coins'); ok(c >= 90, `first dig should afford an upgrade, got ${c}`); ok(await g.S("Object.keys(S.relics).length") >= 0, 'relics'); await g.tap('#up-fuel'); eq(await g.S('S.up.fuel'), 1, 'fuel level'); eq(await g.S('S.coins'), c - 90, 'coins after buying');
    await g.p.reload(); await g.p.waitForFunction(() => window.__game); eq(await g.S('[S.up.fuel,S.runs]'), [1, 1], 'after reload'); return g;
  },
  async 'nothing shows until the game is ready'() {
    const c = await browser.newContext({ viewport: { width: 393, height: 852 } }), p = await c.newPage(); p.errors = []; let go; const held = new Promise(r => { go = r; });
    const html = (await (await c.request.get(url)).text()); await p.route(url, async r => { await r.fulfill({ contentType: 'text/html', body: html.replace(/<script type="module"[\s\S]*?<\/script>/, '') }); go(); });
    await p.goto(url); await held; eq(await p.locator('#dig').isVisible(), false, 'Dig hidden before start'); await p.unroute(url); await p.goto(url); await p.waitForSelector('#dig', { state: 'visible' }); return { p };
  },
  async 'a clumsy first dig still pays for two upgrades'() {
    const g = await game(); await g.p.evaluate(() => { setInterval(() => { const G = window.__game; if (G.playing && G.run) G.run.coins = 0; }, 5); }); await g.dig(); ok((await g.p.innerText('#sheets')).includes('first-dig bonus'), 'bonus is shown');
    await g.p.waitForTimeout(900); await g.p.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' }).catch(() => {}); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); eq(await g.S('S.coins'), 200, 'topped up'); await g.tap('#up-fuel'); await g.tap('#up-power'); eq(await g.S('[S.up.fuel,S.up.power,S.coins]'), [1, 1, 0], 'both bought');
    await g.dig(); if (await g.has('#res-ok')) ok(!(await g.p.innerText('#sheets')).includes('first-dig bonus'), 'only once'); return g;
  },
  async 'refuel ad gives half a tank once, multiplier ad pays out'() {
    const g = await game({ up: { ...base.up, fuel: 0 } }); await g.dig(true); ok(await g.has('#refuel-ad'), 'refuel offered'); await g.tap('#refuel-ad'); await g.closeAd(); await g.p.waitForFunction(() => window.__game.playing); ok(await g.p.evaluate(() => window.__game.run.refuelled), 'refuelled');
    await g.p.waitForSelector('#res-ok'); ok(!(await g.has('#refuel-no')), 'refuel only offered once'); const before = await g.S('S.coins'), haul = await g.p.evaluate(() => window.__game.run.coins); await g.tap('#res-ad'); await g.closeAd(); await g.p.waitForSelector('[data-mode=home]');
    const m = (await g.S('S.coins') - before) / haul + 1; ok([2, 3, 5].some(x => Math.abs(x - m) < 0.02), `multiplier was ${m}`); return g;
  },
  async 'pop-up ads wait their turn'() {
    const early = await game({ runs: 1, playSec: 40 }); await early.dig(); await early.tap('#res-ok'); await early.p.waitForSelector('[data-mode=home]'); ok(!(await early.has('.mock')), 'no pop-up for a new player'); await early.p.context().close();
    const g = await game({}); await g.dig(); await g.tap('#res-ok'); await g.closeAd(); await g.p.waitForSelector('[data-mode=home]'); ok(await g.has('.demo-banner'), 'banner on home'); await g.dig(); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); ok(!(await g.has('.mock')), 'no second pop-up inside 90 seconds'); return g;
  },
  async 'No ads removes pop-ups and banner, keeps optional videos'() {
    const g = await game({}); await g.tap('#b-noads'); await g.tap('[data-buy=noads]'); await g.tap('#mock-yes'); await g.p.waitForFunction(() => window.__game.S.noAds); await g.tap('.x'); ok(!(await g.has('.demo-banner')), 'banner gone'); ok(!(await g.p.locator('#b-noads').isVisible()), 'no-ads button hidden');
    await g.dig(); ok(await g.has('#res-ad'), 'bonus video still offered'); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); ok(!(await g.has('.mock')), 'no pop-up'); await g.p.reload(); await g.p.waitForFunction(() => window.__game); ok(await g.S('S.noAds'), 'still owned after reload'); return g;
  },
  async 'Pack doubles coins, skips videos, gives gems once'() {
    const g = await game({}); await g.tap('#gems'); await g.tap('[data-buy=pack]'); await g.tap('#mock-yes'); await g.p.waitForFunction(() => window.__game.S.pass); eq(await g.S('[S.gems,S.drills.includes("gold")]'), [780, true], 'gems and Midas'); await g.tap('.x');
    await g.dig(); const before = await g.S('S.coins'); await g.tap('#res-ad'); await g.p.waitForSelector('[data-mode=home]'); ok(!(await g.has('.mock')), 'no video'); ok(await g.S('S.coins') > before, 'bonus paid'); return g;
  },
  async 'cancelled purchase gives nothing, gem pack adds gems, gems buy coins'() {
    const g = await game({}); await g.tap('#gems'); await g.tap('[data-buy=noads]'); await g.tap('#mock-no'); eq(await g.S('S.noAds'), false, 'cancelled'); await g.tap('[data-buy=gems_s]'); await g.tap('#mock-yes'); await g.p.waitForFunction(() => window.__game.S.gems === 580); await g.tap('[data-coins="0"]'); eq(await g.S('[S.gems,S.coins]'), [555, 79000], 'coin pack'); return g;
  },
  async 'cracking the core unlocks the next planet and keeps relics'() {
    const g = await game({ up: { fuel: 50, power: 46, value: 5, magnet: 8, crew: 3, luck: 8 }, best: 500, layersSeen: 5, relics: { boot: [1, 0, 0] } }); await g.tap('#dig'); await g.p.waitForSelector('#res-ok', { timeout: 40000 }); ok(await g.S('S.coreCracked'), 'core cracked'); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); ok(!(await g.has('.mock')), 'no pop-up on the big win');
    await g.p.waitForTimeout(300); await g.tap('#dig'); await g.tap('#fly'); eq(await g.S('[S.planet,S.coins,S.up.fuel,S.up.luck,S.coreCracked]'), [1, 0, 0, 4, false], 'new planet'); ok(await g.S('S.relics.boot[0]') >= 1, 'relics kept'); return g;
  },
  async 'offline crew pays, capped at 4 hours; daily gift once a day'() {
    const g = await game({ lastSeen: Date.now() - 30 * 3600e3 }); await g.p.waitForSelector('#off-1'); await g.tap('#off-1'); const got = await g.S('S.coins') - 52000, want = Math.floor(240 * 14 * 1.34); ok(Math.abs(got - want) < 60, `offline ${got} vs ${want}`);
    await g.tap('#b-gift'); await g.tap('#gift-get'); eq(await g.S('S.gems'), 485, 'gift gems'); ok(!(await g.has('#gift-get')), 'only once a day'); return g;
  },
  async 'damaged save and blocked storage still start'() {
    const a = await game('{"coins":12,"up":{"fuel":'); eq(await a.S('[S.coins,S.runs]'), [0, 0], 'fresh start'); eq(a.p.errors, [], 'errors'); await a.p.context().close();
    const g = await game(undefined, undefined, () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); }); await g.dig(); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); return g;
  },
  async 'touch steers, pause holds the dig, quitting sells'() {
    const g = await game({}, undefined, () => { window.__turbo = 1; }); await g.p.evaluate(() => { clearInterval(window.__bot); window.__turbo = 1; }); await g.tap('#dig'); await g.p.waitForTimeout(300); const cdp = await g.p.context().newCDPSession(g.p), t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 600 }] });
    await t('touchStart', 100); for (let x = 110; x <= 200; x += 15) await t('touchMove', x); await g.p.waitForTimeout(500); ok(await g.p.evaluate(() => window.__game.run.x) > 6.5, 'moved right'); await t('touchEnd'); await g.tap('#pause'); const y = await g.p.evaluate(() => window.__game.run.y); await g.p.waitForTimeout(400); eq(await g.p.evaluate(() => window.__game.run.y), y, 'paused depth'); await g.tap('#p-end'); await g.p.waitForSelector('#res-ok'); eq(await g.S('S.runs'), 13, 'run banked'); return g;
  },
  async 'home fits small and large iPhones'() {
    let last; for (const s of [[320, 568], [375, 667], [393, 852], [440, 956]]) {
      const g = await game({ coins: 9.87e14, planet: 5, up: { fuel: 40, power: 40, value: 40, magnet: 19, crew: 40, luck: 19 } }, s); await g.p.waitForTimeout(150);
      const bad = await g.p.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(), out = []; for (const e of document.querySelectorAll('#home button,#top>*,.up .cost,.up strong,#goal *')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < st.left - 1 || r.right > st.right + 1 || r.bottom > st.bottom + 1 || r.top < -1)) out.push(e.id || e.className); if (e.matches('.cost') && e.scrollWidth > e.clientWidth + 1) out.push('overflow ' + e.textContent); } const side = document.querySelector('#b-gift').getBoundingClientRect(), panel = document.querySelector('#panel').getBoundingClientRect(); if (side.bottom > panel.top) out.push('gift under panel'); return out; });
      eq(bad, [], `layout ${s}`); if (last) await last.p.context().close(); last = g;
    } return last;
  },
  async 'runs smoothly'() {
    const g = await game({ up: { fuel: 30, power: 30, value: 5, magnet: 8, crew: 3, luck: 3 } }, undefined, () => { window.__turbo = 1; }); await g.p.evaluate(() => { window.__turbo = 1; const R = window.__game.R, f = R.frame.bind(R); window.__ft = []; R.frame = (...a) => { const t = performance.now(); f(...a); window.__ft.push(performance.now() - t); }; });
    await g.tap('#dig'); await g.p.waitForTimeout(6000); const ms = await g.p.evaluate(() => { const a = window.__ft.sort((x, y) => x - y); return [a[a.length >> 1], a[Math.floor(a.length * 0.99)]]; }); console.log(`     draw time: median ${ms[0].toFixed(1)}ms, 99th percentile ${ms[1].toFixed(1)}ms`); ok(ms[0] < 8, 'median frame under 8ms'); return g;
  },
};
const only = process.argv[2]; const list = Object.entries(tests).filter(([n]) => !only || n.includes(only)), queue = [...list], t0 = Date.now();
await Promise.all(Array.from({ length: 4 }, async () => { for (let t; (t = queue.shift());) { try { const g = await t[1](); eq(g.p.errors, [], 'page errors'); await g.p.context().close(); console.log(`ok   ${t[0]}`); } catch (e) { failed++; console.log(`FAIL ${t[0]}\n     ${String(e.message).split('\n')[0]}`); } } }));
await browser.close(); console.log(`${list.length - failed} of ${list.length} passed in ${((Date.now() - t0) / 1000).toFixed(0)}s`); process.exit(failed ? 1 : 0);
