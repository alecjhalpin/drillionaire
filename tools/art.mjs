// Renders the app icon, splash screens and App Store screenshots from the game's own art. Run after build:web.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { botScript, serve } from './bot.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('..', import.meta.url).pathname, url = await serve(), KEY = 'drillionaire.save.v1';
mkdirSync(root + 'store/screenshots', { recursive: true }); const b = await chromium.launch(), SET = root + 'ios/App/App/Assets.xcassets/';
const relics = Object.fromEntries('boot shoe gnome crown pot mask idol fish ammonite sabre key heart dino egg robot'.split(' ').map((k, i) => [k, [1 + i % 3, i % 4 === 1 ? 1 : 0, i === 3 ? 1 : 0]]));
const save = o => JSON.stringify({ v: 1, coins: 48200, gems: 265, planet: 0, up: { fuel: 16, power: 16, value: 14, magnet: 8, crew: 7, luck: 5 }, best: 412, bestHaul: 41000, runs: 12, layersSeen: 5, playSec: 900, relics, drills: ['rusty', 'shark', 'candy', 'robot'], drill: 'rusty', noAds: true, lastSeen: Date.now(), daily: { step: 2, last: '' }, ...o });

async function brand() {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } }); await p.goto(url); await p.waitForFunction(() => window.__game);
  await p.evaluate(async () => {
    await document.fonts.load('200px "Lilita One"'); const A = window.__game.art; document.body.innerHTML = '';
    const mk = (id, n) => { const c = document.createElement('canvas'); c.width = c.height = n; c.id = id; c.style.cssText = 'position:absolute;inset:0'; document.body.append(c); return c.getContext('2d'); };
    const put = (c, x, y, s, rot, f) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); f(c); c.restore(); };
    let c = mk('icon', 1024); c.drawImage(A.soilTile(0, 0, 150), -230, -120, 1500, 1500);
    let g = c.createRadialGradient(470, 430, 60, 512, 512, 760); g.addColorStop(0, '#ffd98a'); g.addColorStop(0.45, '#ff9d2ecc'); g.addColorStop(1, '#8a2f1200'); c.fillStyle = g; c.fillRect(0, 0, 1024, 1024);
    c.lineCap = 'round'; for (const [w, q] of [[560, '#6b3413'], [470, '#3a1a0c']]) { c.lineWidth = w; c.strokeStyle = q; c.beginPath(); c.moveTo(150, -260); c.lineTo(455, 420); c.stroke(); }
    put(c, 850, 215, 2.5, 0.2, q => A.drawOre(q, 'gem', 3)); put(c, 175, 800, 2.7, -0.25, q => A.drawOre(q, 'gem', 0)); put(c, 865, 585, 1.9, 0.3, q => A.drawOre(q, 'rich', 0)); put(c, 480, 925, 1.8, 0.5, q => A.drawOre(q, 'rich', 0)); put(c, 865, 895, 2.3, 0.1, q => A.drawOre(q, 'gem', 5));
    put(c, 480, 440, 6.1, -0.42, q => A.drawDrill(q, A.drills[0], 1.4));
    const n = 2732; c = mk('splash', n); c.fillStyle = '#4cc3e6'; c.fillRect(0, 0, n, n); g = c.createRadialGradient(n / 2, 1240, 80, n / 2, 1240, 900); g.addColorStop(0, '#d8fbff'); g.addColorStop(1, '#4cc3e600'); c.fillStyle = g; c.fillRect(0, 0, n, n);
    put(c, n / 2, 1230, 5.4, 0, q => A.drawDrill(q, A.drills[0], 1.4)); c.font = '190px "Lilita One"'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 44; c.strokeStyle = '#2b1610'; c.strokeText('Drillionaire', n / 2, 1830); c.fillStyle = '#ffc72c'; c.fillText('Drillionaire', n / 2, 1830);
  });
  const get = async (id, files) => { const d = await p.evaluate(i => document.getElementById(i).toDataURL('image/png'), id), buf = Buffer.from(d.split(',')[1], 'base64'); const fs = await import('node:fs'); for (const f of files) fs.writeFileSync(f, buf); };
  await p.evaluate(() => { document.getElementById('splash').style.display = 'none'; }); for (const path of [root + 'store/icon-1024.png', SET + 'AppIcon.appiconset/AppIcon-512@2x.png']) await p.screenshot({ path }); // a page screenshot has no alpha channel, which Apple requires
  await get('splash', ['', '-1', '-2'].map(s => `${SET}Splash.imageset/splash-2732x2732${s}.png`)); await p.close();
}
async function shot(name, caption, o, act) {
  const c = await b.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }), p = await c.newPage(); p.setDefaultTimeout(25000); await p.addInitScript(botScript); await p.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, save(o)]);
  await p.goto(url); await p.waitForFunction(() => window.__game); await p.waitForTimeout(500); await p.addStyleTag({ content: '#sides{display:none!important}' }); await act(p);
  await p.evaluate(t => { const d = document.createElement('div'); d.innerHTML = t; d.style.cssText = 'position:absolute;z-index:50;left:0;right:0;bottom:0;padding:26px 20px 34px;background:#ffc72c;border-top:5px solid #2b1610;color:#2b1610;font:400 44px/1.02 "Lilita One";text-align:center'; if (document.querySelector('#stage').dataset.mode !== 'dig') { d.style.bottom = 'auto'; d.style.top = 0; d.style.borderTop = 0; d.style.borderBottom = '5px solid #2b1610'; d.style.padding = '24px 20px 26px'; } document.querySelector('#stage').append(d); }, caption);
  await p.screenshot({ path: `${root}store/screenshots/${name}.png` }); await c.close();
}
const tap = (p, s) => p.click(s, { force: true }), until = async (p, d) => { if (d > 100) { await p.evaluate(() => { window.__turbo = 5; }); await p.waitForFunction(d => window.__game.run?.y > d, d - 14); await p.evaluate(() => { window.__turbo = 1; }); } await p.waitForFunction(d => window.__game.run?.y > d, d); }, strong = { up: { fuel: 44, power: 40, value: 14, magnet: 9, crew: 7, luck: 9 } };
await Promise.all([brand(),
  shot('1-dig', 'Steer the drill.<br>Grab the loot.', {}, async p => { await tap(p, '#dig'); await until(p, 27); }),
  shot('2-rush', 'Smash into a<br>Gold Rush', { ...strong, drill: 'shark' }, async p => { await tap(p, '#dig'); await until(p, 250); await p.evaluate(() => { const r = window.__game.run; r.rush = 3.4; r.meter = 0; document.querySelector('#banner-text').classList.remove('go'); }); await p.waitForTimeout(900); await p.evaluate(() => { window.__turbo = 0; const R = window.__game.R; R.ps = R.ps.filter(q => q.k !== 'text'); }); await p.waitForTimeout(100); })]);
await Promise.all([
  shot('3-relics', 'Dig up 24 rare relics', {}, async p => { await tap(p, '[data-sheet=museum]'); await p.waitForTimeout(500); }),
  shot('4-upgrade', 'Upgrade. Go deeper.', { best: 412 }, async p => { await p.waitForTimeout(300); }),
  shot('5-core', 'Crack the core', { ...strong, drill: 'robot' }, async p => { await tap(p, '#dig'); await until(p, 590); await p.evaluate(() => { window.__turbo = 0; }); })]);
await b.close();
