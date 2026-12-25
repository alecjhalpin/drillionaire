# Drillionaire

One-thumb digging game for iPhone. Steer, grab ore, sell, upgrade, go deeper, crack the core, fly to the next planet.

TypeScript and Canvas inside a Capacitor 9 iOS app. AdMob for ads, StoreKit 2 for purchases. No server. All art and sound is generated in code.

**Want to release it? Read [LAUNCH.md](LAUNCH.md).**

| Command | What it does |
|---|---|
| `npm run dev` | Play in a browser with stand-in ads and purchases |
| `npm run setup` | Apply your IDs from `ids.json` |
| `npm run ios` | Build and copy into the Xcode project |
| `npm run sim` | Simulated players dig through three planets and report the pacing |
| `npm run build:web && npm test` | Browser tests of the game, saves, ads and shop |
| `npm run test:native` | Tests the AdMob and StoreKit code against a fake iPhone bridge |
| `npm run art` | Re-render icon, splash and App Store screenshots |

Needs Node 24 or newer (older versions make npm silently install mismatched plugins). The tests and `art` also need Playwright: `npm i --no-save playwright && npx playwright install chromium`.

| File | Contents |
|---|---|
| `src/config.ts` | Balance, prices, ad timing, content lists |
| `src/run.ts` | The dig itself: terrain, steering, collisions. No drawing |
| `src/state.ts` | Save data, stats, quests |
| `src/render.ts`, `src/sprites.ts` | Drawing |
| `src/ui.ts` | Menus and HUD |
| `src/platform/` | `ads.ts` (AdMob), `store.ts` (purchases), `native.ts` (saves, haptics, reminders), `mock.ts` (web stand-ins) |
| `ios/PlayTest/` | Plays the app on a simulated iPhone, real Google test ad included. Start it from Actions, ios, Run workflow, play |
