import * as C from './config.ts';

export interface Mission { kind: C.MissionKind; tier: number; have: number }
export interface Save {
  v: 1; coins: number; gems: number; planet: number; up: Record<C.UpId, number>;
  best: number; bestHaul: number; runs: number; layersSeen: number; coreCracked: boolean;
  relics: Record<string, [number, number, number]>; drills: string[]; drill: string;
  missions: Mission[]; daily: { step: number; last: string }; free: { day: string; n: number };
  lastSeen: number; playSec: number; noAds: boolean; pass: boolean; packGems: boolean; tx: string[];
  set: { sound: boolean; music: boolean; haptics: boolean; notify: boolean };
  seen: { rated: boolean; warp: boolean };
}
const fresh = (): Save => ({
  v: 1, coins: 0, gems: 10, planet: 0, up: { fuel: 0, power: 0, value: 0, magnet: 0, crew: 0, luck: 0 },
  best: 0, bestHaul: 0, runs: 0, layersSeen: 0, coreCracked: false, relics: {}, drills: ['rusty'], drill: 'rusty',
  missions: [], daily: { step: 0, last: '' }, free: { day: '', n: 0 }, lastSeen: Date.now(), playSec: 0,
  noAds: false, pass: false, packGems: false, tx: [],
  set: { sound: true, music: true, haptics: true, notify: false }, seen: { rated: false, warp: false },
});
export let S: Save = fresh();
export const KEY = 'drillionaire.save.v1';

export function hydrate(raw: string | null | undefined) {
  const f = fresh();
  try {
    if (raw) {
      const o = JSON.parse(raw);
      S = { ...f, ...o, up: { ...f.up, ...o.up }, set: { ...f.set, ...o.set }, seen: { ...f.seen, ...o.seen }, daily: { ...f.daily, ...o.daily }, free: { ...f.free, ...o.free } };
    } else S = f;
  } catch { S = f; }
  while (S.missions.length < 3) S.missions.push(newMission());
}
export const serialize = () => JSON.stringify(S);

export const skin = () => C.DRILLS.find(d => d.id === S.drill) ?? C.DRILLS[0];
export function museumPercent(s = S) {
  let p = 0;
  for (const r of C.RELICS) s.relics[r.id]?.forEach((n, v) => { if (n > 0) p += C.relicBonus(r, v); });
  return p;
}
/** Everything a run needs to know about the player, worked out once at launch. */
export function runStats(s = S) {
  const k = C.DRILLS.find(d => d.id === s.drill) ?? C.DRILLS[0];
  return {
    planet: s.planet,
    tank: C.fuelSeconds(s.up.fuel) * (1 + (k.fuel ?? 0)),
    power: C.drillPower(s.up.power) * (1 + (k.power ?? 0)),
    value: C.valueMult(s.up.value) * (1 + (k.value ?? 0)) * (1 + museumPercent(s) / 100) * (s.pass ? 2 : 1),
    magnet: C.magnetRadius(s.up.magnet) * (1 + (k.magnet ?? 0)),
    luck: 1 + s.up.luck * 0.12 + (k.luck ?? 0),
  };
}
export type RunStats = ReturnType<typeof runStats>;

export const typicalHaul = () => Math.max(300 * C.planetValue(S.planet), S.bestHaul);
export const crewRate = () => C.crewPerMin(S.up.crew, S.planet) * (S.pass ? 2 : 1);
export function offlineCoins(now = Date.now()) {
  const min = Math.min(C.CREW_CAP_HOURS * 60, Math.max(0, (now - S.lastSeen) / 60000));
  return Math.floor(min * crewRate());
}

export function newMission(): Mission {
  const used = new Set(S.missions.map(m => m.kind));
  const pool = C.MISSIONS.filter(m => !used.has(m.kind));
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const top = S.runs < 12 ? 1 : S.runs < 50 ? 2 : 3;
  return { kind: pick.kind, tier: Math.floor(Math.random() * top), have: 0 };
}
export const missionDef = (m: Mission) => {
  const d = C.MISSIONS.find(x => x.kind === m.kind)!;
  return { text: d.text(d.targets[m.tier]), target: d.targets[m.tier], gems: d.gems[m.tier] };
};
export function bumpMission(kind: C.MissionKind, n: number) {
  for (const m of S.missions) if (m.kind === kind) m.have = Math.min(missionDef(m).target, m.have + n);
}
export const missionsReady = () => S.missions.filter(m => m.have >= missionDef(m).target).length;

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const dailyReady = () => S.daily.last !== dayKey();

export function warp() {
  S.planet++; S.coins = 0; S.best = 0; S.bestHaul = 0; S.layersSeen = 0; S.coreCracked = false;
  S.up = { fuel: 0, power: 0, value: 0, magnet: 0, crew: 0, luck: S.up.luck > 0 ? Math.floor(S.up.luck / 2) : 0 };
}

const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmt(n: number) {
  n = Math.floor(n);
  if (n < 10000) return n.toLocaleString('en-US');
  const i = Math.min(SUF.length - 1, Math.floor(Math.log10(n) / 3));
  const v = n / 1000 ** i;
  return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v).toString()) + SUF[i];
}
export const metres = (u: number) => Math.floor(u * C.M_PER_UNIT);
