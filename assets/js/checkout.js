/**
 * Skate Go - Express Checkout & WhatsApp Routing Controller
 * Module 9: Order Management & Fulfillment Integration
 */

const WHATSAPP_BUSINESS_NUMBER = '917477804133';

document.addEventListener('DOMContentLoaded', () => {
  verifyCartNotEmpty();
  renderCheckoutSummary();
  bindCheckoutForm();
  refreshCart();
});

// Prices and stock come from the admin panel, so check them again before taking an order.
// Returns true if something changed that the customer should look at first.
async function refreshCart() {
  const notes = await SG.syncCart(true);
  if (!notes.length) return false;
  verifyCartNotEmpty();
  renderCheckoutSummary();
  if (window.cartStore.getItemCount() === 0) { SG.toast(notes.join(' ')); return true; }
  const box = document.getElementById('checkout-alert');
  box.textContent = `${notes.join(' ')} Please check the new total.`;
  box.hidden = false;
  return true;
}

function verifyCartNotEmpty() {
  const count = window.cartStore ? window.cartStore.getItemCount() : 0;
  document.getElementById('checkout-full').hidden = count === 0;
  document.getElementById('checkout-empty').hidden = count > 0;
  if (count === 0) {
    document.getElementById('checkout-empty').innerHTML = `<div class="empty">${SG.icon('cart')}<h2>Your cart is empty</h2><p>Add something to your cart first, then come back to check out.</p><a class="btn btn-red" href="shop.html">Shop all gear${SG.icon('arrow')}</a></div>`;
  }
}

function renderCheckoutSummary() {
  if (!window.cartStore) return;
  const state = window.cartStore.getCartState();
  const { esc, money } = SG;

  document.getElementById('summary-item-count').textContent = state.itemCount;
  document.getElementById('checkout-items-list').innerHTML = state.items.map(item => `
    <div class="co-line">
      <span class="ph">${SG.img(item.image, { sizes: '56px' })}</span>
      <div><b>${esc(SG.name(item))}</b><small>${[`Qty ${item.quantity}`, item.selectedSize, item.selectedColor].filter(Boolean).map(esc).join(', ')}</small></div>
      <span class="num">${money(item.price * item.quantity)}</span>
    </div>`).join('');
  document.getElementById('checkout-subtotal').textContent = money(state.subtotal);
  document.getElementById('checkout-shipping').textContent = state.shippingFee === 0 ? 'Free' : money(state.shippingFee);
  document.getElementById('checkout-total').textContent = money(state.total);
}

function showOrderSaved(orderNumber, whatsappUrl) {
  document.getElementById('checkout-full').hidden = true;
  const done = document.getElementById('checkout-empty');
  done.hidden = false;
  done.innerHTML = `<div class="thanks"><span class="tick">${SG.icon('check')}</span><h1>Order saved</h1><p>Order ID <b>${SG.esc(orderNumber)}</b></p><p class="muted">WhatsApp is opening with your order details. Press send there and we will reply with the official UPI QR code.</p><a class="btn btn-wa" href="${SG.esc(whatsappUrl)}">${SG.icon('wa')}Open WhatsApp</a><a class="link" href="index.html">Back to home</a></div>`;
  window.scrollTo(0, 0);
}

async function generateFormattedOrderId() {
  if (window.dbService && typeof window.dbService.generateNextOrderId === 'function') {
    return await window.dbService.generateNextOrderId();
  }
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `SL-${year}${month}${day}-${randomDigits}`;
}

