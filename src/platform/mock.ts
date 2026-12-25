// Stand-ins for the web demo, clearly labelled. The iPhone app never reaches this file.
const fast = () => (window as unknown as { __fastAds?: boolean }).__fastAds;
function panel(html: string) { const d = document.createElement('div'); d.className = 'mock'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.innerHTML = html; document.getElementById('stage')!.append(d); return d; }

export const mockAd = (kind: 'rewarded' | 'interstitial') => new Promise<boolean>(done => {
  const d = panel(`<div class="mockad"><b>${kind === 'rewarded' ? 'Reward video' : 'Full-screen ad'}</b><p>A real ad plays here in the iPhone app. This is a stand-in.</p><div class="bar"><i></i></div><button class="btn yellow" disabled>Wait…</button></div>`);
  const b = d.querySelector('button')!, ms = fast() ? 50 : kind === 'rewarded' ? 2500 : 1500; (d.querySelector('i') as HTMLElement).style.transition = `width ${ms}ms linear`; requestAnimationFrame(() => requestAnimationFrame(() => { (d.querySelector('i') as HTMLElement).style.width = '100%'; }));
  setTimeout(() => { b.disabled = false; b.textContent = kind === 'rewarded' ? 'Collect reward' : 'Close'; b.focus(); }, ms);
  b.onclick = () => { d.remove(); done(true); };
});
export const mockBuy = (name: string, price: string) => new Promise<boolean>(done => {
  const d = panel(`<div class="mockad"><b>${name}</b><p>${price}. Demo only: no payment is taken here. The iPhone app opens Apple's own purchase sheet.</p><button class="btn green" id="mock-yes">Pretend to buy</button><button class="btn plain" id="mock-no">Cancel</button></div>`);
  (d.querySelector('#mock-yes') as HTMLElement).onclick = () => { d.remove(); done(true); }; (d.querySelector('#mock-no') as HTMLElement).onclick = () => { d.remove(); done(false); };
});
