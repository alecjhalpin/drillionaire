import { NativePurchases, PURCHASE_TYPE, type Transaction } from '@capgo/native-purchases';
import { PRODUCTS, type ProductId } from '../config.ts';
import { S } from '../state.ts';
import { isApp, writeSave } from './native.ts';
import { mockBuy } from './mock.ts';

const ids = Object.keys(PRODUCTS) as ProductId[], bySku = (sku: string) => ids.find(i => PRODUCTS[i].sku === sku);
export const prices: Partial<Record<ProductId, string>> = {};
export const hooks = { changed: () => {} };

function own(id: ProductId) {
  if (id === 'noads') S.noAds = true;
  if (id === 'pack') { S.pass = true; if (!S.drills.includes('gold')) S.drills.push('gold'); if (!S.packGems) { S.packGems = true; S.gems += PRODUCTS.pack.gems; } }
}
/** Gives the player what they bought, saves, and only then tells Apple the sale is finished.
 *  If the app dies in between, Apple hands the same transaction back at next launch and the id check stops a double grant. */
async function grant(t: Transaction) {
  const id = bySku(t.productIdentifier); if (!id) return;
  if (t.revocationDate) { if (id === 'noads') S.noAds = false; if (id === 'pack') S.pass = false; }
  else if (!PRODUCTS[id].consumable) own(id);
  else if (!S.tx.includes(t.transactionId)) { S.gems += PRODUCTS[id].gems * (t.quantity ?? 1); S.tx = [...S.tx.slice(-199), t.transactionId]; }
  await writeSave();
  await NativePurchases.finishTransaction({ transactionId: t.transactionId }).catch(() => {});
  hooks.changed();
}
async function syncOwned() {
  const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP, onlyCurrentEntitlements: true });
  for (const p of purchases) { const id = bySku(p.productIdentifier); if (id && !PRODUCTS[id].consumable && !p.revocationDate) own(id); }
  await writeSave(); hooks.changed();
}
async function loadPrices() {
  const { products } = await NativePurchases.getProducts({ productIdentifiers: ids.map(i => PRODUCTS[i].sku), productType: PURCHASE_TYPE.INAPP });
  for (const p of products) { const id = bySku(p.identifier); if (id) prices[id] = p.priceString; } hooks.changed();
}
export async function startStore() {
  if (!isApp) { for (const i of ids) prices[i] = PRODUCTS[i].price; return; }
  await NativePurchases.configure({ autoFinishTransactions: false }).catch(() => {});
  await NativePurchases.addListener('transactionUpdated', t => { void grant(t); }).catch(() => {});
  const pending = await NativePurchases.getUnfinishedTransactions().catch(() => ({ transactions: [] as Transaction[] }));
  for (const t of pending.transactions) await grant(t);
  await syncOwned().catch(() => {}); await loadPrices().catch(() => {});
}
/** 'ok', 'cancelled', 'pending' (Ask to Buy: the reward arrives later) or 'error'. */
export async function buy(id: ProductId, name: string): Promise<'ok' | 'cancelled' | 'pending' | 'error'> {
  const p = PRODUCTS[id];
  if (!isApp) { if (!(await mockBuy(name, p.price))) return 'cancelled'; if (p.consumable) S.gems += p.gems; else own(id); await writeSave(); hooks.changed(); return 'ok'; }
  try {
    if (!prices[id]) await loadPrices();
    await grant(await NativePurchases.purchaseProduct({ productIdentifier: p.sku, productType: PURCHASE_TYPE.INAPP, quantity: 1, isConsumable: p.consumable, autoAcknowledgePurchases: false })); return 'ok';
  } catch (e) { const m = String((e as Error)?.message ?? e).toLowerCase(); return m.includes('cancel') ? 'cancelled' : m.includes('pending') ? 'pending' : 'error'; }
}
/** Required by App Review: brings lifetime purchases back on a new phone. */
export async function restore(): Promise<boolean> {
  if (isApp) { await NativePurchases.restorePurchases(); await syncOwned(); }
  return S.noAds || S.pass;
}
