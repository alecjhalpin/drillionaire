// Copies the values in ids.json into the four places iOS and the game need them. Run: npm run setup
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8'), id = JSON.parse(read('ids.json')), errs = [];
const edit = (f, list) => { let s = read(f); for (const [re, to] of list) { if (!re.test(s)) throw new Error(`Could not find ${re} in ${f}`); s = s.replace(re, to); } writeFileSync(new URL(f, root), s); };
if (!/^[A-Za-z][\w-]*(\.[A-Za-z0-9-]+)+$/.test(id.bundleId)) errs.push('bundleId should look like com.yourname.drillionaire');
const units = ['admobRewarded', 'admobInterstitial', 'admobBanner'], ad = [id.admobAppId, ...units.map(u => id[u])], filled = ad.filter(Boolean).length;
if (filled && filled < 4) errs.push('fill in all four admob values, or leave all four empty to keep test ads');
if (id.admobAppId && !/^ca-app-pub-\d{16}~\d{10}$/.test(id.admobAppId)) errs.push('admobAppId has a ~ in it: ca-app-pub-0000000000000000~0000000000');
for (const u of units) if (id[u] && !/^ca-app-pub-\d{16}\/\d{10}$/.test(id[u])) errs.push(`${u} has a / in it: ca-app-pub-0000000000000000/0000000000`);
if (id.privacyUrl && !/^https:\/\/\S+$/.test(id.privacyUrl)) errs.push('privacyUrl must start with https://');
if (/['"\\]/.test(id.supportEmail + id.privacyUrl)) errs.push('remove quotes or backslashes from supportEmail and privacyUrl');
if (errs.length) { console.error('Nothing changed. Fix ids.json:\n- ' + errs.join('\n- ')); process.exit(1); }
const live = filled === 4, test = ['1712485313', '4411468910', '2934735716'].map(n => 'ca-app-pub-3940256099942544/' + n), [r, i, b] = live ? units.map(u => id[u]) : test;
edit('src/config.ts', [[/useTestAds: (true|false)/, `useTestAds: ${!live}`], [/rewarded: '[^']*'/, `rewarded: '${r}'`], [/interstitial: '[^']*'/, `interstitial: '${i}'`], [/banner: '[^']*'/, `banner: '${b}'`], [/supportEmail: '[^']*'/, `supportEmail: '${id.supportEmail}'`], [/privacyUrl: '[^']*'/, `privacyUrl: '${id.privacyUrl}'`]]);
edit('ios/App/App/Info.plist', [[/(<key>GADApplicationIdentifier<\/key>\s*<string>)[^<]*/, `$1${live ? id.admobAppId : 'ca-app-pub-3940256099942544~1458002511'}`]]);
edit('ios/App/App.xcodeproj/project.pbxproj', [[/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, `PRODUCT_BUNDLE_IDENTIFIER = ${id.bundleId};`]]);
edit('capacitor.config.json', [[/"appId": "[^"]*"/, `"appId": "${id.bundleId}"`]]);
console.log(`Bundle id   ${id.bundleId}${id.bundleId.startsWith('com.example') ? '   <- change before release' : ''}\nAds         ${live ? 'LIVE. Never tap your own ads: AdMob bans accounts for it.' : 'test ads (safe, earn nothing)'}\nPrivacy     ${id.privacyUrl || 'missing   <- Apple requires this'}\nNext: npm run ios`);
