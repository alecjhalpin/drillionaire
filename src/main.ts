import './style.css';
import * as C from './config.ts';
import { S, crewRate, hydrate, metres, offlineCoins, runStats, warp } from './state.ts';
import { Run } from './run.ts';
import { Renderer } from './render.ts';
import { drawDrill, drawOre, drawRelic, drawThing, soilTile } from './sprites.ts';
import * as A from './audio.ts';
import * as UI from './ui.ts';
import * as Ads from './platform/ads.ts';
import * as Store from './platform/store.ts';
import { askForReview, buzz, clearReminders, hideSplash, isApp, loadSave, onActive, scheduleReminders, writeSave } from './platform/native.ts';

const { $ } = UI;
let R: Renderer, run: Run | null = null, playing = false, paused = false, busy = false, slow = 0, adOpen = false;

function measure() {
  R.resize(); const p = $('#panel').offsetHeight, h = $('#stage').offsetHeight; R.homeLine = Math.max(0.3, (h - p) / h - 0.035);
  const c = $('#coins .ic').getBoundingClientRect(), s = $('#stage').getBoundingClientRect(); R.coinTarget = { x: c.left - s.left + c.width / 2, y: c.top - s.top + c.height / 2 };
  if (!playing) R.snap(run);
}

/* --------------------------------------------------------- one dig */
function startDig() {
  if (busy || playing) return; A.unlock();
  if (S.coreCracked) return flyOn();
  busy = true; UI.closeSheet(); run = new Run(runStats(), Math.random, S.runs === 0); playing = true; paused = false; UI.mode('dig'); UI.hudStart(); void Ads.banner(false);
  $('#stage').classList.toggle('teach', S.runs === 0); $('#stage').classList.remove('teachup'); UI.setCoins(0); UI.slam(C.planetOf(S.planet).layers[0]); A.play.layer(); buzz.medium(); busy = false;
  for (let i = 0; i < 6; i++) setTimeout(() => { if (playing) soilTile(S.planet, i, R.u * Math.min(2, R.dpr)); }, 400 + i * 350);
}
function react() {
  const r = run!; for (const e of r.events) {
    R.react(e, r);
    if (e.t === 'pick') { const big = e.k !== 'ore' && e.k !== 'rich'; A.play.pick(e.combo, big); if (big) buzz.medium(); else if (e.combo % 4 === 1) buzz.light(); }
    else if (e.t === 'smash') { A.play.smash(); buzz.medium(); } else if (e.t === 'crash') { A.play.crash(); buzz.heavy(); }
    else if (e.t === 'boom') { A.play.boom(); buzz.heavy(); slow = 0.09; } else if (e.t === 'fuel') { A.play.fuel(); buzz.light(); } else if (e.t === 'burn') { A.play.burn(); buzz.heavy(); }
    else if (e.t === 'relic') { A.play.relic(); buzz.good(); slow = 0.12; UI.slam([C.VARIANTS[e.variant].name, e.relic.name].filter(Boolean).join(' '), `${e.relic.rarity} relic`); }
    else if (e.t === 'rush') { A.play.rush(); buzz.good(); UI.slam('Gold Rush!', 'Smash everything'); }
    else if (e.t === 'layer') {
      UI.layerName(e.i); const first = e.i > S.layersSeen; if (first) { S.layersSeen = e.i; r.gems += C.LAYER_GEMS; } A.play.layer(); UI.slam(C.planetOf(S.planet).layers[e.i], first ? `New layer! +${C.LAYER_GEMS} gems` : '');
    } else if (e.t === 'empty') { A.play.empty(); buzz.heavy(); void ending(); } else if (e.t === 'core') { A.play.core(); buzz.heavy(); void ending(); }
  } r.events.length = 0;
}
const wait = (ms: number) => new Promise(f => setTimeout(f, ms));

