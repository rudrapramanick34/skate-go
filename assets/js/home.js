/**
 * SKATE GO - Home page
 * LED wheel, products from Supabase, setup builder, recently viewed.
 */
(function () {
  const { $, $$, esc, icon, money } = window.SG;

  /* ---------- LED wheel ---------- */
  const hero = SG.wheel($('#wheel'), { glow: $('.hero'), hint: $('#wheel-hint') });
  $$('input[name="led"]').forEach(r => r.addEventListener('change', () => hero.colour(r.value)));
  // Load the other colours once the page is idle, so switching is instant
  addEventListener('load', () => setTimeout(SG.preloadWheels, 1200));

  /* ---------- Video: load and play only when it is on screen ---------- */
  const vid = $('#ride-video');
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !SG.reduced) { if (!vid.src) vid.src = vid.dataset.src; vid.play().catch(() => {}); }
    else vid.pause();
  }, { rootMargin: '200px' }).observe(vid);

  /* ---------- Products ---------- */
  const catGrid = $('#home-categories'), trend = $('#homeTrendingGrid');
  trend.innerHTML = SG.skeleton(4);

  async function load() {
    let products;
    try { products = await SG.products(); }
    catch (e) { trend.innerHTML = SG.failHTML; catGrid.closest('section').hidden = true; $('#setup').hidden = true; return; }

    const ranked = SG.rank(products);
    trend.innerHTML = ranked.slice(0, 8).map(SG.card).join('');
    $('#all-link').firstChild.textContent = `See all ${products.length}`;

    const led = ranked.find(p => SG.isLed(p) && SG.stock(p) && SG.list(p.colors).includes('Multi-Colour')) || ranked.find(SG.isLed);
    if (led) { $('#hero-led').href = SG.link(led); $('#hero-price').innerHTML = `<span class="price">${money(led.price)}</span> ${SG.pack(led) ? `for a pack of ${SG.pack(led)}` : ''}`; }

    builder(products);

    const seen = SG.seen().map(id => products.find(p => p.id === id)).filter(Boolean).slice(0, 6);
    if (seen.length > 1) { $('#seen').hidden = false; $('#seen-rail').innerHTML = seen.map(SG.card).join(''); }

    try {
      const cats = (await SG.categories()).map(c => ({ c, own: ranked.filter(p => p.category_id === c.id) })).sort((a, b) => b.own.length - a.own.length);
      catGrid.innerHTML = cats.map(({ c, own }) =>
        `<a class="cat" href="shop.html?category=${encodeURIComponent(c.slug)}"><span class="ph">${SG.img(SG.catImage(c, own), { sizes: '(min-width:960px) 280px, 50vw' })}</span><span class="cat-t"><b>${esc(c.name)}</b><small>${own.length} ${own.length === 1 ? 'product' : 'products'}</small>${icon('arrow')}</span></a>`).join('');
    } catch (e) { catGrid.closest('section').hidden = true; }
  }

  /* ---------- Setup builder ----------
     2 skates x 4 wheels x 2 bearings = 8 wheels, 16 bearings
     2 skates x 3 wheels x 2 bearings = 6 wheels, 12 bearings
     Only offers packs that match those numbers exactly. */
  const KITS = {
    80: { wheels: 8, bearings: 16, x: [56, 152, 248, 344], y: 138, r: 44 },
    110: { wheels: 6, bearings: 12, x: [72, 200, 328], y: 122, r: 60 }
  };
  function frameSVG(k) {
    const legs = k.x.map(x => `M${x - 40} 46 H${x + 40} Q${x + 20} ${k.y - 48} ${x + 11} ${k.y - 4} A12 12 0 1 1 ${x - 11} ${k.y - 4} Q${x - 20} ${k.y - 48} ${x - 40} 46 Z M${x - 7} ${k.y - 34} A7 7 0 0 0 ${x + 7} ${k.y - 34} L${x + 12} 62 H${x - 12} Z`).join('');
    return `<svg class="b-frame" viewBox="0 0 400 190" aria-hidden="true"><defs><linearGradient id="alu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3F4F5"/><stop offset=".42" stop-color="#AEB3B8"/><stop offset="1" stop-color="#70767C"/></linearGradient></defs>
      <path fill="url(#alu)" d="M${k.x[0] - 34} 34 H${k.x.at(-1) + 34} A8 8 0 0 1 ${k.x.at(-1) + 42} 42 V50 H${k.x[0] - 42} V42 A8 8 0 0 1 ${k.x[0] - 34} 34 Z M96 18 H168 V36 H96 Z M250 10 H320 V36 H250 Z"/>
      <path fill="url(#alu)" fill-rule="evenodd" d="${legs}"/>
      ${k.x.map(x => `<circle cx="${x}" cy="${k.y}" r="8" fill="#2A2424"/><circle cx="${x}" cy="${k.y}" r="4.200" fill="#C9CDD1"/>`).join('')}</svg>`;
  }
  function builder(products) {
    const root = $('#setup'), stage = $('#b-stage');
    const slug = p => p.categories?.slug || '';
    const of = (re, size, pack) => SG.rank(products.filter(p => re.test(slug(p)) && SG.stock(p) && SG.pack(p) === pack && (!size || [p.title, ...SG.list(p.sizes)].join(' ').replace(/\s+mm/g, 'mm').includes(`${size}mm`))));
    const s = { size: '80', wheel: null, colour: null, bearing: undefined };
    let angle = 0, speed = 0, road = 0, lits = [], discs = [];

    const row = (name, value, on, img, title, note) => `<label class="b-row"><input type="radio" name="${name}" value="${esc(value)}"${on ? ' checked' : ''}>${img}<span><b>${esc(title)}</b>${note ? `<small>${note}</small>` : ''}</span><i>${icon('check')}</i></label>`;
    const photo = p => `<span class="ph">${SG.img(SG.images(p)[0], { sizes: '60px' })}</span>`;

    function drawStage() {
      const k = KITS[s.size], lit = s.wheel && SG.isLed(s.wheel), c = SG.led(s.colour);
      stage.style.setProperty('--glow', lit ? (c || SG.led('Multi')).glow : '120,100,96');
      stage.innerHTML = `<div class="b-road"></div>${k.x.map(x => `<span class="b-wheel" style="left:${(x - k.r) / 4}%;top:${(k.y - k.r) / 1.9}%;width:${k.r / 2}%"><span class="w-disc">${SG.wheelImgs(s.colour, lit)}</span></span>`).join('')}${frameSVG(k)}`;
      discs = $$('.w-disc', stage); lits = $$('.w-lit', stage);
      if (!SG.reduced) speed = 22;
    }
    function draw(keep) {
      const k = KITS[s.size], wheels = of(/wheel/, s.size, k.wheels), bearings = of(/bearing/, null, k.bearings).sort((a, b) => a.price - b.price);
      if (!keep) { s.wheel = wheels.find(SG.isLed) || wheels[0] || null; s.colour = null; s.bearing = bearings[0] || null; }
      const colours = s.wheel ? SG.list(s.wheel.colors) : [];
      if (!colours.includes(s.colour)) s.colour = colours.find(c => /multi/i.test(c)) || colours[0] || null;

      $('#b-count').innerHTML = `<b>${k.wheels}</b> wheels and <b>${k.bearings}</b> bearings for both skates`;
      $('#b-wheels').innerHTML = wheels.length
        ? wheels.map(p => row('b-wheel', p.id, p === s.wheel, photo(p), SG.name(p), `${money(p.price)}, pack of ${SG.pack(p)}`)).join('')
        : `<p class="b-none">${s.size}mm wheels are sold out right now.</p>`;
      $('#b-colours').innerHTML = colours.length > 1 ? `<fieldset class="b-dots"><legend>${SG.isLed(s.wheel) ? 'Light' : 'Colour'}: <b>${esc(s.colour)}</b></legend><div>${colours.map(c => `<label><input type="radio" name="b-colour" value="${esc(c)}"${c === s.colour ? ' checked' : ''} aria-label="${esc(c)}"><i style="--sw:${SG.swatch(c) || '#999'}"></i></label>`).join('')}</div></fieldset>` : '';
      $('#b-bearings').innerHTML = bearings.map(p => row('b-bearing', p.id, p === s.bearing, photo(p), SG.name(p), `${money(p.price)}, pack of ${SG.pack(p)}`)).join('')
        + (bearings.length ? row('b-bearing', '', !s.bearing, `<span class="ph b-x">${icon('close')}</span>`, 'No bearings', 'I already have them') : '');
      $('#b-bearings').hidden = $('#b-bearings-h').hidden = !s.wheel;
      const total = (s.wheel?.price || 0) + (s.bearing?.price || 0);
      $('#b-total').innerHTML = s.wheel
        ? `<div><small>Full setup</small><span class="price">${money(total)}</span></div><button class="btn btn-red" id="b-add">${icon('cart')}Add setup</button>`
        : `<a class="btn btn-wa btn-full" href="${SG.wa(`Hi Skate Go, please tell me when ${s.size}mm wheels are back in stock.`)}" target="_blank" rel="noopener">${icon('wa')}Ask when they are back</a>`;
    }

    root.addEventListener('change', e => {
      const { name, value } = e.target;
      const focus = `[name="${name}"][value="${CSS.escape(value)}"]`;
      if (name === 'setup') { s.size = value; draw(); drawStage(); return; }
      if (name === 'b-wheel') { s.wheel = products.find(p => p.id === value); s.colour = null; }
      if (name === 'b-colour') s.colour = value;
      if (name === 'b-bearing') s.bearing = products.find(p => p.id === value) || null;
      draw(true);
      if (name !== 'b-bearing') drawStage();
      $(focus, root)?.focus({ preventScroll: true });
    });
    root.addEventListener('click', e => {
      if (!e.target.closest('#b-add')) return;
      SG.addToCart(s.wheel, { selectedColor: s.colour });
      if (s.bearing) SG.addToCart(s.bearing);
      speed = 40;
      setTimeout(window.openCartDrawer, SG.reduced ? 0 : 650); // let the wheels take off first
    });
    // Swipe the skate sideways to make it ride
    let px = null;
    stage.addEventListener('pointerdown', e => { px = e.clientX; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', e => { if (px === null) return; speed = Math.max(-40, Math.min(40, speed + (e.clientX - px) * .35)); px = e.clientX; });
    ['pointerup', 'pointercancel'].forEach(n => stage.addEventListener(n, () => { if (px !== null && Math.abs(speed) < 4) speed = 24; px = null; }));

    draw(); drawStage();
    SG.whenSeen(stage, f => {
      const rest = SG.reduced ? 0 : 1.1;
      speed = rest + (speed - rest) * Math.pow(.985, f);
      angle += speed * f; road -= speed * f * .9;
      const power = SG.reduced ? 1 : Math.min(1, .3 + Math.abs(speed) / 16);
      discs.forEach(d => { d.style.transform = `rotate(${angle.toFixed(1)}deg)`; });
      lits.forEach(l => { l.style.opacity = power.toFixed(2); });
      stage.style.setProperty('--power', power.toFixed(2));
      stage.style.setProperty('--road', `${(road % 120).toFixed(1)}px`);
    });
  }

  load();
})();
