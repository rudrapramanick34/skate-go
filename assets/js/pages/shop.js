/**
 * SKATE GO - Categories page
 * Category filter (?category=slug), saved gear (?saved=1) and sorting over live Supabase products.
 */
(async function () {
  const { $, $$, esc, icon } = window.SG;
  const grid = $('#catalog-products-grid'), chips = $('#category-filters'), sort = $('#sort-select'), count = $('#shop-count'), title = $('#shop-title'), sub = $('#shop-sub');
  const q = new URLSearchParams(location.search);
  let active = q.get('saved') ? 'saved' : (q.get('category') || 'all').toLowerCase();
  const heading = title.textContent, intro = sub.textContent;
  grid.innerHTML = SG.skeleton(6);

  let products = [], cats = [];
  try { [products, cats] = await Promise.all([SG.products(), SG.categories().catch(() => [])]); }
  catch (e) { grid.innerHTML = SG.failHTML; return; }
  if (!['all', 'saved'].includes(active) && !cats.some(c => c.slug.toLowerCase() === active)) active = 'all';

  chips.innerHTML = [['all', 'All gear'], ...cats.map(c => [c.slug.toLowerCase(), c.name]), ['saved', 'Saved']]
    .map(([s, n]) => {
      const c = cats.find(x => x.slug.toLowerCase() === s), src = c && SG.catImage(c, SG.rank(products.filter(p => p.category_id === c.id)));
      return `<button class="chip${src ? ' pic' : ''}" data-slug="${esc(s)}" aria-pressed="${s === active}">${s === 'saved' ? icon('heart') : src ? `<span class="ph">${SG.img(src, { sizes: '40px', eager: true })}</span>` : ''}${esc(n)}</button>`;
    }).join('');

  function render() {
    const cat = cats.find(c => c.slug.toLowerCase() === active), saved = SG.saved();
    let list = active === 'all' ? products : active === 'saved' ? products.filter(p => saved.includes(p.id)) : products.filter(p => p.categories?.slug?.toLowerCase() === active);
    list = SG.rank(list);
    if (sort.value === 'price-low') list.sort((a, b) => a.price - b.price);
    if (sort.value === 'price-high') list.sort((a, b) => b.price - a.price);

    title.textContent = cat ? cat.name : active === 'saved' ? 'Saved gear' : heading;
    sub.textContent = cat ? (cat.description || '') : active === 'saved' ? 'Products you marked with the heart, kept on this device.' : intro;
    sub.hidden = !sub.textContent;
    count.innerHTML = `<b>${list.length}</b> ${list.length === 1 ? 'product' : 'products'}`;
    grid.innerHTML = list.length ? list.map(SG.card).join('')
      : `<div class="empty" style="grid-column:1/-1">${icon(active === 'saved' ? 'heart' : 'box')}<h3>${active === 'saved' ? 'Nothing saved yet' : 'No items available in this category'}</h3><p>${active === 'saved' ? 'Tap the heart on any product to keep it here.' : 'Have a look at the rest of the gear.'}</p><button class="btn btn-line" data-slug="all">Show all gear</button></div>`;
    $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', c.dataset.slug === active));
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-slug]');
    if (!b) return;
    active = b.dataset.slug;
    history.replaceState(null, '', active === 'all' ? 'shop.html' : active === 'saved' ? 'shop.html?saved=1' : `shop.html?category=${encodeURIComponent(active)}`);
    render();
    const bar = $('.stick');
    if (scrollY > bar.offsetTop) scrollTo({ top: bar.offsetTop - 60, behavior: SG.reduced ? 'auto' : 'smooth' });
    $('.chip[aria-pressed="true"]', chips)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: SG.reduced ? 'auto' : 'smooth' });
  });
  sort.addEventListener('change', render);
  addEventListener('sg_saved', () => { if (active === 'saved') render(); });
  render();
  const on = $('.chip[aria-pressed="true"]', chips);
  if (on) chips.scrollLeft = on.offsetLeft - 60;
})();
