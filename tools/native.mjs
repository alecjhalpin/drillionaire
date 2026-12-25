// Runs the real iPhone code path (AdMob + StoreKit adapters) against a fake native bridge that behaves like the plugins' Swift code.
// It proves ordering and bookkeeping. It does not replace a sandbox test on a real iPhone. Run: npm run test:native
import { createRequire } from 'node:module';
import { serve } from './bot.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), url = await serve();
const fake = cfg => {
  const log = window.__log = [], subs = {}, W = window; W.__store = cfg.save ? JSON.stringify(cfg.save) : null; W.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
  const emit = (e, d) => (subs[e] ?? []).forEach(f => f(d)), wait = ms => new Promise(r => setTimeout(r, ms));
  const consent = { status: cfg.consent ?? 'NOT_REQUIRED', isConsentFormAvailable: cfg.consent === 'REQUIRED', canRequestAds: cfg.consent !== 'REQUIRED', privacyOptionsRequirementStatus: 'NOT_REQUIRED' };
  // Banner behaviour copied from the plugin's BannerExecutor.swift: showBanner answers before the ad has loaded, a late ad puts itself on screen,
  // and any failed load takes the banner off the screen for good.
  const B = { up: false, hidden: false, ready: false, n: 0 }; let fails = cfg.bannerFails ?? 0;
  const size = h => emit('bannerAdSizeChanged', { width: h ? 393 : 0, height: h }), load = async () => { await wait(cfg.bannerDelay ?? 10); if (fails-- > 0) throw new Error('No ad to show.'); };
  const up = () => { B.up = true; size(58); }, gone = () => { B.up = false; size(0); emit('bannerAdFailedToLoad', { code: 0, message: 'No ad to show.' }); };
  W.__banner = () => B.up && !B.hidden; W.__refreshFails = gone;
  const impl = {
    Preferences: { get: () => ({ value: W.__store }), set: o => { W.__store = o.value; } },
    AdMob: {
      async requestConsentInfo() { if (cfg.slow) await wait(cfg.slow); return consent; }, showConsentForm: () => ({ ...consent, canRequestAds: !!cfg.agree }), trackingAuthorizationStatus: () => ({ status: 'notDetermined' }), requestTrackingAuthorization() {}, initialize() {},
      prepareRewardVideoAd: () => ({ adUnitId: 'r' }), prepareInterstitial: () => ({ adUnitId: 'i' }), 
      async prepareBanner() { const n = ++B.n; B.ready = false; await load(); if (n !== B.n) throw new Error('Banner preparation was superseded'); B.ready = true; },
      showBanner() { B.up = B.hidden = false; if (B.ready) { B.ready = false; up(); } else load().then(up, gone); },
      hideBanner() { if (B.up) B.hidden = true; size(0); }, resumeBanner() { if (!B.up) throw new Error('not find subView for resumeBanner'); B.hidden = false; size(58); }, removeBanner() { B.n++; B.up = B.ready = false; },
      async showRewardVideoAd() { await wait(150); if (cfg.skipReward) { setTimeout(() => emit('onRewardedVideoAdDismissed', {}), 5); throw new Error('Rewarded ad dismissed before earning a reward.'); } emit('onRewardedVideoAdReward', { type: 'coin', amount: 1 }); setTimeout(() => { log.push('dismissed'); emit('onRewardedVideoAdDismissed', {}); }, 250); return { type: 'coin', amount: 1 }; },
      async showInterstitial() { setTimeout(() => { log.push('dismissed'); emit('interstitialAdDismissed', {}); }, 300); },
    },
    NativePurchases: {
      configure() {}, restorePurchases() {}, getUnfinishedTransactions: () => ({ transactions: cfg.unfinished ?? [] }), getPurchases: () => ({ purchases: cfg.owned ?? [] }), finishTransaction: o => { log.push(`finish ${o.transactionId} saved=${W.__store}`); },
      getProducts: o => ({ products: o.productIdentifiers.map(identifier => ({ identifier, priceString: '4,99 €' })) }), async purchaseProduct(o) { await wait(60); if (cfg.buy) throw new Error(cfg.buy); return { transactionId: 'NEW', productIdentifier: o.productIdentifier, quantity: 1 }; },
    },
  };
  const names = { AdMob: [], NativePurchases: [], Preferences: [], App: [], Haptics: ['impact', 'notification'], SplashScreen: ['hide'], LocalNotifications: ['cancel', 'schedule', 'requestPermissions'], InAppReview: ['requestReview'] };
  W.Capacitor = { PluginHeaders: Object.entries(names).map(([name, extra]) => ({ name, methods: [...new Set([...Object.keys(impl[name] ?? {}), ...extra])].map(m => ({ name: m, rtype: 'promise' })).concat([{ name: 'addListener', rtype: 'callback' }, { name: 'removeListener' }]) })),
    nativePromise: async (p, m, o) => { if (p !== 'Preferences' && p !== 'Haptics') log.push(m); return impl[p]?.[m]?.(o ?? {}) ?? {}; }, nativeCallback: (p, m, o, cb) => { if (m === 'addListener') (subs[o.eventName] ??= []).push(cb); return String(Math.random()); } };
  W.__emit = emit;
};
const save = { v: 1, coins: 500, gems: 50, planet: 0, up: { fuel: 3, power: 0, value: 0, magnet: 0, crew: 0, luck: 0 }, best: 300, bestHaul: 900, runs: 8, layersSeen: 5, playSec: 900, relics: {}, drills: ['rusty'], drill: 'rusty', lastSeen: Date.now() };
const browser = await chromium.launch(); let failed = 0; const ok = (v, m) => { if (!v) throw new Error(m); };
async function app(cfg) {
  const p = await (await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })).newPage(); p.setDefaultTimeout(25000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.addInitScript(fake, { save, ...cfg }); await p.goto(url); await p.waitForTimeout(700); const g = { p, log: () => p.evaluate(() => window.__log), S: async () => JSON.parse(await p.evaluate(() => window.__store)), tap: s => p.click(s) };
  g.count = async n => (await g.log()).filter(x => x === n).length; ok(await p.evaluate(() => !window.__game), 'should be running as the app, not the web demo'); return g;
}
const tests = {
  async 'consent, then tracking, then ads start and preload'() { const g = await app({ consent: 'REQUIRED', agree: true }), l = await g.log(), at = m => l.indexOf(m); ok(at('requestConsentInfo') >= 0 && at('requestConsentInfo') < at('showConsentForm') && at('showConsentForm') < at('requestTrackingAuthorization') && at('requestTrackingAuthorization') < at('initialize') && at('initialize') < at('prepareRewardVideoAd'), l.join()); ok(at('showBanner') > 0, 'banner'); return g; },
  async 'consent refused: no ad is requested, game still works'() { const g = await app({ consent: 'REQUIRED', agree: false }); ok(!(await g.count('initialize')) && !(await g.count('prepareRewardVideoAd')), 'no ads'); await g.tap('#dig'); await g.p.waitForSelector('#refuel-gem'); ok(!(await g.p.locator('#refuel-ad').count()), 'no ad button'); return g; },
  async 'slow connection: nothing pops up in the middle of a dig'() { const g = await app({ consent: 'REQUIRED', agree: true, slow: 1600 }); await g.tap('#dig'); await g.p.waitForSelector('#refuel-no'); ok(!(await g.count('showConsentForm')) && !(await g.count('showBanner')), 'waits for the dig'); await g.tap('#refuel-no'); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); await g.p.waitForTimeout(700); ok(await g.count('showConsentForm') === 1 && await g.count('initialize') === 1 && await g.count('showBanner') === 1, 'asks once back home'); return g; },
  async 'first launch shows no prompts'() { const g = await app({ save: null }); ok(!(await g.count('requestConsentInfo')) && !(await g.count('requestTrackingAuthorization')), 'prompts wait until after the first dig'); return g; },
  async 'refuel video: reward after it closes, next one preloads, no pop-up right after'() { const g = await app({}); await g.tap('#dig'); await g.tap('#refuel-ad'); await g.p.waitForSelector('#refuel-no', { state: 'detached' }); ok((await g.log()).includes('dismissed'), 'resumed only after the ad closed'); ok(await g.count('prepareRewardVideoAd') === 2, 'preloaded again'); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); ok(!(await g.count('showInterstitial')), 'no pop-up within the gap'); return g; },
  async 'closing the video early gives nothing and does not hang'() { const g = await app({ skipReward: true }); await g.tap('#dig'); await g.tap('#refuel-ad'); await g.p.waitForTimeout(700); ok(await g.p.locator('#refuel-no').isVisible(), 'still choosing'); await g.tap('#refuel-no'); await g.p.waitForSelector('#res-ok'); return g; },
  async 'banner: a failed load is tried again'() { const g = await app({ bannerFails: 1 }); ok(!(await g.p.evaluate(() => __banner())), 'nothing yet'); await g.p.waitForFunction(() => __banner(), null, { timeout: 6000 }); return g; },
  async 'banner: comes back after a refresh fails'() { const g = await app({}); ok(await g.p.evaluate(() => __banner()), 'on the home screen'); await g.p.evaluate(() => __refreshFails()); ok(!(await g.p.evaluate(() => __banner())), 'gone'); await g.p.waitForFunction(() => __banner(), null, { timeout: 6000 }); return g; },
  async 'banner: one that loads late never lands on a dig'() { const g = await app({ bannerDelay: 1500 }); await g.tap('#dig'); await g.p.waitForSelector('#refuel-no'); await g.p.waitForTimeout(1500); ok(!(await g.p.evaluate(() => __banner())), 'banner on top of the dig'); await g.tap('#refuel-no'); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); await g.p.waitForFunction(() => __banner(), null, { timeout: 6000 }); return g; },
  async 'pop-up between digs, then back to home'() { const g = await app({}); await g.tap('#dig'); await g.tap('#refuel-no'); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); ok(await g.count('showInterstitial') === 1, 'shown once'); ok(await g.count('prepareInterstitial') === 2, 'preloaded again'); return g; },
  async 'No ads: saved before Apple is told, banner removed, localised price'() { const g = await app({}); await g.tap('#b-noads'); ok((await g.p.textContent('[data-buy=noads]')).includes('4,99 €'), 'Apple price shown'); await g.tap('[data-buy=noads]'); await g.p.waitForSelector('[data-buy=noads]', { state: 'detached' }); const f = (await g.log()).find(x => x.startsWith('finish NEW')); ok(f.includes('"noAds":true'), 'saved first'); await g.p.waitForTimeout(100); ok(await g.count('removeBanner') === 1, 'banner removed'); await g.tap('.x'); await g.tap('#dig'); await g.tap('#refuel-no'); await g.tap('#res-ok'); await g.p.waitForSelector('[data-mode=home]'); ok(!(await g.count('showInterstitial')), 'no pop-up'); return g; },
  async 'gem purchase cut off by a crash arrives next launch, exactly once'() { const t = { transactionId: 'T1', productIdentifier: 'drillionaire.gems.100', quantity: 1 }, g = await app({ unfinished: [t, t] }); ok((await g.S()).gems === 150, `gems ${(await g.S()).gems}`); await g.p.evaluate(t => window.__emit('transactionUpdated', t), t); await g.p.waitForTimeout(100); ok((await g.S()).gems === 150, 'not granted twice'); return g; },
  async 'cancelled and pending purchases give nothing'() { for (const buy of ['User cancelled', 'Transaction pending']) { const g = await app({ buy }); await g.tap('#gems'); await g.tap('[data-buy=pack]'); await g.p.waitForTimeout(250); const s = await g.S(); ok(!s?.pass, buy); if (buy.includes('pending')) return g; await g.p.context().close(); } },
  async 'new phone: the Pack comes back, a refund takes it away'() { const g = await app({ save: null, owned: [{ transactionId: 'P', productIdentifier: 'drillionaire.pack.lifetime' }] }); ok((await g.S()).pass, 'restored'); await g.p.evaluate(() => window.__emit('transactionUpdated', { transactionId: 'P', productIdentifier: 'drillionaire.pack.lifetime', revocationDate: '2027-01-01' })); await g.p.waitForTimeout(100); ok(!(await g.S()).pass, 'refund revokes'); return g; },
};
const q = Object.entries(tests), n = q.length, t0 = Date.now(); await Promise.all(Array.from({ length: 4 }, async () => { for (let t; (t = q.shift());) try { const g = await t[1](); ok(!g.p.errs.length, 'page error: ' + g.p.errs[0]); await g.p.context().close(); console.log('ok   ' + t[0]); } catch (e) { failed++; console.log(`FAIL ${t[0]}\n     ${String(e.message).split('\n').slice(0, 2).join(' ')}`); } }));
await browser.close(); console.log(`${n - failed} of ${n} passed in ${((Date.now() - t0) / 1000).toFixed(0)}s`); process.exit(failed ? 1 : 0);
