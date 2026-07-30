/* ============================================================
   THE GENERAL STORE — app logic
   Data lives in localStorage under two keys:
   gs_products : array of product objects
   gs_orders   : array of order objects
   ============================================================ */

const STORAGE_PRODUCTS = 'gs_products';
const STORAGE_ORDERS = 'gs_orders';
const STORAGE_CART = 'gs_cart';
const STATUS_FLOW = ['Placed', 'Packed', 'Shipped', 'Delivered'];

const PLACEHOLDER_IMG = 'https://placehold.co/400x300/EFEADB/22201B?text=';

/* ---------- Seed data (only used the very first time) ---------- */
const SEED_PRODUCTS = [
  { id: 'p1', name: 'Stoneground Oat Flour', category: 'Pantry', price: 180, stock: 24,
    desc: 'Milled in small batches, 1kg bag.', image: '' },
  { id: 'p2', name: 'Single-Origin Filter Coffee', category: 'Pantry', price: 420, stock: 12,
    desc: 'Medium roast, 250g whole bean.', image: '' },
  { id: 'p3', name: 'Beeswax Candle Trio', category: 'Home', price: 650, stock: 8,
    desc: 'Unscented, slow-burning, hand poured.', image: '' },
  { id: 'p4', name: 'Canvas Market Tote', category: 'Home', price: 350, stock: 30,
    desc: 'Heavy 12oz canvas, reinforced straps.', image: '' },
  { id: 'p5', name: 'Cast Iron Skillet', category: 'Kitchen', price: 1450, stock: 5,
    desc: 'Pre-seasoned, 10-inch.', image: '' },
  { id: 'p6', name: 'Wildflower Honey Jar', category: 'Pantry', price: 260, stock: 0,
    desc: 'Raw and unfiltered, 500g.', image: '' },
];

/* ---------- State helpers ---------- */
function loadProducts() {
  let data = JSON.parse(localStorage.getItem(STORAGE_PRODUCTS) || 'null');
  if (!data) {
    data = SEED_PRODUCTS;
    saveProducts(data);
  }
  return data;
}
function saveProducts(products) {
  localStorage.setItem(STORAGE_PRODUCTS, JSON.stringify(products));
}
function loadOrders() {
  return JSON.parse(localStorage.getItem(STORAGE_ORDERS) || '[]');
}
function saveOrders(orders) {
  localStorage.setItem(STORAGE_ORDERS, JSON.stringify(orders));
}
function loadCart() {
  return JSON.parse(localStorage.getItem(STORAGE_CART) || '{}');
}
function saveCart(cart) {
  localStorage.setItem(STORAGE_CART, JSON.stringify(cart));
}

let products = loadProducts();
let orders = loadOrders();
let cart = loadCart(); // { productId: qty }

/* ---------- Utilities ---------- */
function formatPrice(n) {
  return '₹' + Number(n).toFixed(2);
}
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove('show'), 2200);
}
function productImage(p) {
  return p.image && p.image.trim() ? p.image : PLACEHOLDER_IMG + encodeURIComponent(p.name.split(' ')[0]);
}
function nextOrderId() {
  const n = orders.length + 1042;
  return 'GS-' + n;
}

/* ============================================================
   RENDER: Product grid (shop view)
   ============================================================ */
