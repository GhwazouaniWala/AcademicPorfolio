// The loading screen (index.html #boot): shown while the fonts and the portrait load and the page sets itself up,
// at least long enough not to flash, never more than 2.5 s. The bar shows the real steps done.
export function boot() {
  const el = document.getElementById('boot'); if (!el) return;
  const t0 = performance.now(), img = document.querySelector('.rv-photo');
  const steps = [
    document.fonts ? document.fonts.ready : Promise.resolve(),
    img && !img.complete ? new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }) : Promise.resolve(),
    new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), // the first layout and paint are done
  ];
  let done = 0; const bar = el.firstElementChild.nextElementSibling;
  steps.forEach(p => p.then(() => { done++; bar.style.setProperty('--p', (.08 + .92 * done / steps.length).toFixed(2)); }));
  let gone = false;
  const lift = () => {
    if (gone) return; gone = true;
    el.classList.add('done'); dispatchEvent(new Event('booted'));
    setTimeout(() => el.remove(), 500);
  };
  Promise.all(steps).then(() => setTimeout(lift, Math.max(0, 450 - (performance.now() - t0)) + 150));
  setTimeout(lift, 2500);
}
