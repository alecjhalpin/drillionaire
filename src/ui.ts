import * as C from './config.ts';
import { S, bumpMission, crewRate, dailyReady, dayKey, fmt, metres, missionDef, missionsReady, museumPercent, newMission, typicalHaul } from './state.ts';
import { I } from './icons.ts';
import { drillArt, relicArt, thingArt } from './render.ts';
import { layerAt, type Run } from './run.ts';
import { play, configure } from './audio.ts';
import { buzz, enableReminders, isApp, writeSave } from './platform/native.ts';
import * as Ads from './platform/ads.ts';
import * as Store from './platform/store.ts';

export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const stage = $('#stage'), sheets = $('#sheets');
export const ic = (k: keyof typeof I) => `<span class="ic">${I[k]}</span>`;
document.querySelectorAll<HTMLElement>('[data-i]').forEach(e => { e.innerHTML = I[e.dataset.i as keyof typeof I]; });
export const mode = (m: 'home' | 'dig' | 'over') => { stage.dataset.mode = m; $('#hud').setAttribute('aria-hidden', String(m !== 'dig')); };

let tt = 0;
export function toast(t: string) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = window.setTimeout(() => e.classList.remove('on'), 2200); }
export function slam(big: string, small = '') { const e = $('#banner-text'); e.textContent = big; if (small) { const s = document.createElement('small'); s.textContent = small; e.append(s); } e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

/* ------------------------------------------------------------ sheets */
let onClose: (() => void) | null = null, restoreFocus: HTMLElement | null = null;
export function sheet(title: string, body: string, opt: { close?: boolean; onClose?: () => void } = {}) {
  const again = sheets.classList.contains('on'), scroll = again ? sheets.querySelector('.body')?.scrollTop ?? 0 : 0, same = again && sheets.dataset.title === title;
  if (!again) restoreFocus = document.activeElement as HTMLElement;
  sheets.dataset.title = title; sheets.innerHTML = `<div class="shade"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${title}"${same ? ' style="animation:none"' : ''}><header><h2>${title}</h2>${opt.close === false ? '' : `<button class="x" aria-label="Close">${ic('close')}</button>`}</header><div class="body">${body}</div></div>`;
  sheets.classList.add('on'); onClose = opt.onClose ?? null; if (same) sheets.querySelector('.body')!.scrollTop = scroll;
  if (opt.close !== false) { (sheets.querySelector('.x') as HTMLElement).onclick = () => { play.tap(); closeSheet(); }; (sheets.querySelector('.shade') as HTMLElement).onclick = () => closeSheet(); }
  return sheets.querySelector('.body') as HTMLElement;
}
export function closeSheet() { sheets.classList.remove('on'); sheets.innerHTML = ''; const f = onClose; onClose = null; restoreFocus?.focus?.({ preventScroll: true }); f?.(); refresh(); }
export const sheetOpen = () => sheets.classList.contains('on');
addEventListener('keydown', e => { if (e.key === 'Escape' && sheets.querySelector('.x')) closeSheet(); });
const on = (root: HTMLElement, sel: string, f: (el: HTMLElement) => void) => root.querySelectorAll<HTMLElement>(sel).forEach(e => { e.onclick = () => f(e); });

export async function watch(reward: () => void) {
  if (!Ads.canReward()) { play.no(); toast('No ad ready yet. Try again in a moment.'); return false; }
  const ok = await Ads.rewarded(); if (ok) { reward(); buzz.good(); void writeSave(); } return ok;
}
export const adIcon = () => (S.pass ? '' : ic('play'));

/* ----------------------------------------------------------- top + home */
let shownCoins = 0;
export function setCoins(n: number, bump = false) { shownCoins = n; const t = fmt(n), e = $('#coin-n'); if (e.textContent !== t) e.textContent = t; if (bump) { const p = $('#coins'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } }
export function rollCoins(to: number, ms = 600) { const from = shownCoins, t0 = performance.now(); const f = (t: number) => { const k = Math.min(1, (t - t0) / ms); setCoins(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1 && stage.dataset.mode === 'home') requestAnimationFrame(f); else if (stage.dataset.mode === 'home') setCoins(S.coins); }; requestAnimationFrame(f); }

export const placeName = (p: number) => (p % C.PLANETS.length === 1 ? 'the ' : '') + C.planetOf(p).name;
export let freeUp: C.UpId | null = null;
export function rollFreeUpgrade() {
  freeUp = null; if (S.runs < 3 || Math.random() > 0.55) return;
  const o = (['fuel', 'power', 'value'] as C.UpId[]).filter(id => { const c = C.upCost(id, S.up[id], S.planet); return c > S.coins && c < typicalHaul() * 5; });
  if (o.length) freeUp = o[Math.floor(Math.random() * o.length)];
}
const effect: Record<C.UpId, () => string> = {
  fuel: () => `${C.fuelSeconds(S.up.fuel).toFixed(0)} sec`, power: () => `x${C.drillPower(S.up.power).toFixed(1)}`, value: () => `x${C.valueMult(S.up.value).toFixed(1)}`,
  magnet: () => `${(C.magnetRadius(S.up.magnet) * 10).toFixed(0)} m`, crew: () => (S.up.crew ? `${fmt(crewRate())}/min` : 'None yet'), luck: () => `+${S.up.luck * 12}%`,
};
export function refresh() {
  if (stage.dataset.mode !== 'dig') setCoins(S.coins);
  $('#gem-n').textContent = fmt(S.gems);
  $('#planet').textContent = C.planetOf(S.planet).name;
  $('#best').textContent = S.coreCracked ? 'Core cracked!' : S.best ? `Best ${metres(S.best).toLocaleString('en-US')} m of ${metres(C.LAYER_ENDS[5]).toLocaleString('en-US')} m` : 'Reach the core to win the planet';
  ($('#goal .track i') as HTMLElement).style.width = `${S.coreCracked ? 100 : Math.min(100, S.best / C.LAYER_ENDS[5] * 100)}%`;
  const ups = $('#ups');
  if (!ups.children.length) { ups.innerHTML = C.UPGRADES.map(u => `<button class="up" id="up-${u.id}">${ic(u.id as keyof typeof I)}<span><strong>${u.name}</strong><small></small></span><span class="cost"></span></button>`).join(''); C.UPGRADES.forEach(u => { $('#up-' + u.id).onclick = () => tapUpgrade(u); }); }
  for (const u of C.UPGRADES) {
    const l = S.up[u.id], cost = C.upCost(u.id, l, S.planet), max = l >= u.max, can = !max && S.coins >= cost, ad = !max && !can && freeUp === u.id && Ads.canReward(), e = $('#up-' + u.id);
    e.className = `up${can ? ' can' : ''}${ad ? ' ad' : ''}`; e.querySelector('small')!.textContent = effect[u.id]();
    const label = max ? 'Max' : ad ? `${adIcon()}Free` : `${ic('coin')}${fmt(cost)}`, c = e.querySelector('.cost')!; if (c.innerHTML !== label) c.innerHTML = label;
    e.setAttribute('aria-label', `${u.name}, level ${l}. ${u.hint}. ${max ? 'Maxed out' : ad ? 'Free upgrade for watching an ad' : `Costs ${fmt(cost)} coins`}`);
  }
  $('#b-gift').classList.toggle('dot', dailyReady()); $('#b-noads').style.display = S.noAds || S.pass ? 'none' : '';
  $('nav [data-sheet=quests]').classList.toggle('dot', missionsReady() > 0);
  $('nav [data-sheet=garage]').classList.toggle('dot', C.DRILLS.some(d => d.gems > 0 && d.gems <= S.gems && !S.drills.includes(d.id)));
  $('nav [data-sheet=shop]').classList.toggle('dot', S.runs >= 3 && freeGemsLeft() > 0 && Ads.canReward());
  const dig = $('#dig'); dig.textContent = S.coreCracked ? `Fly to ${placeName(S.planet + 1)}` : 'Dig'; dig.classList.toggle('warp', S.coreCracked);
}
function levelUp(u: C.Up) { S.up[u.id]++; play.buy(S.up[u.id]); buzz.medium(); stage.classList.remove('teachup'); refresh(); const e = $('#up-' + u.id); e.classList.add('pop'); setTimeout(() => e.classList.remove('pop'), 230); void writeSave(); }
function tapUpgrade(u: C.Up) {
  const cost = C.upCost(u.id, S.up[u.id], S.planet); if (S.up[u.id] >= u.max) return toast('Fully upgraded');
  if (S.coins >= cost) { S.coins -= cost; levelUp(u); } else if (freeUp === u.id) void watch(() => { freeUp = null; levelUp(u); });
  else { play.no(); toast(`${u.hint}. You need ${fmt(cost - S.coins)} more coins.`); }
}

/* --------------------------------------------------------------- HUD */
let hudDepth = -1;
export function hud(r: Run) {
  const f = r.fuel / r.st.tank, fuel = $('#fuel'); (fuel.querySelector('i') as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, f))})`; fuel.classList.toggle('low', f < 0.25 && r.rush <= 0);
  const rush = $('#rush'); rush.classList.toggle('on', r.rush > 0); (rush.querySelector('i') as HTMLElement).style.transform = `scaleX(${r.rush > 0 ? r.rush / C.RUSH_SECONDS : r.meter / C.RUSH_PICKUPS})`;
  const d = metres(r.y); if (d !== hudDepth) { hudDepth = d; $('#depth b').textContent = `${d.toLocaleString('en-US')} m`; ($('#rail i') as HTMLElement).style.height = `${Math.min(100, r.y / r.core * 100)}%`; }
  setCoins(r.coins);
}
export function hudStart() { hudDepth = -1; const u = $('#rail u') as HTMLElement; u.style.display = S.best > 0 ? '' : 'none'; u.style.top = `${Math.min(100, S.best / C.LAYER_ENDS[5] * 100)}%`; layerName(0); }
export const layerName = (i: number) => { $('#depth span').textContent = C.planetOf(S.planet).layers[i]; };

/* -------------------------------------------------- end of a dig */
export function emptySheet(r: Run) {
  return new Promise<'refuel' | 'done'>(res => {
    const gap = S.best - r.y, near = r.core - r.y < 70 ? `Only ${metres(r.core - r.y).toLocaleString('en-US')} m to the core.` : gap > 0 && gap < 90 ? `Just ${metres(gap).toLocaleString('en-US')} m from your record.` : layerAt(r.y) < 5 && C.LAYER_ENDS[layerAt(r.y)] - r.y < 45 ? `${C.planetOf(S.planet).layers[layerAt(r.y) + 1]} starts in ${metres(C.LAYER_ENDS[layerAt(r.y)] - r.y)} m.` : `You are ${metres(r.y).toLocaleString('en-US')} m down with ${fmt(r.coins)} coins on board.`;
    const b = sheet('Out of fuel', `<p style="font-size:18px">${near}</p>${Ads.canReward() ? `<button class="btn green big" id="refuel-ad">${adIcon()}Half a tank, free</button>` : ''}<button class="btn pink big" id="refuel-gem" ${S.gems < C.REFUEL.gems ? 'disabled' : ''}>Half a tank for ${ic('gem')}${C.REFUEL.gems}</button><button class="btn plain big" id="refuel-no">Finish dig</button>`, { close: false });
    const end = (v: 'refuel' | 'done') => { onClose = null; closeSheet(); res(v); };
    on(b, '#refuel-ad', () => { void watch(() => end('refuel')); }); on(b, '#refuel-gem', () => { S.gems -= C.REFUEL.gems; end('refuel'); }); on(b, '#refuel-no', () => { play.tap(); end('done'); });
  });
}
const STEPS = [2, 3, 5, 3, 2];
export function results(r: Run, info: { record: boolean; fresh: Set<string>; firstRun: boolean; bonus: number }) {
  return new Promise<number>(res => {
    const finds = r.found.map((f, i) => { const R = C.RARITY[f.relic.rarity], key = `${f.relic.id}${f.variant}`, isNew = info.fresh.delete(key); return `<div class="find" data-r="${f.relic.id}" data-v="${f.variant}" style="--q:${R.color};animation-delay:${0.35 + i * 0.35}s">${isNew ? '<em>New</em>' : ''}<span></span><div>${[C.VARIANTS[f.variant].name, f.relic.name].filter(Boolean).join(' ')}</div><div>${isNew ? `+${C.relicBonus(f.relic, f.variant)}% coins` : f.relic.rarity}</div></div>`; }).join('');
    const offer = !info.firstRun && Ads.canReward();
    const b = sheet(r.over === 'core' ? 'Core cracked!' : 'Haul sold', `${info.record && !info.firstRun ? '<div class="ribbon">New depth record</div>' : ''}<div class="haul"><div class="n">${ic('coin')}<span id="res-n">0</span></div><div class="stats"><span><b>${metres(r.y).toLocaleString('en-US')} m</b> deep</span><span><b>${r.count.ore}</b> ore</span>${r.bestCombo >= 10 ? `<span><b>${r.bestCombo}</b> best combo</span>` : ''}${r.gems ? `<span><b>+${r.gems}</b> gems</span>` : ''}${info.bonus ? `<span><b>+${fmt(info.bonus)}</b> first-dig bonus</span>` : ''}</div></div>${finds ? `<div class="finds">${finds}</div>` : ''}${offer ? `<div class="meter" aria-hidden="true">${STEPS.map(x => `<i>x${x}</i>`).join('')}<u></u></div><button class="btn green big" id="res-ad">${adIcon()}<span>Claim</span></button>` : ''}<button class="btn ${offer ? 'plain' : 'yellow'} big" id="res-ok">Collect ${fmt(r.coins)}</button>`, { close: false });
    b.querySelectorAll<HTMLElement>('.find').forEach(e => e.querySelector('span')!.append(relicArt(e.dataset.r!, +e.dataset.v!, 58)));
    let live = true, mult = 2; const t0 = performance.now(), needle = b.querySelector('.meter u') as HTMLElement | null, lab = b.querySelector('#res-ad span:last-child'), num = b.querySelector('#res-n')!;
    const tick = (t: number) => { if (!live) return; const k = Math.min(1, (t - t0) / 700); num.textContent = fmt(r.coins * (1 - (1 - k) ** 3)); if (needle) { const p = 0.5 - 0.5 * Math.cos((t - t0) / 520); needle.style.left = `${2 + p * 96}%`; const m = STEPS[Math.min(4, Math.floor(p * 5))]; if (m !== mult || k < 0.05) { mult = m; if (lab) lab.textContent = `Claim x${m} = ${fmt(r.coins * m)}`; } } requestAnimationFrame(tick); };
    requestAnimationFrame(tick); play.coins(10);
    const end = (m: number) => { live = false; onClose = null; closeSheet(); res(m); };
    on(b, '#res-ad', () => { const m = mult; live = false; void watch(() => end(m)).then(ok => { if (!ok && !live) { live = true; requestAnimationFrame(tick); } }); }); on(b, '#res-ok', () => { play.tap(); end(1); });
  });
}
export function pauseSheet() { return new Promise<'resume' | 'quit'>(res => { const b = sheet('Paused', '<button class="btn green big" id="p-go">Keep digging</button><button class="btn plain big" id="p-end">Finish dig and sell</button>', { close: false }); const end = (v: 'resume' | 'quit') => { onClose = null; closeSheet(); res(v); }; on(b, '#p-go', () => end('resume')); on(b, '#p-end', () => end('quit')); }); }

/* -------------------------------------------------------- other sheets */
const freeGemsLeft = () => (S.free.day === dayKey() ? C.FREE_GEMS.perDay - S.free.n : C.FREE_GEMS.perDay);
const price = (id: C.ProductId) => Store.prices[id] ?? '…';
async function purchase(id: C.ProductId, name: string, redraw: () => void) {
  const r = await Store.buy(id, name); if (r === 'ok') { play.win(); buzz.good(); toast(`${name} is yours. Thank you!`); void Ads.banner(true); } else if (r === 'pending') toast('Waiting for approval. It will arrive on its own.'); else if (r === 'error') toast('The purchase did not go through. You were not charged.');
  redraw(); refresh();
}
export function shop() {
  const left = freeGemsLeft(), H = typicalHaul();
  const b = sheet('Shop', `
    ${S.noAds || S.pass ? '' : `<div class="card hero">${ic('noads')}<div><b>No ads, forever</b><small>Removes every pop-up ad and banner for life. Bonus videos stay optional.</small></div><button class="btn green" data-buy="noads">${price('noads')}</button></div>`}
    ${S.pass ? '<p>Drillionaire Pack active. Thank you!</p>' : `<div class="card deep"><span id="pack-art"></span><div><b>Drillionaire Pack</b><small>No ads forever. Double coins forever. Free bonuses without watching videos. Midas gold drill. 300 gems.</small></div><button class="btn yellow" data-buy="pack">${price('pack')}</button></div>`}
    <div class="grid">${(['gems_s', 'gems_m', 'gems_l'] as C.ProductId[]).map(id => `<div class="tile"><span class="ic" style="width:50px;height:50px">${I.gem}</span><b>${C.PRODUCTS[id].gems}</b>gems<button class="btn green" data-buy="${id}">${price(id)}</button></div>`).join('')}</div>
    <div class="card">${ic('gem')}<div><b>${C.FREE_GEMS.gems} free gems</b><small>${left > 0 ? `${left} left today` : 'Back tomorrow'}</small></div><button class="btn green" id="free-gems" ${left > 0 ? '' : 'disabled'}>${adIcon()}Get</button></div>
    ${C.COIN_PACKS.map((p, i) => `<div class="card">${ic('coin')}<div><b>${fmt(H * p.hauls)} coins</b><small>Worth ${p.hauls} of your best hauls</small></div><button class="btn pink" data-coins="${i}" ${S.gems < p.gems ? 'disabled' : ''}>${ic('gem')}${p.gems}</button></div>`).join('')}
    <div class="links"><button id="restore">Restore purchases</button>${C.APP.privacyUrl ? `<a href="${C.APP.privacyUrl}" target="_blank" rel="noopener">Privacy policy</a>` : ''}</div>`);
  b.querySelector('#pack-art')?.append(drillArt(C.DRILLS.find(d => d.id === 'gold')!, 62));
  const names: Record<string, string> = { noads: 'No ads, forever', pack: 'Drillionaire Pack', gems_s: '100 gems', gems_m: '350 gems', gems_l: '900 gems' };
  on(b, '[data-buy]', e => { const id = e.dataset.buy as C.ProductId; void purchase(id, names[id], shop); });
  on(b, '#free-gems', () => { void watch(() => { if (S.free.day !== dayKey()) S.free = { day: dayKey(), n: 0 }; S.free.n++; S.gems += C.FREE_GEMS.gems; play.win(); shop(); refresh(); }); });
  on(b, '[data-coins]', e => { const p = C.COIN_PACKS[+e.dataset.coins!]; S.gems -= p.gems; S.coins += H * p.hauls; play.coins(12); buzz.good(); shop(); refresh(); void writeSave(); });
  on(b, '#restore', () => { void doRestore(shop); });
}
async function doRestore(redraw: () => void) { try { toast((await Store.restore()) ? 'Purchases restored' : 'No earlier purchases found on this Apple account'); } catch { toast('Could not reach the App Store. Try again.'); } redraw(); refresh(); }

export function garage() {
  const b = sheet('Garage', `<div class="grid">${C.DRILLS.map(d => { const own = S.drills.includes(d.id), on = S.drill === d.id; return `<div class="tile${on ? ' on' : ''}" data-d="${d.id}"><span></span><b style="font-size:16px">${d.name}</b>${d.perk}<button class="btn ${on ? 'plain' : own ? 'yellow' : d.gems < 0 ? 'green' : 'pink'}" ${on || (!own && d.gems > S.gems) ? 'disabled' : ''}>${on ? 'In use' : own ? 'Use' : d.gems < 0 ? 'Shop' : `${ic('gem')}${d.gems}`}</button></div>`; }).join('')}</div>`);
  b.querySelectorAll<HTMLElement>('.tile').forEach(t => { const d = C.DRILLS.find(x => x.id === t.dataset.d)!; t.querySelector('span')!.append(drillArt(d, 78)); t.querySelector('button')!.onclick = () => { if (!S.drills.includes(d.id)) { if (d.gems < 0) return shop(); S.gems -= d.gems; S.drills.push(d.id); play.win(); buzz.good(); } else play.tap(); S.drill = d.id; void writeSave(); garage(); refresh(); }; });
}
export function museum(focus?: string) {
  const have = C.RELICS.filter(r => S.relics[r.id]?.some(n => n > 0)).length, f = C.RELICS.find(r => r.id === focus), n = f && S.relics[f.id];
  const layers = C.planetOf(S.planet).layers;
  const b = sheet('Museum', `<div class="card">${f ? '<span id="big"></span>' : ic('museum')}<div>${f ? `<b>${n ? f.name : 'Not found yet'}</b><small>${f.rarity}, found in ${layers[f.layer]}. +${C.relicBonus(f, 0)}% coins, +${C.relicBonus(f, 1)}% golden, +${C.relicBonus(f, 2)}% rainbow.${n ? ` Found: ${n[0]} plain, ${n[1]} golden, ${n[2]} rainbow.` : ''}</small>` : `<b>+${museumPercent()}% coins forever</b><small>${have} of ${C.RELICS.length} relics found. Each new relic, golden or rainbow version adds more. You keep them on every planet.</small>`}</div></div>
    <div class="grid four">${C.RELICS.map(r => { const k = S.relics[r.id], c = C.RARITY[r.rarity].color; return `<button class="tile${k ? '' : ' dark'}" data-r="${r.id}" aria-label="${k ? r.name : 'Undiscovered relic'}" style="${k ? `box-shadow:inset 0 -6px 0 ${c}` : ''}"><span></span><div class="pips">${['#8a5a3a', '#ffc72c', 'linear-gradient(90deg,#ff3b5c,#ffe93b,#2fa8ff)'].map((q, i) => `<i style="${k?.[i] ? `background:${q}` : ''}"></i>`).join('')}</div></button>`; }).join('')}</div>`);
  if (f) { const a = relicArt(f.id, n?.[2] ? 2 : n?.[1] ? 1 : 0, 64); if (!n) a.style.filter = 'brightness(0) opacity(.4)'; b.querySelector('#big')!.append(a); }
  b.querySelectorAll<HTMLElement>('.tile').forEach(t => { const k = S.relics[t.dataset.r!]; t.querySelector('span')!.append(relicArt(t.dataset.r!, k?.[2] ? 2 : k?.[1] ? 1 : 0, 56)); t.onclick = () => { play.tap(); museum(t.dataset.r); }; });
}
export function quests() {
  const b = sheet('Quests', `${S.missions.map((m, i) => { const d = missionDef(m), done = m.have >= d.target; return `<div class="card"><div style="grid-column:1/3"><b>${d.text}</b><div class="pbar"><i style="width:${m.have / d.target * 100}%"></i></div><small>${m.have} of ${d.target}</small></div><button class="btn ${done ? 'green' : 'plain'}" data-m="${i}" ${done ? '' : 'disabled'}>${ic('gem')}${d.gems}</button></div>`; }).join('')}<p>Finish one and a new one takes its place.</p>`);
  on(b, '[data-m]', e => { const i = +e.dataset.m!; S.gems += missionDef(S.missions[i]).gems; S.missions[i] = newMission(); play.win(); buzz.good(); quests(); refresh(); void writeSave(); });
}
export function gift() {
  const ready = dailyReady(), step = S.daily.step % 7, H = typicalHaul();
  const b = sheet('Daily gift', `<div class="grid four week">${C.DAILY.map((d, i) => { const done = i < step || (!ready && step === 0 && S.daily.step > 0); return `<div class="tile${i === step && ready ? ' on' : ''}" style="${done ? 'opacity:.5' : ''}">Day ${i + 1}<span class="ic" style="width:42px;height:42px">${done ? I.check : d.gems ? I.gem : I.coin}</span><b>${d.gems ?? fmt(H * d.hauls!)}</b></div>`; }).join('')}</div>${ready ? '<button class="btn green big" id="gift-get">Open today\'s gift</button>' : '<p>Come back tomorrow for the next one. Missing a day does not reset your progress.</p>'}`);
  on(b, '#gift-get', () => { const d = C.DAILY[step]; if (d.gems) S.gems += d.gems; else S.coins += H * d.hauls!; S.daily = { step: S.daily.step + 1, last: dayKey() }; play.win(); buzz.good(); gift(); refresh(); void writeSave(); });
}
export function offline(coins: number) {
  const give = (m: number) => { S.coins += coins * m; play.coins(12); buzz.good(); onClose = null; closeSheet(); void writeSave(); };
  const b = sheet('While you were away', `<div class="haul"><div class="n">${ic('coin')}<span>${fmt(coins)}</span></div><div class="stats"><span>Your crew kept digging, for up to ${C.CREW_CAP_HOURS} hours.</span></div></div>${Ads.canReward() ? `<button class="btn green big" id="off-x">${adIcon()}Collect x3</button>` : ''}<button class="btn plain big" id="off-1">Collect ${fmt(coins)}</button>`, { close: false });
  on(b, '#off-x', () => { void watch(() => give(3)); }); on(b, '#off-1', () => give(1));
}
export function settings() {
  const row = (k: keyof typeof S.set, t: string, s: string) => `<div class="card"><div style="grid-column:1/3"><b>${t}</b><small>${s}</small></div><button class="toggle" role="switch" aria-checked="${S.set[k]}" aria-label="${t}" data-k="${k}"></button></div>`;
  const b = sheet('Settings', `${row('sound', 'Sound', 'Drilling, pickups and booms')}${row('music', 'Music', 'Background tune')}${isApp ? row('haptics', 'Vibration', 'A tap you can feel on big hits') + row('notify', 'Reminders', 'When your crew is full or a gift is ready') : ''}<div class="links"><button id="restore">Restore purchases</button>${Ads.privacyChoices ? '<button id="privacy">Ad privacy choices</button>' : ''}${C.APP.privacyUrl ? `<a href="${C.APP.privacyUrl}" target="_blank" rel="noopener">Privacy policy</a>` : ''}${C.APP.supportEmail ? `<a href="mailto:${C.APP.supportEmail}">Contact ${C.APP.supportEmail}</a>` : ''}</div>`);
  on(b, '[data-k]', e => { const k = e.dataset.k as keyof typeof S.set; void (async () => { S.set[k] = !S.set[k]; if (k === 'notify') { S.set.notify = await enableReminders(S.set.notify); if (!S.set.notify && e.getAttribute('aria-checked') === 'false') toast('Allow notifications for Drillionaire in iPhone Settings first.'); } configure(S.set.sound, S.set.music); play.tap(); settings(); void writeSave(); })(); });
  on(b, '#restore', () => { void doRestore(settings); }); on(b, '#privacy', () => { void Ads.showPrivacyChoices(); });
}
export const bankMissions = (r: Run) => { for (const k of Object.keys(r.count) as C.MissionKind[]) bumpMission(k, r.count[k]); bumpMission('runs', 1); };
export { thingArt };