function renderProducts(filter = '') {
  const grid = document.getElementById('productGrid');
  const term = filter.trim().toLowerCase();
  const visible = products.filter(p =>
    p.name.toLowerCase().includes(term) || p.category.toLowerCase().includes(term)
  );

  if (visible.length === 0) {
    grid.innerHTML = `<p class="empty-state">No products match “${filter}”.</p>`;
    return;
  }

  grid.innerHTML = visible.map(p => {
    const outOfStock = p.stock <= 0;
    const lowStock = !outOfStock && p.stock <= 3;
    return `
      <div class="product-card">
        <img class="product-thumb" src="${productImage(p)}" alt="${p.name}">
        <div class="product-body">
          <span class="product-category">${p.category}</span>
          <span class="product-name">${p.name}</span>
          <p class="product-desc">${p.desc || ''}</p>
          ${lowStock ? `<span class="stock-low">Only ${p.stock} left</span>` : ''}
          <div class="product-foot">
            <span class="product-price">${formatPrice(p.price)}</span>
            ${outOfStock
              ? `<span class="stamp">Sold out</span>`
              : `<button class="btn-primary" data-add="${p.id}">Add</button>`}
          </div>
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('[data-add]').forEach(btn => {
    btn.addEventListener('click', () => addToCart(btn.dataset.add));
  });
}

/* ============================================================
   CART
   ============================================================ */
function addToCart(productId) {
  const product = products.find(p => p.id === productId);
  if (!product || product.stock <= 0) return;
  const currentQty = cart[productId] || 0;
  if (currentQty >= product.stock) {
    showToast('No more stock available for ' + product.name);
    return;
  }
  cart[productId] = currentQty + 1;
  saveCart(cart);
  renderCart();
  showToast(product.name + ' added to cart');
}

function changeQty(productId, delta) {
  const product = products.find(p => p.id === productId);
  if (!product) return;
  const newQty = (cart[productId] || 0) + delta;
  if (newQty <= 0) {
    delete cart[productId];
  } else if (newQty > product.stock) {
    showToast('Only ' + product.stock + ' in stock');
    return;
  } else {
    cart[productId] = newQty;
  }
  saveCart(cart);
  renderCart();
}

function removeFromCart(productId) {
  delete cart[productId];
  saveCart(cart);
  renderCart();
}

function cartTotal() {
  return Object.entries(cart).reduce((sum, [id, qty]) => {
    const product = products.find(p => p.id === id);
    return product ? sum + product.price * qty : sum;
  }, 0);
}

function renderCart() {
  const itemsEl = document.getElementById('cartItems');
  const countEl = document.getElementById('cartCount');
  const totalEl = document.getElementById('cartTotal');
  const emptyNote = document.getElementById('cartEmptyNote');
  const checkoutBtn = document.getElementById('checkoutBtn');

  const entries = Object.entries(cart).filter(([id]) => products.some(p => p.id === id));
  const totalItems = entries.reduce((s, [, qty]) => s + qty, 0);
  countEl.textContent = totalItems;

  if (entries.length === 0) {
    itemsEl.innerHTML = '';
    emptyNote.style.display = 'block';
    checkoutBtn.disabled = true;
  } else {
    emptyNote.style.display = 'none';
    checkoutBtn.disabled = false;
    itemsEl.innerHTML = entries.map(([id, qty]) => {
      const product = products.find(p => p.id === id);
      return `
        <div class="cart-item">
          <img src="${productImage(product)}" alt="${product.name}">
          <div class="cart-item-info">
            <div class="cart-item-name">${product.name}</div>
            <div class="cart-item-meta">
              <button class="qty-btn" data-dec="${id}">−</button>
              <span>${qty}</span>
              <button class="qty-btn" data-inc="${id}">+</button>
              <span>${formatPrice(product.price * qty)}</span>
              <span class="remove-link" data-remove="${id}">Remove</span>
            </div>
          </div>
        </div>`;
    }).join('');

    itemsEl.querySelectorAll('[data-inc]').forEach(b => b.addEventListener('click', () => changeQty(b.dataset.inc, 1)));
    itemsEl.querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => changeQty(b.dataset.dec, -1)));
    itemsEl.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => removeFromCart(b.dataset.remove)));
  }

  totalEl.textContent = formatPrice(cartTotal());
}

function openCart() {
  document.getElementById('cartDrawer').classList.add('open');
  document.getElementById('drawerOverlay').classList.add('open');
}
function closeCartDrawer() {
  document.getElementById('cartDrawer').classList.remove('open');
  document.getElementById('drawerOverlay').classList.remove('open');
}

/* ============================================================
   CHECKOUT -> creates an order
   ============================================================ */
function placeOrder() {
  const entries = Object.entries(cart).filter(([id]) => products.some(p => p.id === id));
  if (entries.length === 0) return;

  const name = document.getElementById('custName').value.trim();
  const address = document.getElementById('custAddress').value.trim();
  if (!name || !address) {
    showToast('Please add a delivery name and address');
    return;
  }

  const items = entries.map(([id, qty]) => {
    const product = products.find(p => p.id === id);
    return { productId: id, name: product.name, price: product.price, qty };
  });

  // Deduct stock
  items.forEach(item => {
    const product = products.find(p => p.id === item.productId);
    product.stock = Math.max(0, product.stock - item.qty);
  });
  saveProducts(products);

  const order = {
    id: nextOrderId(),
    customer: name,
    address,
    items,
    total: items.reduce((s, i) => s + i.price * i.qty, 0),
    status: 'Placed',
    date: new Date().toISOString(),
  };
  orders.unshift(order);
  saveOrders(orders);

  cart = {};
  saveCart(cart);
  renderCart();
  renderProducts(document.getElementById('searchInput').value);
  renderOrdersList();

  document.getElementById('custName').value = '';
  document.getElementById('custAddress').value = '';
  closeCartDrawer();
  showToast('Order placed! Your order ID is ' + order.id);
  switchView('orders');
  document.getElementById('trackInput').value = order.id;
  trackOrder(order.id);
}

/* ============================================================
   ORDER TRACKING
   ============================================================ */
function trackOrder(id) {
  const resultEl = document.getElementById('trackResult');
  const order = orders.find(o => o.id.toLowerCase() === id.trim().toLowerCase());
  if (!order) {
    resultEl.innerHTML = id.trim()
      ? `<p class="empty-state">No order found with ID “${id.trim()}”.</p>`
      : '';
    return;
  }
  resultEl.innerHTML = renderOrderCard(order, true);
  attachStatusHandlers(resultEl);
}

function renderOrderCard(order, detailed = false) {
  const itemsList = order.items.map(i => `${i.qty} × ${i.name}`).join(', ');
  const stepIndex = STATUS_FLOW.indexOf(order.status);
  const progress = STATUS_FLOW.map((s, i) => `
    <span style="opacity:${i <= stepIndex ? 1 : 0.35}; font-weight:${i === stepIndex ? 700 : 400};">
      ${s}${i < STATUS_FLOW.length - 1 ? ' → ' : ''}
    </span>`).join('');

  return `
    <div class="order-card">
      <div>
        <div class="order-id">${order.id}</div>
        <div class="order-sub">${order.customer} · ${itemsList}</div>
        <div class="order-sub">Total: ${formatPrice(order.total)}</div>
        ${detailed ? `<div class="order-sub" style="margin-top:0.4rem;">${progress}</div>` : ''}
      </div>
      <div style="display:flex; align-items:center; gap:0.6rem;">
        <span class="status-pill status-${order.status}">${order.status}</span>
        <select class="status-select" data-status-for="${order.id}">
          ${STATUS_FLOW.map(s => `<option value="${s}" ${s === order.status ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
    </div>`;
}

function attachStatusHandlers(container) {
  container.querySelectorAll('[data-status-for]').forEach(select => {
    select.addEventListener('change', () => {
      const order = orders.find(o => o.id === select.dataset.statusFor);
      if (order) {
        order.status = select.value;
        saveOrders(orders);
        renderOrdersList();
        trackOrder(document.getElementById('trackInput').value || order.id);
        showToast(order.id + ' marked as ' + order.status);
      }
    });
  });
}

function renderOrdersList() {
  const listEl = document.getElementById('ordersList');
  if (orders.length === 0) {
    listEl.innerHTML = '<p class="empty-state">No orders placed yet.</p>';
    return;
  }
  listEl.innerHTML = orders.map(o => renderOrderCard(o)).join('');
  attachStatusHandlers(listEl);
}

/* ============================================================
   ADMIN — product management
   ============================================================ */
function renderAdminTable() {
  const body = document.getElementById('adminTableBody');
  if (products.length === 0) {
    body.innerHTML = `<tr><td colspan="5" class="empty-state">No products yet. Add one above.</td></tr>`;
    return;
  }
  body.innerHTML = products.map(p => `
    <tr>
      <td>${p.name}</td>
      <td>${p.category}</td>
      <td>${formatPrice(p.price)}</td>
      <td>${p.stock}</td>
      <td class="row-actions">
        <button class="btn-small" data-edit="${p.id}">Edit</button>
        <button class="btn-small danger" data-delete="${p.id}">Delete</button>
      </td>
    </tr>`).join('');

  body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => startEdit(b.dataset.edit)));
  body.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteProduct(b.dataset.delete)));
}

