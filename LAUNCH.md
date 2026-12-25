# From here to earning

The game is finished and uses Google's test ads, which are safe to tap and pay nothing. These steps swap in your accounts.

## 1. Accounts (start today, approvals take days)
- **Apple Developer Program**, $99 a year: developer.apple.com/programs
- In App Store Connect, under Business, accept the **Paid Apps agreement** and add bank and tax details. Purchases do not work until this shows Active.
- Apply for Apple's **Small Business Program**. Apple then keeps 15% of purchases, down from 30%.
- **Google AdMob**, free: admob.google.com

## 2. Create the app and the ads
1. App Store Connect: new app, iPhone, with a bundle ID such as `com.yourname.drillionaire`. You can never change it later.
2. Create the five purchases listed in `store/listing.md`. The product IDs must match exactly.
3. AdMob: add an iOS app, then create three ad units: rewarded, interstitial, banner.
4. AdMob, Privacy & messaging: publish the European consent message. Without it you earn very little in Europe.

## 3. Privacy policy
Fill in `store/privacy-policy.html` and host it anywhere public. GitHub Pages is free.

## 4. Put your IDs in
Edit `ids.json`, then run `npm run setup`. It checks for typos and tells you whether you are on test or live ads.

Before launch, also paste Google's full SKAdNetwork list into `ios/App/App/Info.plist`. Search "AdMob iOS quick start" for the current list. It lets advertisers measure results, which raises what they pay.

## 5. Build it
**With a Mac:** install the latest Xcode and Node 24, then `npm install`, `npm run ios`, `npm run ios:open`. Pick your team under Signing, plug in an iPhone and press Run.

**Without a Mac:** GitHub's Macs do it. Every push compiles the app. To send it to TestFlight, add these repository secrets, then open Actions, ios, Run workflow and choose **testflight**:
- `APPLE_TEAM_ID`: developer.apple.com, Membership
- `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`: App Store Connect, Users and Access, Integrations. Create an Admin key and paste in the whole .p8 file.

Choose **play** instead to have a simulated iPhone play the game and watch a test ad. It takes about 35 minutes, and the screenshots are under Artifacts. These Macs are slow, so if it fails with "timed out", run it again.

Secrets are encrypted and stay hidden even while the repository is public. Never put the .p8 file in the repository itself.

**When you make the repository private:** public repositories get free build time, private ones get a monthly allowance, and Mac time uses it up much faster. Compiling is short. Use **play** sparingly.

## 6. Test on a real iPhone before you submit
Use TestFlight, where purchases are free.
- [ ] Buy No ads. Pop-ups and the banner stop, and stay gone after a restart.
- [ ] Delete the app, reinstall, tap Restore purchases. It comes back.
- [ ] Buy gems, and force-quit during a purchase. You end up with the right number of gems.
- [ ] Refuel video, multiplier video, and closing a video early.
- [ ] Sound returns after an ad. The game pauses when a call comes in.
- [ ] Airplane mode: the game plays, and ad buttons disappear.

**Never tap your own live ads.** AdMob closes accounts for it. Test with test ads.

## 7. Submit
Copy, icon and screenshots are in `store/`. Attach the purchases to the first version or Apple will not review them. For App Privacy answers, follow Google's "App Store data disclosure" page for AdMob.

**If Apple rejects it for a "non-public API"** and names `allowsInPlaceFiltering`: that comes from a helper package inside the AdMob plugin. The game never runs that code. Update `@capacitor-community/admob`, or say so in your reply to the reviewer.

**Age rating.** Do not choose the Kids category, and answer the AdMob audience question honestly. The cartoon look may appeal to children. If you market it to under-13s, US law (COPPA) bars personalised ads, which cuts income a lot. Get advice if you plan to go that way.

## What it could earn
Ads pay per thousand views. Published US iPhone figures vary a lot: roughly $13 to $30 for reward videos ([Playio's 2026 roundup](https://blog.playio.co/mobile-game-ecpm-benchmarks-2026)), and around $10 for pop-ups in one source. Other countries pay less.

Example: 1,000 daily US players, each watching 3 reward videos at $15 and seeing 2 pop-ups at $10, is about $65 a day before purchases. With 20 daily players it is about $1.30. **The number of players decides everything**, and new apps get almost none by default.

## Getting players
1. Post short vertical clips every day on TikTok, Reels and Shorts. Best moments: a near miss at the core, a rainbow relic, a TNT chain.
2. Soft launch in one smaller country, such as New Zealand or Canada, and watch AdMob and App Store Connect for two weeks.
3. Look at day-1 retention, the share of players who return the next day. As a rough rule of thumb, under 25% means fix the first five minutes before spending anything. Above 35% is worth testing paid ads.
4. Only scale paid ads when a player earns more than they cost.

## Tuning
Every price, ad timing and difficulty number is in `src/config.ts`. After a change, run `npm run sim`: a bot plays the game and reports how long each planet takes. Today a player who watches some ads needs about 25 minutes for Earth, and one who never does needs about 50.
