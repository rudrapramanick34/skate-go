/**
 * SKATE GO - Home page
 * 1. The LED wheel: flick it and it lights up, like the real motion-activated wheels.
 * 2. Categories and products from Supabase.
 * 3. Setup picker: how many wheels and bearings a skate setup needs.
 */
(function () {
  const { $, $$, esc, icon } = window.SG;

  /* ---------- 1. LED wheel ---------- */
  const LED = {
    'Multi-Colour': { lit: 'multi', off: 'red', glow: '225,70,90' },
    Red: { lit: 'red', off: 'red', glow: '255,40,40' },
    Blue: { lit: 'blue', off: 'blue', glow: '20,130,255' },
    Green: { lit: 'green', off: 'green', glow: '40,220,90' },
    Pink: { lit: 'pink', off: 'red', glow: '240,50,230' }
  };
  (function wheel() {
    const hero = $('.hero'), box = $('#wheel');
    if (!box) return;
    const disc = $('.w-disc', box), off = $('.w-off', box), lit = $('.w-lit', box), hint = $('#wheel-hint');
    const IDLE = 0.35;           // slow roll, so it never looks dead
    let angle = 0, speed = SG.reduced ? 0 : 26, drag = null, visible = true, last = 0, scroll0 = scrollY;

    const show = name => {
      const c = LED[name];
      off.src = `assets/images/wheels/off-${c.off}.webp`;
      lit.src = `assets/images/wheels/lit-${c.lit}.webp`;
      hero.style.setProperty('--glow', c.glow);
    };
    $$('input[name="led"]').forEach(r => r.addEventListener('change', () => { show(r.value); if (!SG.reduced) speed = Math.max(speed, 16); }));
    // Load the other colours once the page is idle, so switching is instant
    addEventListener('load', () => setTimeout(() => Object.values(LED).forEach(c => { new Image().src = `assets/images/wheels/lit-${c.lit}.webp`; new Image().src = `assets/images/wheels/off-${c.off}.webp`; }), 1200));

    const at = e => { const r = box.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
    box.addEventListener('pointerdown', e => { drag = { a: at(e), t: e.timeStamp }; speed = 0; box.setPointerCapture(e.pointerId); });
    box.addEventListener('pointermove', e => {
      if (!drag) return;
      const a = at(e), d = ((a - drag.a + 540) % 360) - 180, dt = Math.max(8, e.timeStamp - drag.t);
      angle += d;
      speed = speed * .5 + (d / dt * 16.7) * .5;
      drag = { a, t: e.timeStamp };
    });
    const release = () => {
      if (!drag) return;
      drag = null;
      speed = Math.max(-42, Math.min(42, speed * 1.5));
      if (Math.abs(speed) < 2) speed = 24; // a simple tap gives it a push
      hint?.classList.add('gone');
    };
    box.addEventListener('pointerup', release);
    box.addEventListener('pointercancel', release);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); speed = 30; hint?.classList.add('gone'); } });
    addEventListener('scroll', () => { const d = scrollY - scroll0; scroll0 = scrollY; if (visible && !SG.reduced && !drag) speed = Math.max(-30, Math.min(30, speed + d * .05)); }, { passive: true });

    function frame(t) {
      if (!visible) { last = 0; return; }
      const k = last ? Math.min(3, (t - last) / 16.7) : 1;
      last = t;
      if (!drag) {
        angle += speed * k;
        const rest = SG.reduced ? 0 : (speed < 0 ? -IDLE : IDLE);
        speed = rest + (speed - rest) * Math.pow(.987, k);
      }
      const power = SG.reduced ? 1 : Math.min(1, .16 + Math.abs(speed) / 15);
      disc.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      lit.style.opacity = power.toFixed(3);
      hero.style.setProperty('--power', power.toFixed(3));
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && (!was || !last)) requestAnimationFrame(frame); }).observe(hero);
  })();

  /* ---------- Video: load and play only when it is on screen ---------- */
  const vid = $('#ride-video');
  if (vid) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !SG.reduced) { if (!vid.src) vid.src = vid.dataset.src; vid.play().catch(() => {}); }
      else vid.pause();
    }, { rootMargin: '200px' }).observe(vid);
  }

  /* ---------- 2. Products ---------- */
  const catGrid = $('#home-categories'), trend = $('#homeTrendingGrid'), more = $('#homeFeaturedGrid');
  trend.innerHTML = SG.skeleton(4);

  async function load() {
    let products;
    try { products = await SG.products(); } catch (e) { trend.innerHTML = SG.failHTML; more.closest('section').hidden = true; catGrid.closest('section').hidden = true; $('#setup').hidden = true; return; }

    const ranked = SG.rank(products);
    trend.innerHTML = ranked.slice(0, 4).map(SG.card).join('');
    const rest = ranked.slice(4, 12);
    more.innerHTML = rest.map(SG.card).join('');
    more.closest('section').hidden = !rest.length;

    const led = ranked.find(p => /led|light/i.test(p.title) && SG.stock(p) && SG.list(p.colors).includes('Multi-Colour')) || ranked.find(p => /led|light/i.test(p.title));
    if (led) { $('#hero-led').href = SG.link(led); $('#hero-price').innerHTML = `<span class="price">${SG.money(led.price)}</span> ${SG.pack(led) ? `for a pack of ${SG.pack(led)}` : ''}`; }

    setup('80', products);

    try {
      const cats = await SG.categories();
      catGrid.innerHTML = cats.map(c => {
        const own = ranked.filter(p => p.category_id === c.id);
        // A photo uploaded for the category in the admin panel wins, otherwise the first product's photo
        const img = /\.supabase\.co\//.test(c.image_url || '') ? c.image_url : SG.images(own[0] || { image: c.image_url })[0];
        return `<a class="cat" href="shop.html?category=${encodeURIComponent(c.slug)}"><span class="ph">${SG.img(img, { sizes: '(min-width:960px) 280px, 46vw' })}</span><span class="cat-n"><b>${esc(c.name)}</b>${icon('arrow')}</span><small>${own.length} ${own.length === 1 ? 'product' : 'products'}</small></a>`;
      }).join('');
    } catch (e) { catGrid.closest('section').hidden = true; }
  }

  /* ---------- 3. Setup picker ----------
     2 skates x 4 wheels x 2 bearings = 8 wheels, 16 bearings
     2 skates x 3 wheels x 2 bearings = 6 wheels, 12 bearings */
  const KITS = { 80: { wheels: 8, bearings: 16 }, 110: { wheels: 6, bearings: 12 } };
  function setup(size, products) {
    const k = KITS[size];
    $('#setup').dataset.size = size;
    $('#kit-wheels').textContent = k.wheels;
    $('#kit-bearings').textContent = k.bearings;
    const slug = p => p.categories?.slug || '';
    const wheels = SG.rank(products.filter(p => /wheel/.test(slug(p)) && (p.title || '').includes(`${size}mm`)));
    const bearings = SG.rank(products.filter(p => /bearing/.test(slug(p)) && SG.pack(p) === k.bearings)).sort((a, b) => a.price - b.price);
    $('#kit-grid').innerHTML = [wheels[0], bearings[0]].filter(Boolean).map(SG.card).join('');
    $$('input[name="setup"]').forEach(r => { r.onchange = () => setup(r.value, products); });
  }

  load();
})();
