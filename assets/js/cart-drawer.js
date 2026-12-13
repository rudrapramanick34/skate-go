/**
 * SKATE GO - Cart drawer
 * Bottom sheet on phones, side panel on larger screens. Reads everything from cartStore.
 */
(function () {
  const { $, $$, esc, money, icon } = window.SG;
  const href = i => `${SG.base}product.html?slug=${encodeURIComponent(i.slug || '')}&id=${encodeURIComponent(i.id)}`;

  // Shared by the drawer and the cart page
  SG.lineHTML = i => `<article class="line" data-key="${esc(i.itemKey)}">
    <a class="ph" href="${href(i)}" tabindex="-1" aria-hidden="true">${SG.img(i.image, { sizes: '84px' })}</a>
    <div>
      <div class="line-t"><a href="${href(i)}">${esc(SG.name(i))}</a><button class="ibtn" data-drop aria-label="Remove ${esc(SG.name(i))}">${icon('trash')}</button></div>
      <small>${[SG.pack(i) && `Pack of ${SG.pack(i)}`, i.selectedColor, SG.pack(i) && /^\d+ ?(pic|pc|piece)/i.test(i.selectedSize || '') ? '' : i.selectedSize].filter(Boolean).map(esc).join(', ')}</small>
      <div class="line-b">${SG.qtyHTML(i.quantity, i.stock_quantity || 99, 'data-line-qty')}<span class="price">${money(i.price * i.quantity)}</span></div>
    </div></article>`;

  SG.shipHTML = p => `<div class="ship${p.isUnlocked ? ' free' : ''}"><p>${icon('truck')}<span>${p.isUnlocked ? '<b>Free shipping unlocked</b> across India' : `Add <b>${money(p.remaining)}</b> more for free shipping`}</span></p><div class="bar"><i style="transform:scaleX(${p.percentage / 100})"></i></div></div>`;

  SG.emptyCartHTML = `<div class="empty">${icon('cart')}<h3>Your cart is empty</h3><p>Add wheels, bearings, frames or cones and they will show up here.</p><a class="btn btn-red" href="${SG.base}shop.html">Shop all gear${icon('arrow')}</a></div>`;

  document.body.insertAdjacentHTML('beforeend', `<dialog class="sheet" id="cart-drawer" aria-labelledby="cart-drawer-title">
    <div class="sheet-head"><h2 id="cart-drawer-title">Your cart</h2><button class="ibtn" data-close aria-label="Close cart">${icon('close')}</button></div>
    <div class="sheet-body"></div><div class="sheet-foot"></div></dialog>`);
  const drawer = $('#cart-drawer'), body = $('.sheet-body', drawer), foot = $('.sheet-foot', drawer);

  const COLOURS = ['#FF2828', '#1482FF', '#28DC5A', '#F032E6', '#FFCD28'];
  let wasFree = window.cartStore.getFreeShippingProgress().isUnlocked;
  let party = false;
  function celebrate() {
    if (!party) return;
    party = false;
    $('.ship', body)?.insertAdjacentHTML('beforeend', `<span class="burst" aria-hidden="true">${[...COLOURS, ...COLOURS].map((c, i) => `<i style="--c:${c};--a:${i * 36}deg"></i>`).join('')}</span>`);
  }
  function render() {
    const s = window.cartStore.getCartState();
    $$('.cart-count-badge').forEach(b => { b.textContent = s.itemCount; b.hidden = !s.itemCount; });
    $('#cart-drawer-title').textContent = s.itemCount ? `Your cart (${s.itemCount})` : 'Your cart';
    const top = body.scrollTop;
    body.innerHTML = s.items.length ? SG.shipHTML(s.shippingProgress) + s.items.map(SG.lineHTML).join('') : SG.emptyCartHTML;
    if (s.items.length) body.insertAdjacentHTML('beforeend', '<div id="cart-with"></div>');
    suggest(s.items);
    const free = s.items.length > 0 && s.shippingProgress.isUnlocked;
    if (free && !wasFree) party = true; // just crossed the free shipping line
    if (!free) party = false;
    if (drawer.open) celebrate();
    wasFree = free;
    body.scrollTop = top;
    foot.hidden = !s.items.length;
    foot.innerHTML = `<div class="sum"><div><span>Shipping</span><span>${s.shippingFee ? money(s.shippingFee) : 'Free'}</span></div><div class="tot"><span>Total</span><span>${money(s.total)}</span></div></div>
      <a class="btn btn-red btn-full" href="${SG.base}checkout.html" style="margin-top:12px">Checkout${icon('arrow')}</a>
      <a class="link" href="${SG.base}cart.html" style="justify-content:center;width:100%;margin-bottom:-10px">View full cart</a>`;
  }

  // One useful extra, like the matching bearings for the wheels in the cart
  async function suggest(items) {
    if (!items.length || !window.dbService) return;
    let all;
    try { all = await SG.products(); } catch (e) { return; }
    const hit = SG.goesWith(items, all), box = $('#cart-with');
    if (!hit || !box) return;
    const p = hit.product;
    box.innerHTML = `<div class="with"><a class="ph" href="${SG.link(p)}" tabindex="-1" aria-hidden="true">${SG.img(SG.images(p)[0], { sizes: '64px' })}</a><div><small>${esc(hit.why)}</small><a href="${SG.link(p)}"><b>${esc(SG.name(p))}</b></a><span class="price">${money(p.price)}</span></div><button class="add" data-add="${esc(p.id)}" aria-label="Add ${esc(SG.name(p))} to cart">${icon('plus')}</button></div>`;
  }

  // Quantity and remove buttons, wherever a cart line is shown
  document.addEventListener('click', e => {
    const line = e.target.closest?.('.line[data-key]');
    if (!line) return;
    const key = line.dataset.key, item = window.cartStore.items.find(i => i.itemKey === key);
    if (!item) return;
    const q = e.target.closest('[data-line-qty] [data-q]');
    if (q) window.cartStore.updateQuantity(key, item.quantity + Number(q.dataset.q));
    else if (e.target.closest('[data-drop]')) window.cartStore.removeItem(key);
  });

  window.openCartDrawer = () => { if (!drawer.open) { render(); drawer.showModal(); celebrate(); } };
  window.closeCartDrawer = () => SG.closeSheet(drawer);
  document.addEventListener('click', e => {
    const t = e.target.closest?.('[data-action="open-cart"]');
    if (!t || SG.page === 'cart') return; // on the cart page the plain link is enough
    e.preventDefault();
    window.openCartDrawer();
  });

  window.addEventListener('skate_go_cart_updated', render);
  // Coming back with the browser's back button: pick up changes made on other pages
  window.addEventListener('pageshow', e => {
    if (e.persisted) { window.cartStore.items = window.cartStore.loadCart(); window.cartStore.dispatchUpdate(); }
  });
  render();
  // The checkout page does its own, always fresh, check
  if (SG.page !== 'checkout') SG.syncCart(SG.page === 'cart').then(n => { if (n.length) SG.toast(n.join(' ')); });
})();
