/**
 * SKATE GO - Page shell
 * One source for the header, menu, bottom navigation and footer on every customer page.
 * Loaded synchronously at the top of <body> so the header is there on first paint:
 *   <script src="assets/js/shell.js" data-page="home" data-base=""></script>
 * and at the end of the page: <script>SG.foot()</script>
 */
(function () {
  const me = document.currentScript;
  const base = me.dataset.base || '';
  const page = me.dataset.page || '';

  const PATHS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    cart: '<path d="M2.5 4h2.2l2.5 11.2h10.4L20 7.5H5.6"/><circle cx="8.6" cy="19.3" r="1.5"/><circle cx="16.4" cy="19.3" r="1.5"/>',
    menu: '<path d="M4 8h16M4 16h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    home: '<path d="m3.5 11 8.5-7 8.5 7v8.5a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    help: '<path d="M20.5 11.7a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.4-4.6a8.4 8.4 0 1 1 15.6-4.2z"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    left: '<path d="m14.5 6-6 6 6 6"/>',
    right: '<path d="m9.5 6 6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    heart: '<path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z"/>',
    trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.200 11v5M13.800 11v5"/>',
    truck: '<path d="M2.500 6H14v10.500H2.500zM14 9.500h4l3.500 3.500v3.500H14"/><circle cx="7" cy="17.500" r="1.800"/><circle cx="17.500" cy="17.500" r="1.800"/>',
    shield: '<path d="M12 3.500 5 6v5.500c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6z"/><path d="m9 12 2.200 2.200L15.200 10"/>',
    back: '<path d="M4 9h10.500a5.500 5.500 0 0 1 0 11H9M4 9l4.500-4.500M4 9l4.500 4.500"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>',
    share: '<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6.500h14V13"/>',
    filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
    info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.01"/>',
    phone: '<path d="M6.500 3.500h3L11 8 9 9.500a11 11 0 0 0 5 5l1.500-2L20 14v3a2 2 0 0 1-2.200 2A16 16 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/>',
    mail: '<rect x="3.500" y="5.500" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
    pin: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    box: '<path d="m12 3.500 8 4v9l-8 4-8-4v-9zM4 7.500l8 4 8-4M12 11.500v9"/>',
    qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2.500v2.500M20 14v6h-3M14 20v-.5"/>'
  };
  const WA = '<svg class="ic fill" viewBox="0 0 24 24" aria-hidden="true"><path d="M.057 24l1.687-6.163a11.867 11.867 0 0 1-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.82 11.82 0 0 1 8.413 3.488 11.82 11.82 0 0 1 3.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 0 1-5.688-1.448zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 0 0 1.599 5.391l-.999 3.648zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/></svg>';

  const icon = n => n === 'wa' ? WA : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;
  const cur = p => (p === page ? ' aria-current="page"' : '');
  const u = p => base + p;
  const logo = `<a class="logo" href="${u('index.html')}" aria-label="Skate Go home">SKATE <b>GO</b></a>`;

  window.SG = {
    base, page, icon,
    WHATSAPP: '917477804133',
    wa(text) { return `https://wa.me/${this.WHATSAPP}?text=${encodeURIComponent(text)}`; },

    foot() {
      const menuRow = (href, ic, label) => `<a href="${u(href)}">${icon(ic)}${label}${icon('right')}</a>`;
      document.body.insertAdjacentHTML('beforeend', `
<footer class="foot"><div class="wrap">
  ${logo}
  <p class="foot-about">India's premier exclusive inline skating accessories retailer. Engineered for precision, speed, and maximum durability.</p>
  <span class="foot-only">Inline accessories only</span>
  <div class="foot-grid">
    <div><h2>Guides</h2><ul>
      <li><a href="${u('legal/about.html')}">About Us</a></li>
      <li><a href="${u('legal/contact.html')}">Contact Us</a></li>
      <li><a href="${u('shop.html')}">All products</a></li>
    </ul></div>
    <div><h2>Policies</h2><ul>
      <li><a href="${u('legal/privacy-policy.html')}">Privacy Policy</a></li>
      <li><a href="${u('legal/refund-policy.html')}">Refund &amp; Return Policy</a></li>
      <li><a href="${u('legal/shipping-policy.html')}">Shipping Policy</a></li>
      <li><a href="${u('legal/terms.html')}">Terms &amp; Conditions</a></li>
    </ul></div>
    <div><h2>Support</h2><ul>
      <li><a href="https://wa.me/917477804133" target="_blank" rel="noopener">WhatsApp</a></li>
      <li><a href="tel:+917477804133">+91 74778 04133</a></li>
      <li><a href="mailto:skatego.insupport@gmail.com">Email support</a></li>
    </ul></div>
  </div>
  <p class="foot-end">&copy; ${new Date().getFullYear()} Skate Go. High Performance Inline Accessories. Domestic India Shipping Only.</p>
</div></footer>
<nav class="bnav" aria-label="Quick navigation">
  <a href="${u('index.html')}"${cur('home')}>${icon('home')}Home</a>
  <a href="${u('shop.html')}"${cur('shop')}>${icon('grid')}Categories</a>
  <a href="${u('search.html')}"${cur('search')}>${icon('search')}Search</a>
  <a href="${u('cart.html')}" data-action="open-cart"${cur('cart')}>${icon('cart')}Cart<span class="badge cart-count-badge" hidden>0</span></a>
  <a href="${u('legal/contact.html')}"${cur('contact')}>${icon('help')}Contact</a>
</nav>
<dialog class="sheet" id="menu-sheet" aria-labelledby="menu-title">
  <div class="sheet-head"><h2 id="menu-title">Menu</h2><button class="ibtn" data-close aria-label="Close menu">${icon('close')}</button></div>
  <div class="sheet-body"><nav class="menu" aria-label="Menu">
    ${menuRow('shop.html', 'grid', 'All categories')}
    ${menuRow('shop.html?saved=1', 'heart', 'Saved gear')}
    ${menuRow('legal/about.html', 'info', 'About Us')}
    ${menuRow('legal/contact.html', 'help', 'Support')}
    <div class="small">
      <a href="${u('legal/shipping-policy.html')}">Shipping Policy</a>
      <a href="${u('legal/refund-policy.html')}">Returns</a>
      <a href="${u('legal/privacy-policy.html')}">Privacy Policy</a>
      <a href="${u('legal/terms.html')}">Terms</a>
    </div>
  </nav>
  <button class="btn btn-line btn-full" data-theme-toggle style="margin-top:14px">${icon('sun')}Switch light or dark</button></div>
</dialog>
<div class="toast" id="toast" role="status" aria-live="polite"></div>`);
    }
  };

  me.insertAdjacentHTML('afterend', `
<header class="head${page === 'home' ? ' over top' : ''}"><div class="wrap">
  ${logo}
  <nav aria-label="Main">
    <a href="${u('index.html')}"${cur('home')}>Home</a>
    <a href="${u('shop.html')}"${cur('shop')}>Categories</a>
    <a href="${u('legal/about.html')}"${cur('about')}>About</a>
    <a href="${u('legal/contact.html')}"${cur('contact')}>Support</a>
  </nav>
  <span class="head-sp"></span>
  <a class="ibtn" href="${u('search.html')}" aria-label="Search">${icon('search')}</a>
  <button class="ibtn only-d" data-theme-toggle aria-label="Switch light or dark theme">${icon('sun')}</button>
  <a class="ibtn" href="${u('cart.html')}" data-action="open-cart" aria-label="Open cart">${icon('cart')}<span class="badge cart-count-badge" hidden>0</span></a>
  <button class="ibtn only-m" data-menu aria-label="Open menu">${icon('menu')}</button>
</div></header>`);
})();
