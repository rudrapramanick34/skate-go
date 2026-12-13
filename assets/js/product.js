/**
 * SKATE GO - Product page
 * Loads one product by ?slug= (or ?id=), with swipe gallery, zoom, options,
 * sticky buy bar, description, specs, delivery and returns, related products.
 */
(async function () {
  const { $, $$, esc, icon, money } = window.SG;
  const root = $('#pdp-main-content');
  const q = new URLSearchParams(location.search), slug = q.get('slug'), id = q.get('id');

  if (!SG.from) root.innerHTML = `<div class="pdp"><div class="card skel"><span class="ph"></span></div><div class="skel"><i style="height:26px"></i><i style="height:26px"></i><i></i></div></div>`;

  let all = [], p = null, failed = false;
  try { all = await SG.products(); p = all.find(x => (slug && x.slug === slug)) || all.find(x => id && x.id === id) || null; } catch (e) { failed = true; }
  if (!p && slug && !failed) { const r = await window.dbService.getProductBySlug(slug); if (r.success) p = r.data; }

  // Let the photo finish gliding in before the page is filled
  if (SG.arrived) await Promise.race([SG.arrived, new Promise(r => setTimeout(r, 700))]);

  if (!p) {
    document.title = 'Product not found | Skate Go';
    root.innerHTML = failed ? SG.failHTML : `<div class="empty">${icon('box')}<h2>Product not found</h2><p>The gear you are looking for does not exist or has been removed.</p><a class="btn btn-red" href="shop.html">Shop all gear${icon('arrow')}</a></div>`;
    $('#related').hidden = true;
    return;
  }

  const imgs = SG.images(p), stock = SG.stock(p), off = SG.off(p), pack = SG.pack(p), name = SG.name(p), cat = p.categories;
  let qty = 1;
  SG.markSeen(p.id);
  const glows = SG.isLed(p) && SG.list(p.colors).some(SG.led);
  document.title = p.seo_title || `${p.title} | Skate Go`;
  $('meta[name="description"]').content = p.seo_description || p.short_description || (p.description || '').replace(/\s+/g, ' ').slice(0, 155);

  /* Descriptions are typed by hand in the admin panel with mixed bullets (*, ^, •, -)
     and **bold**. Turn them into paragraphs and lists without changing the words. */
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  function describe(text) {
    const same = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    let out = '', items = [], bullets = false;
    const flush = () => { if (items.length) out += `<ul class="ticks">${items.map(i => `<li>${icon('check')}<span>${inline(i)}</span></li>`).join('')}</ul>`; items = []; };
    (text || '').split(/\n+/).map(s => s.trim()).filter(Boolean).forEach(l => {
      if (same(l) === same(p.title)) return; // repeats the heading
      const mark = /^(?:[*^•-]\s+)(.+)/.exec(l);
      if (/^\**features:?\**$/i.test(l)) { flush(); bullets = true; out += '<p><b>Features</b></p>'; }
      else if (mark) items.push(mark[1]);
      else if (bullets) items.push(l);
      else { flush(); out += `<p>${inline(l)}</p>`; }
    });
    flush();
    return out;
  }
  const about = (p.short_description ? `<p>${inline(p.short_description)}</p>` : '') + describe(p.description);
  const spec = [['Category', cat?.name], ['Brand', p.brand], ['Pack', pack ? `${pack} pieces` : ''], ['Weight', p.weight], ['Sizes', SG.list(p.sizes).join(', ')], ['Colours', SG.list(p.colors).join(', ')]].filter(r => r[1]);

  const badge = !stock ? '<span class="pill no">Out of stock</span>' : SG.isLow(p) ? `<span class="pill low">Only ${stock} left</span>` : `<span class="pill ok">${icon('check')}In stock</span>`;
  const back = SG.wa(`Hi Skate Go, please tell me when this is back in stock: ${p.title}`);
  const actions = stock ? `<button class="btn btn-redline" data-buy>Buy now</button><button class="btn btn-red" data-cart>${icon('cart')}Add to cart</button>`
    : `<a class="btn btn-wa one" href="${back}" target="_blank" rel="noopener">${icon('wa')}Ask when it is back</a>`;

  root.innerHTML = `<div class="pdp">
    <div class="gal">
      <div class="gal-track" tabindex="0" aria-label="Product photos">${imgs.map((s, i) => `<button class="ph" data-zoom="${i}" aria-label="Zoom photo ${i + 1}">${SG.img(s, { alt: `${name}, photo ${i + 1}`, sizes: '(min-width:960px) 600px, 100vw', eager: !i })}</button>`).join('')}</div>
      ${SG.saveBtn(p.id)}<button class="share" id="share" aria-label="Share this product">${icon('share')}</button>
      ${imgs.length > 1 ? `<div style="position:relative"><span class="gal-n" style="bottom:10px"></span></div><div class="thumbs">${imgs.map((s, i) => `<button data-go="${i}" aria-label="Show photo ${i + 1}" aria-current="${!i}"><span class="ph">${SG.img(s, { sizes: '80px' })}</span></button>`).join('')}</div>` : ''}
    </div>
    <div>
      ${cat ? `<a class="crumb" href="shop.html?category=${encodeURIComponent(cat.slug)}">${esc(cat.name)}</a>` : ''}
      <h1>${esc(name)}</h1>
      <div class="now"><span class="price">${money(p.price)}</span>${off ? `<s class="was">${money(p.original_price)}</s><span class="pill no">${off}% off</span>` : ''}${pack ? `<span class="muted">Pack of ${pack}</span>` : ''}</div>
      <div style="margin-top:10px">${badge}</div>
      ${SG.optionsHTML(p, 'pdp')}
      ${glows ? `<div class="glow"><div class="wheel" id="pdp-wheel" role="button" tabindex="0" aria-label="LED wheel preview. Spin it to light it up."><div class="w-disc">${SG.wheelImgs(SG.list(p.colors)[0])}</div></div><div><b id="glow-name"></b><p>Flick the wheel. The faster it spins, the brighter it glows.</p></div></div>` : ''}
      ${stock ? `<fieldset class="opt"><legend>Quantity</legend>${SG.qtyHTML(1, stock, 'id="pdp-qty"')}</fieldset>` : ''}
      <div class="buyrow">${actions}</div>
      <div id="pdp-ship" class="opt"></div>
      <div id="pdp-with"></div>
      <div style="margin-top:20px">
        ${about ? `<details class="fold" open><summary>About this product${icon('plus')}</summary><div class="prose">${about}</div></details>` : ''}
        ${spec.length ? `<details class="fold"${about ? '' : ' open'}><summary>Specifications${icon('plus')}</summary><div><table class="specs">${spec.map(r => `<tr><th scope="row">${r[0]}</th><td>${esc(r[1])}</td></tr>`).join('')}</table></div></details>` : ''}
        <details class="fold"><summary>Delivery and payment${icon('plus')}</summary><div class="prose"><p>Free delivery on orders above ₹1,000, anywhere in India. Verified orders are packed within 24 business hours and arrive in 7 to 10 business days.</p><p>You pay by UPI. We send the official QR code on WhatsApp after you place the order. Cash on delivery needs a 60% advance by UPI.</p><a class="link" href="legal/shipping-policy.html">Shipping policy${icon('arrow')}</a></div></details>
        <details class="fold"><summary>Returns${icon('plus')}</summary><div class="prose"><p>Tell us within 5 days of delivery. Record one continuous, unedited unboxing video that shows the sealed parcel, the shipping label and the problem. We cannot accept a return without it.</p><a class="link" href="legal/refund-policy.html">Refund and return policy${icon('arrow')}</a></div></details>
      </div>
      <a class="btn btn-line btn-full ask" href="${SG.wa(`Hi Skate Go, I have a question about: ${p.title}`)}" target="_blank" rel="noopener">${icon('wa')}Ask about this product</a>
    </div></div>`;

  document.body.classList.add('has-buybar');
  document.body.insertAdjacentHTML('beforeend', `<div class="buybar">${actions}</div>`);

  // The first photo is already on the phone in card size: show that until the sharp one is ready
  if (SG.from && SG.from.id === p.id) {
    const first = $('.gal-track .ph'), bg = first.style;
    first.classList.toggle('night', SG.from.night);
    bg.background = `${SG.from.night ? '#050404' : 'var(--tile)'} url("${SG.from.src}") center / ${SG.from.night ? 'cover' : 'contain'} no-repeat`;
    if (!SG.from.night) bg.backgroundBlendMode = 'multiply';
    $('img', first).addEventListener('load', () => setTimeout(() => { bg.background = bg.backgroundBlendMode = ''; }, 500));
  }

  /* ---------- LED preview in the chosen colour ---------- */
  if (glows) {
    const w = SG.wheel($('#pdp-wheel'), { glow: $('.glow') });
    const show = () => { const c = SG.picked(root).selectedColor; $('#glow-name').textContent = `${c} light`; w.colour(c); };
    show();
    $$('[data-opt="color"]', root).forEach(i => i.addEventListener('change', show));
    SG.preloadWheels();
  }

  /* ---------- Matching gear, sold together ---------- */
  const pair = stock ? SG.goesWith([p], all) : null;
  if (pair && !/cone/.test(pair.product.categories?.slug || '')) {
    const o = pair.product, simple = SG.list(o.colors).length < 2 && SG.list(o.sizes).length < 2;
    $('#pdp-with').innerHTML = `<div class="pair"><b>${esc(pair.why)}</b><div class="pair-r"><a class="ph" href="${SG.link(o)}" tabindex="-1" aria-hidden="true">${SG.img(SG.images(o)[0], { sizes: '64px' })}</a><a href="${SG.link(o)}">${esc(SG.name(o))}<small>Pack of ${SG.pack(o)}, ${money(o.price)}</small></a></div>
      ${simple ? `<button class="btn btn-line btn-full" id="add-both">${icon('plus')}Add both for ${money(p.price + o.price)}</button>` : `<a class="btn btn-line btn-full" href="${SG.link(o)}">See these${icon('arrow')}</a>`}</div>`;
    $('#add-both')?.addEventListener('click', () => { SG.addToCart(p, SG.picked(root), 1); SG.addToCart(o); window.openCartDrawer(); });
  }

  /* ---------- Product details for Google ---------- */
  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Product', name: p.title, image: imgs.filter(s => /^https/.test(s)), description: $('meta[name="description"]').content,
    brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined, category: cat?.name,
    offers: { '@type': 'Offer', price: p.price, priceCurrency: 'INR', availability: `https://schema.org/${stock ? 'InStock' : 'OutOfStock'}`, url: `https://www.skatego.in/product.html?slug=${encodeURIComponent(p.slug)}` }
  });
  document.head.append(ld);

  /* ---------- Gallery ---------- */
  const track = $('.gal-track'), n = $('.gal-n'), thumbs = $$('[data-go]');
  let idx = 0;
  const mark = i => {
    idx = i;
    if (n) n.textContent = `${i + 1} / ${imgs.length}`;
    thumbs.forEach((t, j) => t.setAttribute('aria-current', j === i));
    const t = thumbs[i];
    if (t) t.parentElement.scrollTo({ left: t.offsetLeft - t.parentElement.clientWidth / 2 + t.offsetWidth / 2, behavior: 'smooth' });
  };
  mark(0);
  track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / track.clientWidth); if (i !== idx) mark(i); }, { passive: true });
  thumbs.forEach(t => t.addEventListener('click', () => track.scrollTo({ left: t.dataset.go * track.clientWidth, behavior: SG.reduced ? 'auto' : 'smooth' })));

  $$('[data-zoom]').forEach(b => b.addEventListener('click', () => {
    document.body.insertAdjacentHTML('beforeend', `<dialog class="zoom" aria-label="Photo zoom"><button class="ibtn" aria-label="Close photo">${icon('close')}</button><div class="ph">${SG.img(imgs[b.dataset.zoom], { alt: name, sizes: '200vw', eager: true })}</div></dialog>`);
    const d = $('.zoom');
    $('.ibtn', d).onclick = () => d.close();
    d.onclose = () => d.remove();
    $('img', d).onclick = () => { d.classList.toggle('in'); d.scrollTo(d.scrollWidth / 2 - d.clientWidth / 2, d.scrollHeight / 2 - d.clientHeight / 2); };
    d.showModal();
  }));

  $('#share').onclick = async () => {
    const data = { title: `${name} | Skate Go`, url: location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); SG.toast('Link copied.'); }
    } catch (e) { /* closed the share menu */ }
  };

  /* ---------- Buying ---------- */
  const free = window.cartStore.getFreeShippingProgress().threshold;
  const ship = () => {
    const inCart = window.cartStore.getCartState().subtotal || 0, total = inCart + p.price * qty;
    $('#pdp-ship').innerHTML = !stock ? '' : SG.shipHTML({ isUnlocked: total >= free, remaining: free - total, percentage: Math.min(100, total / free * 100) })
      .replace('<b>Free shipping unlocked</b> across India', '<b>Free shipping</b> on this order, across India');
  };
  ship();
  $('#pdp-qty')?.addEventListener('click', e => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    qty = Math.max(1, Math.min(stock, qty + Number(b.dataset.q)));
    $('output', e.currentTarget).textContent = qty;
    $('[data-q="1"]', e.currentTarget).disabled = qty >= stock;
    ship();
  });
  document.addEventListener('click', e => {
    const cart = e.target.closest('[data-cart]'), buy = e.target.closest('[data-buy]');
    if (!cart && !buy) return;
    SG.addToCart(p, SG.picked(root), qty);
    if (buy) location.href = 'checkout.html';
    else SG.fly($$('.gal-track img')[idx]).then(window.openCartDrawer);
  });

  /* ---------- Related ---------- */
  const others = SG.rank(all.filter(x => x.id !== p.id));
  const rel = [...others.filter(x => x.category_id === p.category_id), ...others.filter(x => x.category_id !== p.category_id)].slice(0, 4);
  $('#related').hidden = !rel.length;
  $('#related-products-grid').innerHTML = rel.map(SG.card).join('');
})();