async function ending() {
  const r = run!; playing = false; busy = true; A.engine(0, 0); $('#stage').classList.remove('teach');
  await wait(r.over === 'core' ? 1500 : 650);
  if (r.over === 'empty' && !r.refuelled && S.runs > 0 && r.time > 6 && (await UI.emptySheet(r)) === 'refuel') { r.refuel(); A.play.fuel(); UI.slam('Refuelled'); playing = true; busy = false; return; }
  await settle(r);
}
async function settle(r: Run) {
  UI.mode('over'); const firstRun = S.runs === 0, fresh = new Set<string>();
  for (const f of r.found) { const k = (S.relics[f.relic.id] ??= [0, 0, 0]); if (!k[f.variant]) fresh.add(`${f.relic.id}${f.variant}`); k[f.variant]++; }
  const bonus = firstRun ? Math.max(0, C.FIRST_DIG_MIN - r.coins) : 0; r.coins += bonus;
  const record = r.y > S.best + 0.5; S.best = Math.max(S.best, r.y); S.bestHaul = Math.max(S.bestHaul, r.coins); S.runs++; S.playSec += r.time + 8; S.gems += r.gems; UI.bankMissions(r);
  const core = r.over === 'core'; if (core && !S.coreCracked) { S.coreCracked = true; S.gems += C.CORE_GEMS; }
  // Bank the plain haul before showing anything, so closing the app here never loses it.
  S.coins += r.coins; await writeSave();
  const mult = await UI.results(r, { record, fresh, firstRun, bonus }); S.coins += r.coins * (mult - 1); void writeSave();
  if (!core) await Ads.interstitial(); // never interrupt the big win
  run = null; UI.mode('home'); UI.setCoins(S.coins - r.coins * mult); UI.rollFreeUpgrade(); UI.refresh(); UI.setCoins(S.coins - r.coins * mult); UI.rollCoins(S.coins); A.play.coins(8); void Ads.banner(true);
  $('#stage').classList.toggle('teachup', S.runs <= 2); busy = false;
  void Ads.startAds().then(() => { UI.refresh(); void Ads.banner(!playing); });
  if (core) { UI.toast(`+${C.CORE_GEMS} gems. Next planet unlocked!`); setTimeout(askForReview, 1500); }
}
function flyOn() {
  const next = C.planetOf(S.planet + 1), to = UI.placeName(S.planet + 1), b = UI.sheet(`Fly to ${to}`, `<p style="font-size:17px">Ore on ${to} is worth ${C.planetValue(1)} times more. You start fresh there: coins and upgrades stay behind.</p><p style="font-size:17px">You keep every relic, gem and drill, and half of your Luck.</p><button class="btn green big" id="fly">Fly to ${to}</button><button class="btn plain big" id="stay">Dig ${UI.placeName(S.planet)} again</button>`);
  (b.querySelector('#fly') as HTMLElement).onclick = () => { warp(); void writeSave(); UI.closeSheet(); R.flash = 1.4; R.flashCol = '#fff'; A.play.rush(); buzz.good(); UI.slam(next.name, 'New planet'); measure(); UI.refresh(); };
  (b.querySelector('#stay') as HTMLElement).onclick = () => { S.coreCracked = false; UI.closeSheet(); startDig(); S.coreCracked = true; };
}
async function pauseGame() { if (!playing || paused) return; paused = true; A.engine(0, 0); const r = await UI.pauseSheet(); paused = false; if (r === 'quit' && run) { playing = false; busy = true; await settle(run); } }

/* ----------------------------------------------------------- input */
function input() {
  const cv = $('#stage'), keys = new Set<string>(); let last: number | null = null;
  const ok = (e: Event) => playing && !paused && !(e.target as HTMLElement).closest('button,#sheets');
  cv.addEventListener('pointerdown', e => { A.unlock(); if (!ok(e)) return; last = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch { /* fine */ } if (e.pointerType === 'mouse') aim(e); });
  const aim = (e: PointerEvent) => { run!.target = (e.clientX - cv.getBoundingClientRect().left) / R.u; };
  cv.addEventListener('pointermove', e => {
    if (!playing || paused || !run) return; if (e.pointerType === 'mouse') return aim(e); if (last === null) return;
    // Touch steers by how far the thumb moves, so it can rest anywhere on the screen.
    run.target = Math.max(0.4, Math.min(9.6, run.target + (e.clientX - last) / R.u * 1.45)); last = e.clientX; if (run.time > 2) $('#stage').classList.remove('teach');
  });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { last = null; });
  addEventListener('keydown', e => { if (e.repeat && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; keys.add(e.key); if (e.key === ' ' && !playing && !busy && !UI.sheetOpen() && !(document.activeElement instanceof HTMLButtonElement)) startDig(); if (e.key === 'p' || e.key === 'Escape') void pauseGame(); });
  addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear());
  return (dt: number) => { if (!run) return; const d = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0); if (d) run.target = Math.max(0.4, Math.min(9.6, run.x + d * 2.6)); void dt; };
}

