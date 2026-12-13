/**
 * SKATE GO - Cart page
 * Same cart lines as the drawer, with the full order summary.
 */
(function () {
  const { $, money } = window.SG;
  function render() {
    const s = window.cartStore.getCartState(), full = s.items.length > 0;
    $('#cart-title').textContent = full ? `My cart (${s.itemCount})` : 'My cart';
    $('#cart-page-shipping-banner').innerHTML = full ? SG.shipHTML(s.shippingProgress) : '';
    $('#cart-page-items-list').innerHTML = full ? s.items.map(SG.lineHTML).join('') : SG.emptyCartHTML;
    $('#cart-actions').hidden = $('#cart-summary').hidden = !full;
    $('#page-summary-subtotal').textContent = money(s.subtotal);
    $('#page-summary-shipping').textContent = s.shippingFee ? money(s.shippingFee) : 'Free';
    $('#page-summary-total').textContent = money(s.total);
    $('#row-weight').hidden = !s.totalWeight;
    $('#page-summary-weight').textContent = SG.weight(s.totalWeight);
  }
  $('#clear-cart-btn').addEventListener('click', () => {
    if (confirm('Remove everything from your cart?')) window.cartStore.clearCart();
  });
  window.addEventListener('skate_go_cart_updated', render);
  render();
})();