function startEdit(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;
  document.getElementById('editId').value = product.id;
  document.getElementById('pName').value = product.name;
  document.getElementById('pCategory').value = product.category;
  document.getElementById('pPrice').value = product.price;
  document.getElementById('pStock').value = product.stock;
  document.getElementById('pDesc').value = product.desc || '';
  document.getElementById('pImage').value = product.image || '';
  document.getElementById('formSubmitBtn').textContent = 'Save changes';
  document.getElementById('formCancelBtn').hidden = false;
  document.getElementById('productForm').scrollIntoView({ behavior: 'smooth' });
}

function cancelEdit() {
  document.getElementById('productForm').reset();
  document.getElementById('editId').value = '';
  document.getElementById('formSubmitBtn').textContent = 'Add product';
  document.getElementById('formCancelBtn').hidden = true;
}

function deleteProduct(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;
  if (!confirm('Delete "' + product.name + '"? This cannot be undone.')) return;
  products = products.filter(p => p.id !== id);
  saveProducts(products);
  delete cart[id];
  saveCart(cart);
  renderAdminTable();
  renderProducts(document.getElementById('searchInput').value);
  renderCart();
  showToast('Product deleted');
}

function handleProductFormSubmit(e) {
  e.preventDefault();
  const editId = document.getElementById('editId').value;
  const data = {
    name: document.getElementById('pName').value.trim(),
    category: document.getElementById('pCategory').value.trim(),
    price: parseFloat(document.getElementById('pPrice').value),
    stock: parseInt(document.getElementById('pStock').value, 10),
    desc: document.getElementById('pDesc').value.trim(),
    image: document.getElementById('pImage').value.trim(),
  };
  if (!data.name || isNaN(data.price) || isNaN(data.stock)) {
    showToast('Please fill in all required fields');
    return;
  }

  if (editId) {
    const product = products.find(p => p.id === editId);
    Object.assign(product, data);
    showToast('Product updated');
  } else {
    products.push({ id: 'p' + Date.now(), ...data });
    showToast('Product added');
  }
  saveProducts(products);
  cancelEdit();
  renderAdminTable();
  renderProducts(document.getElementById('searchInput').value);
}

/* ============================================================
   VIEW SWITCHING
   ============================================================ */
function switchView(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  renderProducts();
  renderCart();
  renderOrdersList();
  renderAdminTable();

  document.getElementById('mainTabs').addEventListener('click', e => {
    const btn = e.target.closest('.tab-btn');
    if (btn) switchView(btn.dataset.view);
  });

  document.getElementById('searchInput').addEventListener('input', e => renderProducts(e.target.value));

  document.getElementById('cartToggle').addEventListener('click', openCart);
  document.getElementById('closeCart').addEventListener('click', closeCartDrawer);
  document.getElementById('drawerOverlay').addEventListener('click', closeCartDrawer);
  document.getElementById('checkoutBtn').addEventListener('click', placeOrder);

  document.getElementById('trackBtn').addEventListener('click', () => {
    trackOrder(document.getElementById('trackInput').value);
  });
  document.getElementById('trackInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') trackOrder(e.target.value);
  });

  document.getElementById('productForm').addEventListener('submit', handleProductFormSubmit);
  document.getElementById('formCancelBtn').addEventListener('click', cancelEdit);
});