/** Test-only fast forward. Ignored in the app. */
const turbo = () => (window as unknown as { __turbo?: number }).__turbo ?? 1;

/* ------------------------------------------------------------ boot */
async function boot() {
  hydrate(await loadSave().catch(() => null)); A.configure(S.set.sound, S.set.music);
  const away = offlineCoins(); UI.mode('home'); UI.refresh(); R = new Renderer($<HTMLCanvasElement>('#game')); measure(); hideSplash();
  document.fonts?.load('20px "Lilita One"').then(measure, () => {}); new ResizeObserver(measure).observe($('#stage'));
  $('#dig').onclick = startDig; $('#gear').onclick = () => { A.unlock(); A.play.tap(); UI.settings(); }; $('#pause').onclick = () => { void pauseGame(); }; $('#gems').onclick = $('#b-noads').onclick = () => { A.unlock(); A.play.tap(); UI.shop(); }; $('#b-gift').onclick = () => { A.unlock(); A.play.tap(); UI.gift(); };
  const open = { shop: UI.shop, garage: UI.garage, museum: UI.museum, quests: UI.quests }; document.querySelectorAll<HTMLElement>('nav [data-sheet]').forEach(b => { b.onclick = () => { A.unlock(); A.play.tap(); open[b.dataset.sheet as keyof typeof open](); }; });

  Ads.hooks.home = async () => { while (playing || busy) await wait(250); };
  Ads.hooks.open = () => { adOpen = true; A.pause(true); }; Ads.hooks.close = () => { adOpen = false; A.pause(false); };
  Ads.hooks.banner = px => { $('#stage').style.setProperty('--ad', `${px ? px + 6 : 0}px`); let d = document.querySelector('.demo-banner'); if (!isApp && px && !d) { d = document.createElement('div'); d.className = 'demo-banner'; d.textContent = 'Banner ad goes here in the app'; $('#stage').append(d); } if (!px) d?.remove(); requestAnimationFrame(measure); };
  Store.hooks.changed = () => { UI.refresh(); void Ads.banner(!playing); }; void Store.startStore().then(UI.refresh);
  if (S.runs > 0) void Ads.startAds().then(() => { UI.refresh(); void Ads.banner(!playing); });
  if (away > 0 && Date.now() - S.lastSeen > 10 * 60e3) UI.offline(away);

  onActive(active => {
    if (active) { if (!adOpen) A.pause(false); void clearReminders(); const n = offlineCoins(); if (!playing && !busy && !adOpen && !UI.sheetOpen() && n > 0 && Date.now() - S.lastSeen > 10 * 60e3) UI.offline(n); S.lastSeen = Date.now(); }
    else { A.pause(true); void writeSave(); void scheduleReminders().catch(() => {}); if (playing && !adOpen) void pauseGame(); }
  });
  setInterval(() => { if (!document.hidden) { if (!playing && !busy) S.coins += Math.floor(crewRate() / 6); if (!playing && !busy && !UI.sheetOpen() && crewRate() > 0) UI.refresh(); void writeSave(); } }, 10000);

  const keys = input(); let prev = performance.now(), acc = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now; requestAnimationFrame(loop); if (adOpen) return;
    if (playing && !paused && run) { keys(dt); acc += (slow > 0 ? dt * 0.12 : dt) * (isApp ? 1 : turbo()); slow = Math.max(0, slow - dt); while (acc >= 1 / 120 && playing) { run.step(1 / 120); acc -= 1 / 120; if (run.events.length) react(); } if (run) { UI.hud(run); if (playing) A.engine(run.speed, run.rush > 0 ? 1 : 0); } }
    if (!paused) R.frame(dt, run, playing); A.tickMusic(run?.layer ?? 0, playing && !paused, !!run && run.rush > 0);
  };
  requestAnimationFrame(loop);
  if (!isApp) Object.assign(window, { __game: { get run() { return run; }, get S() { return S; }, get playing() { return playing; }, R, UI, metres, art: { drawDrill, drawOre, drawRelic, drawThing, soilTile, drills: C.DRILLS } } });
}
void boot();
