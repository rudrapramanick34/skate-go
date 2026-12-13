/**
 * SKATE GO - Search
 * Matches every word against title, description, category, brand, colours and sizes.
 * Filters (category, price) and sorting work on live Supabase products.
 */
(async function () {
  const { $, $$, esc, icon } = window.SG;
  const input = $('#global-search-input'), clear = $('#clear-search-btn'), grid = $('#search-results-grid'), count = $('#results-count');
  const sort = $('#sort-select'), min = $('#min-price-input'), max = $('#max-price-input'), badge = $('#active-filter-badge'), sheet = $('#filter-sheet');
  grid.innerHTML = SG.skeleton(4);
  input.value = new URLSearchParams(location.search).get('q') || '';

  let products = [], cats = [], logTimer;
  try { [products, cats] = await Promise.all([SG.products(), SG.categories().catch(() => [])]); }
  catch (e) { grid.innerHTML = SG.failHTML; return; }

  $('#category-filters').innerHTML = cats.map(c => `<label><input type="checkbox" value="${esc(c.id)}"><span>${esc(c.name)}</span></label>`).join('');

  const ALIAS = { led: 'led|light', light: 'led|light', lights: 'led|light', lighting: 'led|light', chassis: 'frame', cone: 'cone', slalom: 'slalom|cone' };
  const text = p => [p.title, p.description, p.categories?.name, p.brand, SG.list(p.colors).join(' '), SG.list(p.sizes).join(' ')].join(' ').toLowerCase().replace(/(\d)\s+mm/g, '$1mm');
  const match = (p, words) => words.every(w => {
    const hay = text(p);
    return (ALIAS[w] || (w.length > 3 ? w.replace(/s$/, '') : w)).split('|').some(v => hay.includes(v));
  });

  function run() {
    const q = input.value.trim(), words = q.toLowerCase().replace(/(\d)\s+mm/g, '$1mm').split(/\s+/).filter(Boolean);
    const picked = $$('#category-filters input:checked').map(i => i.value);
    const lo = min.value === '' ? 0 : Number(min.value), hi = max.value === '' ? Infinity : Number(max.value);
    let list = SG.rank(products.filter(p => match(p, words) && (!picked.length || picked.includes(p.category_id)) && p.price >= lo && p.price <= hi));
    if (sort.value === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sort.value === 'price-desc') list.sort((a, b) => b.price - a.price);
    if (sort.value === 'newest') list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    clear.hidden = !q;
    count.innerHTML = `<b>${list.length}</b> ${list.length === 1 ? 'result' : 'results'}`;
    $('#show-results').textContent = `Show ${list.length} ${list.length === 1 ? 'result' : 'results'}`;
    const used = picked.length + (min.value !== '') + (max.value !== '');
    badge.textContent = used ? `(${used})` : '';
    grid.innerHTML = list.length ? list.map(SG.card).join('')
      : `<div class="empty" style="grid-column:1/-1">${icon('search')}<h3>No matching gear</h3><p>Try a shorter word like "wheel" or "bearing", or ask us on WhatsApp if you need something specific.</p><button class="btn btn-line" id="reset-all">Clear search and filters</button><a class="link" href="${esc(SG.wa(`Hi Skate Go, do you have: ${q}`))}" target="_blank" rel="noopener">Ask on WhatsApp${icon('arrow')}</a></div>`;

    // One analytics row per finished search, not one per key press
    clearTimeout(logTimer);
    if (q.length > 1) logTimer = setTimeout(() => log(q, list.length), 1200);
  }
  let lastLogged = '';
  async function log(query, result_count) {
    if (SG.local || query === lastLogged) return;
    lastLogged = query;
    try {
      const db = await window.dbService.getClient();
      await db.from('analytics').insert([{ event_type: 'search_query', metadata: { query, result_count }, created_at: new Date().toISOString() }]);
    } catch (e) { /* analytics must never block search */ }
  }
  function resetFilters() { $$('#category-filters input').forEach(i => { i.checked = false; }); min.value = max.value = ''; run(); }

  input.addEventListener('input', run);
  $('#search-form').addEventListener('submit', e => { e.preventDefault(); input.blur(); });
  clear.addEventListener('click', () => { input.value = ''; run(); input.focus(); });
  $$('[data-tag]').forEach(t => t.addEventListener('click', () => { input.value = t.dataset.tag; run(); }));
  sort.addEventListener('change', run);
  sheet.addEventListener('input', run);
  $('#toggle-filter-btn').addEventListener('click', () => sheet.showModal());
  $('#reset-filters-btn').addEventListener('click', resetFilters);
  grid.addEventListener('click', e => { if (e.target.closest('#reset-all')) { input.value = ''; resetFilters(); } });
  run();
})();