function bindCheckoutForm() {
  const form = document.getElementById('checkout-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    const submitBtn = document.getElementById('submit-order-btn');
    submitBtn.disabled = true;
    const submitLabel = submitBtn.innerHTML;
    const alertBox = document.getElementById('checkout-alert');
    alertBox.hidden = true;
    submitBtn.textContent = 'Saving your order...';

    if (await refreshCart()) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = submitLabel;
      alertBox.scrollIntoView({ block: 'center' });
      return;
    }

    const rawPhone = document.getElementById('customer_phone').value.trim();
    const formattedPhone = rawPhone.startsWith('+91') ? rawPhone : `+91${rawPhone}`;

    const formData = {
      customer_name: document.getElementById('customer_name').value.trim(),
      customer_phone: formattedPhone,
      address: document.getElementById('address').value.trim(),
      landmark: document.getElementById('landmark').value.trim() || 'N/A',
      city: document.getElementById('city').value.trim(),
      state: document.getElementById('state').value,
      pin_code: document.getElementById('pin_code').value.trim()
    };

    const cartState = window.cartStore.getCartState();
    let orderNumber;
    try {
      orderNumber = await generateFormattedOrderId();
    } catch (e) {
      const nowStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      orderNumber = `SL-${nowStr}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const formattedItems = cartState.items.map(item => ({
      id: item.id || null,
      title: item.title,
      price: item.price,
      quantity: item.quantity,
      selectedColor: item.selectedColor || 'Standard',
      selectedSize: item.selectedSize || 'Standard',
      image: item.image || '',
      weight: item.weight || 'N/A',
      subtotal: item.price * item.quantity
    }));

    const now = new Date().toISOString();
    const orderRecord = {
      order_number: orderNumber,
      customer_name: formData.customer_name,
      customer_phone: formData.customer_phone,
      address: formData.address,
      landmark: formData.landmark,
      city: formData.city,
      state: formData.state,
      pin_code: formData.pin_code,
      items: formattedItems,
      subtotal: cartState.subtotal,
      shipping_charge: cartState.shippingFee,
      total_amount: cartState.total,
      payment_method: 'UPI Direct',
      payment_status: 'Pending',
      order_status: 'Pending',
      whatsapp_number: WHATSAPP_BUSINESS_NUMBER,
      notes: '',
      timeline: [
        { status: 'Order Received', timestamp: now }
      ]
    };

    // SAVE TO SUPABASE WITH MANDATORY ERROR CHECK
    let saveSuccess = false;
    let saveErrorMessage = '';

    try {
      if (window.dbService && typeof window.dbService.createOrder === 'function') {
        const res = await window.dbService.createOrder(orderRecord);
        if (res && res.success) {
          saveSuccess = true;
        } else {
          saveErrorMessage = res?.error || 'Database save failed.';
        }
      } else if (window.supabaseClient) {
        const { error } = await window.supabaseClient.from('orders').insert([orderRecord]);
        if (!error) {
          saveSuccess = true;
        } else {
          saveErrorMessage = error.message;
        }
      } else {
        saveErrorMessage = 'Database service not connected.';
      }
    } catch (err) {
      saveErrorMessage = err.message || 'Unexpected error while creating order.';
    }

    // IF SAVING FAILS -> DO NOT OPEN WHATSAPP
    if (!saveSuccess) {
      console.error('[Skate Go Checkout] Order not saved:', saveErrorMessage);
      alertBox.textContent = 'Your order could not be saved, so nothing was sent. Check your connection and press the button again.';
      alertBox.hidden = false;
      submitBtn.disabled = false;
      submitBtn.innerHTML = submitLabel;
      return;
    }

    // Format & Build WhatsApp URL
    const whatsappUrl = buildWhatsAppUrl(orderNumber, formData, cartState);
    
    // Clear local cart
    if (window.cartStore && typeof window.cartStore.clearCart === 'function') {
      window.cartStore.clearCart();
    }

    // Redirect to WhatsApp
    showOrderSaved(orderNumber, whatsappUrl);
    window.location.href = whatsappUrl;
  });
}

function validateForm() {
  let isValid = true;

  const fields = [
    { id: 'customer_name', check: val => val.length >= 2, errorId: 'error-customer_name' },
    { id: 'customer_phone', check: val => /^[6-9]\d{9}$/.test(val.replace(/\D/g, '')), errorId: 'error-customer_phone' },
    { id: 'address', check: val => val.length >= 5, errorId: 'error-address' },
    { id: 'city', check: val => val.length >= 2, errorId: 'error-city' },
    { id: 'pin_code', check: val => /^\d{6}$/.test(val), errorId: 'error-pin_code' },
    { id: 'state', check: val => val !== '', errorId: 'error-state' }
  ];

  fields.forEach(f => {
    const el = document.getElementById(f.id);
    const errEl = document.getElementById(f.errorId);
    const val = el ? el.value.trim() : '';

    if (!f.check(val)) {
      isValid = false;
      el?.classList.add('has-error');
      if (errEl) errEl.classList.add('visible');
    } else {
      el?.classList.remove('has-error');
      if (errEl) errEl.classList.remove('visible');
    }
  });

  if (!isValid) document.querySelector('.has-error')?.focus();
  return isValid;
}

function buildWhatsAppUrl(orderNumber, formData, cartState) {
  let text = `⚡ *Skate Go - NEW DIRECT ORDER*\n`;
  text += `------------------------------------\n`;
  text += `*Order ID:* ${orderNumber}\n`;
  text += `*Customer:* ${formData.customer_name}\n`;
  text += `*Phone:* ${formData.customer_phone}\n\n`;

  text += `*📦 ORDERED GEAR ITEMS:*\n`;
  cartState.items.forEach((item, index) => {
    const sizeStr = item.selectedSize ? ` (${item.selectedSize})` : '';
    const colorStr = item.selectedColor ? ` [${item.selectedColor}]` : '';
    text += `${index + 1}. *${item.title}*${sizeStr}${colorStr}\n`;
    text += `   Qty: ${item.quantity} x ₹${item.price.toLocaleString('en-IN')} = ₹${(item.price * item.quantity).toLocaleString('en-IN')}\n`;
  });

  text += `\n*BILLING SUMMARY:*`;
  text += `\nSubtotal: ₹${cartState.subtotal.toLocaleString('en-IN')}`;
  text += `\nShipping Fee: ${cartState.shippingFee === 0 ? 'FREE' : `₹${cartState.shippingFee}`}`;
  text += `\n*GRAND TOTAL: ₹${cartState.total.toLocaleString('en-IN')}*\n`;

  text += `\n------------------------------------`;
  text += `\n*📍 DISPATCH ADDRESS:*\n`;
  text += `${formData.address}\n`;
  if (formData.landmark && formData.landmark !== 'N/A') {
    text += `Landmark: ${formData.landmark}\n`;
  }
  text += `${formData.city}, ${formData.state} - ${formData.pin_code}\n`;

  text += `\n------------------------------------`;
  text += `\n*PAYMENT METHOD:* UPI Direct`;
  text += `\n*Please share official UPI QR / UPI ID to complete payment.*`;

  const encodedText = encodeURIComponent(text);
  return `https://wa.me/${WHATSAPP_BUSINESS_NUMBER}?text=${encodedText}`;
}