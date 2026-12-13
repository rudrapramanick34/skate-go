/**
 * SKATE GO - LED wheel
 * The flickable wheel from the home hero, as a reusable part.
 * Real product photos: one with the lights off, one with the lights on. The light gets
 * stronger with speed, like the motion-activated wheels themselves.
 *   const w = SG.wheel(box, { glow: elementThatGetsTheColour }); w.colour('Blue'); w.push(24);
 */
(function () {
  const SG = window.SG;
  const dir = `${SG.base}assets/images/wheels/`;
  const LED = [
    [/multi|rgb|rainbow/i, { lit: 'multi', off: 'red', glow: '225,70,90' }],
    [/red/i, { lit: 'red', off: 'red', glow: '255,40,40' }],
    [/blue/i, { lit: 'blue', off: 'blue', glow: '20,130,255' }],
    [/green/i, { lit: 'green', off: 'green', glow: '40,220,90' }],
    [/pink/i, { lit: 'pink', off: 'red', glow: '240,50,230' }],
    [/white/i, { lit: 'multi', off: 'blue', glow: '205,220,255', filter: 'grayscale(1) brightness(1.55)' }],
    [/violet|purple/i, { lit: 'blue', off: 'blue', glow: '140,70,255', filter: 'hue-rotate(58deg)' }],
    [/yellow/i, { lit: 'green', off: 'green', glow: '255,205,40', filter: 'sepia(1) saturate(5) hue-rotate(-8deg) brightness(1.25)' }],
    [/orange/i, { lit: 'red', off: 'red', glow: '255,130,30', filter: 'hue-rotate(28deg) brightness(1.2)' }]
  ];
  SG.led = name => (LED.find(([re]) => re.test(name || '')) || [])[1];
  SG.isLed = p => /\bled\b|light/i.test(p.title || '');
  SG.wheelImgs = (name, lit = true) => {
    const c = SG.led(name) || LED[0][1];
    return `<img class="w-off" src="${dir}off-${c.off}.webp" alt="" draggable="false">${lit ? `<img class="w-lit" src="${dir}lit-${c.lit}.webp" style="filter:${c.filter || 'none'}" alt="" draggable="false">` : ''}`;
  };
  SG.preloadWheels = () => ['multi', 'red', 'blue', 'green', 'pink'].forEach(c => { new Image().src = `${dir}lit-${c}.webp`; });

  // Runs only while the box is on screen
  SG.whenSeen = (box, tick) => {
    let seen = false, last = 0;
    const frame = t => {
      if (!seen || !box.isConnected) { last = 0; return; }
      tick(last ? Math.min(3, (t - last) / 16.7) : 1);
      last = t;
      requestAnimationFrame(frame);
    };
    new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(frame); }).observe(box);
  };

  SG.wheel = (box, { glow = box, hint, start = 26 } = {}) => {
    const disc = SG.$('.w-disc', box);
    const IDLE = 0.35; // slow roll, so it never looks dead
    let angle = 0, speed = SG.reduced ? 0 : start, drag = null, scroll0 = scrollY;

    const api = {
      colour(name) {
        const c = SG.led(name);
        if (!c) return;
        const off = SG.$('.w-off', box), lit = SG.$('.w-lit', box);
        off.src = `${dir}off-${c.off}.webp`;
        lit.src = `${dir}lit-${c.lit}.webp`;
        lit.style.filter = c.filter || 'none';
        glow.style.setProperty('--glow', c.glow);
        api.push(16);
      },
      push(v) { if (!SG.reduced) speed = Math.max(speed, v); }
    };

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
    addEventListener('scroll', () => { const d = scrollY - scroll0; scroll0 = scrollY; if (!SG.reduced && !drag) speed = Math.max(-30, Math.min(30, speed + d * .05)); }, { passive: true });

    SG.whenSeen(box, k => {
      if (!drag) {
        angle += speed * k;
        const rest = SG.reduced ? 0 : (speed < 0 ? -IDLE : IDLE);
        speed = rest + (speed - rest) * Math.pow(.987, k);
      }
      const power = (SG.reduced ? 1 : Math.min(1, .16 + Math.abs(speed) / 15)).toFixed(3);
      disc.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      SG.$('.w-lit', box).style.opacity = power;
      glow.style.setProperty('--power', power);
    });
    return api;
  };
})();
