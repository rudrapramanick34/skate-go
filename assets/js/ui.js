/**
 * SKATE GO - Shared storefront UI
 * Product data access, image loading, product cards, option picker, sheets,
 * saved gear, theme, ripple and scroll reveal. Used by every customer page.
 */
(function () {
  const SG = window.SG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  SG.$ = $; SG.$$ = $$; SG.local = local;
  SG.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  SG.money = n => '₹' + (Number(n) || 0).toLocaleString('en-IN');
  SG.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = SG.esc;

  /* ---------- Product helpers ---------- */
  const list = v => (Array.isArray(v) ? v.filter(Boolean) : []);
  SG.list = list;
  SG.stock = p => Math.max(0, (p.stock_quantity || 0) - (p.reserved_stock || 0));
  SG.isLow = p => SG.stock(p) > 0 && SG.stock(p) <= (p.low_stock_threshold || 5);
  // Products saved without a photo show a neutral picture instead of a broken one
  const NO_PHOTO = '/assets/images/placeholder-gear.jpg';
  SG.images = p => {
    const a = list(p.images).map(s => (s.endsWith('placeholder-gear.jpg') ? NO_PHOTO : s));
    return a.length ? [...new Set(a)] : [p.image || NO_PHOTO];
  };
  SG.link = p => `${SG.base}product.html?slug=${encodeURIComponent(p.slug || '')}&id=${encodeURIComponent(p.id)}`;
  SG.off = p => (p.original_price > p.price ? Math.round((p.original_price - p.price) / p.original_price * 100) : 0);

  // "Pack Of 8 piecs" is pulled out of long titles for display only.
  // Cart, orders and WhatsApp always use the full title from the database.
  const PACK = /\(?\s*pack\s+of\s+(\d+)\s*(?:piecs|pieces|pcs)?\.?\s*\)?\.?/i;
  SG.pack = p => Number((PACK.exec(p.title || '') || [])[1]) || 0;
  SG.name = p => (p.title || '').replace(PACK, ' ').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();

  // "900 gm." -> 900, "2.3 kg." -> 2300
  SG.grams = p => {
    const m = /([\d.]+)\s*(kg|g)/i.exec(p.weight || '');
    return m ? Math.round(parseFloat(m[1]) * (m[2].toLowerCase() === 'kg' ? 1000 : 1)) || 0 : 0;
  };
  SG.weight = g => (g >= 1000 ? `${+(g / 1000).toFixed(2)} kg` : `${g} g`);

  /* ---------- Data (kept for 20 seconds so moving between pages is instant) ---------- */
  const TTL = 20000;
  // Pull to refresh or the reload button always asks the database again
  if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    try { ['sg_products', 'sg_categories'].forEach(k => sessionStorage.removeItem(k)); } catch (e) { /* storage blocked */ }
  }
  async function cached(key, load, fresh) {
    try {
      const hit = JSON.parse(sessionStorage.getItem(key));
      if (!fresh && hit && Date.now() - hit.t < TTL) return hit.d;
    } catch (e) { /* storage unavailable: just load */ }
    const res = await load();
    if (!res.success) throw new Error(res.error || 'Could not load products');
    try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: res.data })); } catch (e) { /* full or blocked */ }
    return res.data;
  }
  const known = new Map();
  SG.products = async fresh => {
    const all = await cached('sg_products', () => window.dbService.getProducts({ limit: 1000 }), fresh);
    all.forEach(p => known.set(p.id, p));
    return all;
  };
  SG.categories = () => cached('sg_categories', () => window.dbService.getCategories({ includeHidden: false }));
  /* The cart lives on the customer's phone, so its prices can be days old.
     This brings every line up to date with what the admin panel says now.
     Returns a list of changes to tell the customer about (empty if none). */
  SG.syncCart = async fresh => {
    const store = window.cartStore;
    if (!store?.items.length || !window.dbService) return [];
    let all;
    try { all = await SG.products(fresh); } catch (e) { return []; } // offline: leave the cart alone
    const notes = [], before = JSON.stringify(store.items);
    const gone = (v, options) => v && options.length && !options.includes(v);
    store.items = store.items.filter(i => {
      const p = all.find(x => x.id === i.id), name = SG.name(i);
      if (!p || !SG.stock(p)) { notes.push(`${name} is sold out and was removed.`); return false; }
      if (gone(i.selectedColor, list(p.colors)) || gone(i.selectedSize, list(p.sizes))) {
        notes.push(`${name} in ${[i.selectedColor, i.selectedSize].filter(Boolean).join(', ')} is no longer available and was removed.`);
        return false;
      }
      if (Number(p.price) !== i.price) notes.push(`${name} is now ${SG.money(p.price)}.`);
      if (i.quantity > SG.stock(p)) notes.push(`Only ${SG.stock(p)} left of ${name}.`);
      Object.assign(i, { title: p.title, slug: p.slug, price: Number(p.price), image: SG.images(p)[0], weight: SG.grams(p), stock_quantity: SG.stock(p), quantity: Math.min(i.quantity, SG.stock(p)) });
      return true;
    });
    if (JSON.stringify(store.items) !== before) store.saveCart();
    return notes;
  };

  // In stock first, then featured, keeping the newest-first order inside each group
  SG.rank = a => [...a].sort((x, y) => (SG.stock(y) > 0) - (SG.stock(x) > 0) || !!y.is_featured - !!x.is_featured);
  SG.failHTML = `<div class="empty" style="grid-column:1/-1">${SG.icon('info')}<h3>Products could not load</h3><p>Check your connection and try again.</p><button class="btn btn-line" onclick="location.reload()">Try again</button></div>`;

  /* ---------- Images ----------
     Product photos are 1-2 MB PNGs. On Vercel they are resized and converted to
     WebP/AVIF on the fly (see vercel.json). Anywhere else, or if that fails,
     the original photo is used. */
  const WIDTHS = [160, 320, 480, 640, 960, 1280];
  const opt = (src, w) => `/_vercel/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;
  SG.img = (src, { alt = '', sizes = '50vw', eager = false } = {}) => {
    if (!src) return '';
    const s = esc(src);
    const can = !local && /^https:\/\/[a-z]+\.supabase\.co\//.test(src);
    const set = can ? `src="${esc(opt(src, 640))}" srcset="${WIDTHS.map(w => `${esc(opt(src, w))} ${w}w`).join(', ')}"` : `src="${s}"`;
    return `<img data-photo data-src="${s}" crossorigin="anonymous" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" sizes="${sizes}" ${set}>`;
  };
  // Photos shot on black fill their tile instead of being blended into it
  const probe = document.createElement('canvas');
  probe.width = probe.height = 8;
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  function tone(img) {
    try {
      ctx.clearRect(0, 0, 8, 8);
      ctx.drawImage(img, 0, 0, 8, 8);
      const d = ctx.getImageData(0, 0, 8, 8).data;
      const lum = i => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
      const corners = [0, 7, 56, 63].map(lum).sort((a, b) => a - b);
      if (corners[2] < 95) img.closest('.ph')?.classList.add('night');
    } catch (e) { /* unreadable pixels: keep the default tile */ }
    img.classList.add('ok');
  }
  document.addEventListener('load', e => { if (e.target.matches?.('img[data-photo]')) tone(e.target); }, true);
  document.addEventListener('error', e => {
    const img = e.target;
    if (!img.matches?.('img[data-photo]')) return;
    const n = Number(img.dataset.retry || 0);
    if (n > 1) return;
    img.dataset.retry = n + 1;
    img.removeAttribute(n ? 'crossorigin' : 'srcset');
    img.src = img.dataset.src;
  }, true);

  /* ---------- Saved gear ---------- */
  const SAVE_KEY = 'skate_go_saved';
  SG.saved = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch (e) { return []; } };
  SG.saveBtn = id => `<button class="save" data-save="${esc(id)}" aria-pressed="${SG.saved().includes(id)}" aria-label="Save for later">${SG.icon('heart')}</button>`;
  function toggleSave(btn) {
    const id = btn.dataset.save, now = SG.saved(), on = !now.includes(id);
    localStorage.setItem(SAVE_KEY, JSON.stringify(on ? [...now, id] : now.filter(x => x !== id)));
    $$(`[data-save="${CSS.escape(id)}"]`).forEach(b => b.setAttribute('aria-pressed', on));
    SG.toast(on ? 'Saved. Find it in Menu, Saved gear.' : 'Removed from saved gear.');
    window.dispatchEvent(new Event('sg_saved'));
  }

  /* ---------- Product card ---------- */
  SG.card = p => {
    known.set(p.id, p);
    const s = SG.stock(p), off = SG.off(p), pack = SG.pack(p);
    const tag = !s ? '<span class="tag out">Out of stock</span>'
      : SG.isLow(p) ? `<span class="tag low">Only ${s} left</span>`
      : off ? `<span class="tag">-${off}%</span>` : '';
    return `<article class="card${s ? '' : ' sold'}">
      <a class="ph" href="${SG.link(p)}" tabindex="-1" aria-hidden="true">${SG.img(SG.images(p)[0], { sizes: '(min-width:960px) 280px, (min-width:700px) 33vw, 48vw' })}</a>
      ${tag}${SG.saveBtn(p.id)}
      <div class="in">
        <h3><a href="${SG.link(p)}">${esc(SG.name(p))}</a></h3>
        <p class="meta">${pack ? `Pack of ${pack}` : esc(p.categories?.name || '')}</p>
        <div class="buy"><span><span class="price">${SG.money(p.price)}</span>${off ? `<s class="was">${SG.money(p.original_price)}</s>` : ''}</span>
        ${s ? `<button class="add" data-add="${esc(p.id)}" aria-label="Add ${esc(SG.name(p))} to cart">${SG.icon('plus')}</button>` : ''}</div>
      </div></article>`;
  };
  SG.skeleton = n => Array(n).fill('<div class="card skel" aria-hidden="true"><span class="ph"></span><i></i><i></i></div>').join('');

  /* ---------- Options (colour, size) ---------- */
  const SW = { red: '#E0262B', green: '#1FA64A', pink: '#F0409B', white: '#FFFFFF', blue: '#1F6FE5', yellow: '#F6C915', orange: '#F5821F', black: '#1A1A1A', silver: '#C3C7CC', violet: '#7B3FE4', purple: '#7B3FE4', grey: '#8A8A8A', gray: '#8A8A8A', gold: '#C9A13B' };
  const swatch = c => {
    const k = c.toLowerCase();
    if (/multi/.test(k)) return 'conic-gradient(#E0262B,#F6C915,#1FA64A,#1F6FE5,#F0409B,#E0262B)';
    return SW[Object.keys(SW).find(n => k.includes(n))];
  };
  SG.optionsHTML = (p, uid) => {
    const group = (label, name, items) => !items.length ? '' : `<fieldset class="opt"><legend>${label}: <b data-echo>${esc(items[0])}</b></legend><div class="opts">${
      items.map((v, i) => `<label><input type="radio" name="${uid}-${name}" data-opt="${name}" value="${esc(v)}"${i ? '' : ' checked'}><span>${name === 'color' && swatch(v) ? `<i style="--sw:${swatch(v)}"></i>` : ''}${esc(v)}</span></label>`).join('')}</div></fieldset>`;
    return group('Colour', 'color', list(p.colors)) + group('Size', 'size', list(p.sizes));
  };
  document.addEventListener('change', e => {
    if (e.target.dataset?.opt) $('[data-echo]', e.target.closest('fieldset')).textContent = e.target.value;
  });
  SG.picked = root => ({
    selectedColor: $('[data-opt="color"]:checked', root)?.value || null,
    selectedSize: $('[data-opt="size"]:checked', root)?.value || null
  });
  SG.qtyHTML = (n, max, attr = '') => `<div class="qty" ${attr}><button type="button" data-q="-1" aria-label="Decrease quantity">${SG.icon('minus')}</button><output>${n}</output><button type="button" data-q="1" aria-label="Increase quantity"${n >= max ? ' disabled' : ''}>${SG.icon('plus')}</button></div>`;

  SG.addToCart = (p, choice = {}, quantity = 1) => {
    window.cartStore.addItem({
      id: p.id, title: p.title, slug: p.slug, price: p.price,
      image: SG.images(p)[0] || '', weight: SG.grams(p),
      stock_quantity: SG.stock(p), quantity,
      selectedColor: choice.selectedColor ?? list(p.colors)[0] ?? null,
      selectedSize: choice.selectedSize ?? list(p.sizes)[0] ?? null
    });
    $$('.cart-count-badge').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
  };

  function quickAdd(btn) {
    const p = known.get(btn.dataset.add);
    if (!p) return;
    if (list(p.colors).length > 1 || list(p.sizes).length > 1) return pickSheet(p);
    SG.addToCart(p);
    btn.classList.add('done'); btn.innerHTML = SG.icon('check');
    setTimeout(() => { btn.classList.remove('done'); btn.innerHTML = SG.icon('plus'); }, 1400);
    window.openCartDrawer?.();
  }
  function pickSheet(p) {
    $('#pick-sheet')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<dialog class="sheet" id="pick-sheet" aria-labelledby="pick-title">
      <div class="sheet-head"><h2 id="pick-title">Choose options</h2><button class="ibtn" data-close aria-label="Close">${SG.icon('close')}</button></div>
      <div class="sheet-body"><div class="line" style="border:0;padding-top:4px"><span class="ph">${SG.img(SG.images(p)[0], { sizes: '84px', eager: true })}</span><div><b>${esc(SG.name(p))}</b><br><small>${SG.pack(p) ? `Pack of ${SG.pack(p)}` : ''}</small><div class="price">${SG.money(p.price)}</div></div></div>${SG.optionsHTML(p, 'pick')}</div>
      <div class="sheet-foot"><button class="btn btn-red btn-full" id="pick-add">${SG.icon('cart')}Add to cart</button></div></dialog>`);
    const d = $('#pick-sheet');
    $('#pick-add').onclick = () => { SG.addToCart(p, SG.picked(d)); d.close(); window.openCartDrawer?.(); };
    d.showModal();
  }

  /* ---------- Sheets, toast, theme ---------- */
  SG.closeSheet = d => {
    if (!d?.open) return;
    d.classList.add('bye');
    setTimeout(() => { d.classList.remove('bye'); d.close(); }, SG.reduced ? 0 : 190);
  };
  let toastTimer;
  SG.toast = msg => {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), Math.max(2600, msg.length * 70));
  };
  function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('skate_go_theme', next);
  }

  document.addEventListener('click', e => {
    const t = e.target;
    const hit = s => t.closest?.(s);
    let el;
    if ((el = hit('[data-save]'))) { e.preventDefault(); toggleSave(el); }
    else if ((el = hit('[data-add]'))) { e.preventDefault(); quickAdd(el); }
    else if (hit('[data-menu]')) $('#menu-sheet').showModal();
    else if (hit('[data-theme-toggle]')) toggleTheme();
    else if ((el = hit('[data-close]'))) SG.closeSheet(el.closest('dialog'));
    else if (t.tagName === 'DIALOG') SG.closeSheet(t); // tap on the backdrop
  });
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('.btn-red, .add');
    if (!b || b.disabled || SG.reduced) return;
    const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2, s = document.createElement('span');
    s.className = 'ripple';
    s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.append(s);
    s.addEventListener('animationend', () => s.remove());
  });

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver(es => es.forEach(x => {
    if (x.isIntersecting) { x.target.classList.add('in-view'); io.unobserve(x.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  SG.reveal = (root = document) => $$('[data-reveal]:not(.in-view)', root).forEach(el => io.observe(el));
  SG.reveal();

  const head = $('.head.over');
  if (head) {
    const f = () => head.classList.toggle('top', scrollY < 24);
    addEventListener('scroll', f, { passive: true }); f();
  }
})();
