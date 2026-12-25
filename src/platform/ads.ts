import { AdMob, BannerAdPluginEvents, BannerAdPosition, BannerAdSize, InterstitialAdPluginEvents, MaxAdContentRating, RewardAdPluginEvents } from '@capacitor-community/admob';
import { ADS } from '../config.ts';
import { S } from '../state.ts';
import { isApp } from './native.ts';
import { mockAd } from './mock.ts';

const adFree = () => S.noAds || S.pass;
const T = ADS.useTestAds;
let started = false, live = false, lastFull = 0, rewardReady = false, interReady = false, bannerWanted = false, bannerBusy = false;
let bannerAt: 'none' | 'loading' | 'ready' | 'made' = 'none';
let rewardWait: ((ok: boolean) => void) | null = null, earned = false, interWait: (() => void) | null = null;
export let privacyChoices = false;
/** The game pauses and mutes itself around full-screen ads through these. */
export const hooks = { open: () => {}, close: () => {}, banner: (_px: number) => {}, home: async () => {} };

const retry = { r: 0, i: 0, b: 0 };
const later = (k: 'r' | 'i' | 'b', f: () => void) => setTimeout(f, Math.min(64, 2 ** ++retry[k]) * 1000);
function loadReward() { if (live) AdMob.prepareRewardVideoAd({ adId: ADS.rewarded, isTesting: T }).then(() => { rewardReady = true; retry.r = 0; }, () => later('r', loadReward)); }
function loadInter() { if (live && !adFree()) AdMob.prepareInterstitial({ adId: ADS.interstitial, isTesting: T }).then(() => { interReady = true; retry.i = 0; }, () => later('i', loadInter)); }

const BANNER = { adId: ADS.banner, isTesting: T, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: 0 };
/** Loads out of sight first: the plugin puts a banner on screen the moment it arrives, which could be on top of a dig. */
function loadBanner() {
  if (!live || adFree() || bannerAt !== 'none') return; bannerAt = 'loading';
  AdMob.prepareBanner(BANNER).then(() => { bannerAt = 'ready'; retry.b = 0; void banner(bannerWanted); }, () => { bannerAt = 'none'; later('b', loadBanner); });
}

/** Runs after the first dig, so the consent and tracking prompts are not the first thing a new player sees. */
export async function startAds() {
  if (started) return; started = true;
  if (!isApp) { live = true; return; }
  try {
    let info = await AdMob.requestConsentInfo();
    await hooks.home(); // on a slow connection the next dig may have started: never ask in the middle of it
    if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
    privacyChoices = String(info.privacyOptionsRequirementStatus) === 'REQUIRED';
    if (!info.canRequestAds) { started = false; return; }
    if ((await AdMob.trackingAuthorizationStatus()).status === 'notDetermined') await AdMob.requestTrackingAuthorization();
    await AdMob.initialize({ initializeForTesting: T, maxAdContentRating: MaxAdContentRating.ParentalGuidance });
    await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { earned = true; });
    const done = (ok: boolean) => { const w = rewardWait; rewardWait = null; w?.(ok); };
    await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => done(earned));
    await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => done(false));
    const shut = () => { const w = interWait; interWait = null; w?.(); };
    await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, shut);
    await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, shut);
    await AdMob.addListener(BannerAdPluginEvents.SizeChanged, s => hooks.banner(bannerWanted ? s.height : 0));
    // A refresh that fails takes the banner away for good, so start over with a new one.
    await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => { if (bannerAt === 'made') { bannerAt = 'none'; later('b', loadBanner); } });
    live = true; loadReward(); loadInter(); void banner(bannerWanted);
  } catch { started = false; /* offline or consent service down: try again after the next dig */ }
}
export const showPrivacyChoices = () => AdMob.showPrivacyOptionsForm();

/** True when a rewarded ad can be offered right now. Buttons hide or explain themselves when it is false. */
export const canReward = () => S.pass || (live && (!isApp || rewardReady));

/** Resolves true only if the player earned the reward. Pack owners skip the video. */
export async function rewarded(): Promise<boolean> {
  if (S.pass) return true;
  if (!canReward()) return false;
  hooks.open();
  try {
    if (!isApp) return await mockAd('rewarded');
    rewardReady = false; earned = false;
    const wait = new Promise<boolean>(r => { rewardWait = r; });
    AdMob.showRewardVideoAd().then(() => { earned = true; }, () => { if (!earned) { const w = rewardWait; rewardWait = null; w?.(false); } });
    return await wait;
  } finally { lastFull = Date.now(); hooks.close(); if (isApp) loadReward(); }
}

/** Forced full-screen ad between digs. Never shown to anyone who bought No Ads or the Pack. */
export async function interstitial() {
  if (adFree() || !live || S.runs < ADS.interstitialFromRun || S.playSec < ADS.interstitialMinPlaySec) return;
  if (Date.now() - lastFull < ADS.interstitialGapSec * 1000 || (isApp && !interReady)) return;
  hooks.open();
  try {
    if (!isApp) { await mockAd('interstitial'); return; }
    interReady = false; const wait = new Promise<void>(r => { interWait = r; });
    AdMob.showInterstitial().catch(() => { const w = interWait; interWait = null; w?.(); }); await wait;
  } finally { lastFull = Date.now(); hooks.close(); if (isApp) loadInter(); }
}

export async function banner(show: boolean) {
  bannerWanted = show && ADS.bannerOnHome && !adFree() && S.runs >= 3;
  if (!isApp) { hooks.banner(bannerWanted && live ? 50 : 0); return; }
  if (!live || bannerBusy) return; bannerBusy = true; const want = bannerWanted;
  try {
    if (want) { if (bannerAt === 'made') await AdMob.resumeBanner(); else if (bannerAt === 'ready') { bannerAt = 'made'; await AdMob.showBanner(BANNER); } else loadBanner(); }
    else if (adFree()) { if (bannerAt === 'made' || bannerAt === 'ready') { bannerAt = 'none'; await AdMob.removeBanner(); } hooks.banner(0); }
    else if (bannerAt === 'made') { await AdMob.hideBanner(); hooks.banner(0); }
  } catch { /* the banner went away: the listener above loads another */ } finally { bannerBusy = false; if (want !== bannerWanted) void banner(bannerWanted); }
}
