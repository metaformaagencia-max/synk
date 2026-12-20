/* SYNK shop – prototipo estático (sin backend). Carrito, cupón y pedidos viven en localStorage. */
const CFG = {
  links: { home: 'https://metaformaagencia-max.github.io/synk/index.html' }, // la tienda va en la carpeta tienda/, junto al index.html del sitio
  shipping: 5000, freeFrom: 150000,
  coupon: { code: 'WELCOMETOSYNK', pct: 15, from: '2026-03-27', to: '2027-03-27' }
};
const P = window.PRODUCTS, $ = s => document.querySelector(s), app = $('#app');
const money = n => '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
let cart = load('synk_cart', []), applied = load('synk_coupon', null), used = load('synk_coupon_used', false);
const persist = () => { save('synk_cart', cart); save('synk_coupon', applied); $('#badge').textContent = cart.reduce((a, i) => a + i.q, 0) };

/* ---------- carrito ---------- */
function resolve(i) {
  const p = P.find(x => x.id === i.p); if (!p) return null;
  const v = p.variants?.find(x => x.id === i.v);
  return { ...i, p, v, name: p.name + (v ? ' – ' + v.label : ''), price: v ? v.price : p.price, img: (v && v.image) || p.images[0] };
}
const lines = () => cart.map(resolve).filter(Boolean);
function couponCheck(code) {
  const c = CFG.coupon, today = new Date().toISOString().slice(0, 10);
  if (code.trim().toUpperCase() !== c.code) return 'Coupon "' + esc(code) + '" does not exist.';
  if (today < c.from || today > c.to) return 'This coupon has expired.';
  if (used) return 'This coupon was already used (single use).';
  return null;
}
function totals() {
  const sub = lines().reduce((a, l) => a + l.price * l.q, 0);
  const disc = applied ? Math.round(sub * CFG.coupon.pct) / 100 : 0;
  const ship = !sub || sub - disc >= CFG.freeFrom ? 0 : CFG.shipping;
  return { sub, disc, ship, total: sub - disc + ship };
}
function add(pid, vid, q = 1) {
  const it = cart.find(i => i.p === pid && i.v === vid);
  it ? it.q += q : cart.push({ p: pid, v: vid, q });
  persist(); drawer(true);
}
const setQ = (k, d) => { const i = cart[k]; i.q = Math.max(1, i.q + d); persist(); route(); drawer() };
const del = k => { cart.splice(k, 1); persist(); route(); drawer() };
function applyCoupon(code) {
  const err = couponCheck(code);
  if (err) return err;
  applied = CFG.coupon.code; persist(); return null;
}
const totalsHTML = t => `
  <div class="tot"><span>Subtotal</span><span>${money(t.sub)}</span></div>
  ${t.disc ? `<div class="tot disc"><span>Coupon ${CFG.coupon.code} (−${CFG.coupon.pct}%)</span><span>−${money(t.disc)}</span></div>` : ''}
  <div class="tot"><span>Shipping</span><span>${t.ship ? money(t.ship) : 'Free'}</span></div>
  <div class="tot big"><span>Total</span><span>${money(t.total)}</span></div>`;
const qtyHTML = (k, q) => `<div class="qty"><button data-q="${k},-1">−</button><span>${q}</span><button data-q="${k},1">+</button></div>`;

/* ---------- drawer (mini carrito) ---------- */
function drawer(open) {
  const L = lines(), d = $('#drawer');
  d.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Your cart</h2><button class="link" data-close>Close</button></div>
  <div class="list">${L.length ? L.map(l => `<div class="line"><img src="${l.img}" alt=""><div><b>${esc(l.name)}</b>${qtyHTML(cart.indexOf(cart.find(c => c.p === l.p.id && c.v === l.v?.id)), l.q)}</div><div style="text-align:right">${money(l.price * l.q)}<br><button class="link" data-del="${cart.findIndex(c => c.p === l.p.id && c.v === l.v?.id)}">Remove</button></div></div>`).join('') : '<p class="muted">Your cart is empty.</p>'}</div>
  ${L.length ? `<div class="tot big"><span>Subtotal</span><span>${money(totals().sub)}</span></div><div class="row" style="margin-top:12px"><a class="btn ghost" href="#/cart" data-close>View cart</a><a class="btn" href="#/checkout" data-close>Checkout</a></div>` : '<a class="btn" href="#/" data-close>Return to shop</a>'}`;
  if (open !== undefined) { d.classList.toggle('on', !!open); $('#scrim').classList.toggle('on', !!open) }
}

/* ---------- vistas ---------- */
let F = { cat: 'All', tag: 'All', sort: 'default' };
const card = p => {
  const v = p.variants;
  return `<article class="card"><a href="#/p/${p.slug}"><img src="${p.images[0]}" alt="${esc(p.name)}" loading="lazy"><h3>${esc(p.name)}</h3></a>
  <p class="price">${v && new Set(v.map(x => x.price)).size > 1 ? 'From ' : ''}${money(p.price)}</p>
  ${v ? `<a class="btn" href="#/p/${p.slug}">Select options</a>` : `<button class="btn" data-add="${p.id}">Add to cart</button>`}</article>`;
};
function gridHTML() {
  let L = P.filter(p => (F.cat === 'All' || p.cat === F.cat) && (F.tag === 'All' || p.tag === F.tag));
  if (F.sort === 'asc') L = [...L].sort((a, b) => a.price - b.price);
  if (F.sort === 'desc') L = [...L].sort((a, b) => b.price - a.price);
  return L.length ? L.map(card).join('') : '<p class="muted">No products match.</p>';
}
function shop() {
  const cats = ['All', ...new Set(P.map(p => p.cat))], tags = ['All', ...new Set(P.map(p => p.tag).filter(Boolean))];
  app.innerHTML = `<h1>Shop</h1><p class="muted">Prototype store · try the coupon <b>${CFG.coupon.code}</b> for ${CFG.coupon.pct}% off.</p>
  <div class="bar">${cats.map(c => `<button class="pill ${F.cat === c ? 'on' : ''}" data-cat="${c}">${c}</button>`).join('')}
  <select id="tag">${tags.map(t => `<option ${F.tag === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
  <select id="sort"><option value="default">Default sorting</option><option value="asc" ${F.sort === 'asc' ? 'selected' : ''}>Price: low to high</option><option value="desc" ${F.sort === 'desc' ? 'selected' : ''}>Price: high to low</option></select></div>
  <div class="grid" id="grid">${gridHTML()}</div>`;
  if (!load('synk_welcome', false)) { save('synk_welcome', true); welcome() }
}
function welcome() {
  const m = $('#modal'); m.classList.add('on');
  m.innerHTML = `<div class="box"><h2>Enjoy our welcome gift!</h2><p>${CFG.coupon.pct}% OFF on the entire store.<br>Single use.</p><div class="code">${CFG.coupon.code}</div><br><button class="btn" id="copy">Copy code</button> <button class="btn ghost" data-close>Close</button></div>`;
}
function product(slug) {
  const p = P.find(x => x.slug === slug); if (!p) return shop();
  let sel = null, img = p.images[0];
  const draw = () => {
    const price = sel ? sel.price : p.price, ok = !p.variants || sel;
    app.innerHTML = `<p><a href="#/" class="muted">← Shop</a> / <span class="muted">${p.cat}</span></p><div class="prod"><div>
      <img class="main-img" src="${img}" alt="${esc(p.name)}"><div class="thumbs">${p.images.map(s => `<img src="${s}" class="${s === img ? 'on' : ''}" data-img="${s}" alt="">`).join('')}</div></div>
      <div><h1>${esc(p.name)}</h1><p class="price" style="font-size:22px;margin:4px 0">${p.variants && !sel && new Set(p.variants.map(x => x.price)).size > 1 ? 'From ' : ''}${money(price)}</p>
      ${p.short && !p.short.startsWith('"') ? `<p>${esc(p.short)}</p>` : ''}
      ${p.variants ? `<label>${esc(p.attr)}</label><div class="opts">${p.variants.map(v => `<button class="opt ${sel === v ? 'on' : ''}" data-v="${v.id}" ${v.stock ? '' : 'disabled'}>${esc(v.label)}${v.stock ? '' : ' (sold out)'}</button>`).join('')}</div>` : ''}
      <div class="row"><div class="qty"><button data-pq="-1">−</button><span id="pq">1</span><button data-pq="1">+</button></div><button class="btn" id="addp" ${ok ? '' : 'disabled'}>${ok ? 'Add to cart' : 'Select an option'}</button></div>
      <p class="muted" style="font-size:13px">Category: ${p.sub || p.cat}${p.tag ? ' · ' + p.tag : ''}</p>
      <h2>Description</h2><div class="desc">${p.desc || esc(p.short)}</div></div></div>
      <h2 style="margin-top:40px">Related products</h2><div class="grid">${P.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 4).map(card).join('')}</div>`;
    app.querySelectorAll('[data-img]').forEach(e => e.onclick = () => { img = e.dataset.img; draw() });
    app.querySelectorAll('[data-v]').forEach(e => e.onclick = () => { sel = p.variants.find(v => v.id == e.dataset.v); if (sel.image) img = sel.image; draw() });
    app.querySelectorAll('[data-pq]').forEach(e => e.onclick = () => { const s = $('#pq'); s.textContent = Math.max(1, +s.textContent + +e.dataset.pq) });
    $('#addp').onclick = () => add(p.id, sel?.id, +$('#pq').textContent);
  };
  draw();
}
function cartView() {
  const L = lines(), t = totals();
  if (!L.length) { app.innerHTML = '<h1>Cart</h1><p>Your cart is currently empty.</p><a class="btn" href="#/">Return to shop</a>'; return }
  app.innerHTML = `<h1>Cart</h1><div class="two"><div class="box">${cart.map((c, k) => { const l = resolve(c); return `<div class="line"><img src="${l.img}" alt=""><div><b>${esc(l.name)}</b><span class="muted">${money(l.price)}</span><br>${qtyHTML(k, l.q)}</div><div style="text-align:right">${money(l.price * l.q)}<br><button class="link" data-del="${k}">Remove</button></div></div>` }).join('')}</div>
  <div class="box"><h2 style="margin-top:0">Cart totals</h2><div class="row" style="flex-wrap:nowrap"><input id="cc" placeholder="Coupon code" value="${applied || ''}"><button class="btn ghost" id="apply">Apply</button></div><div class="msg" id="cmsg">${applied ? '<span class="ok">Coupon applied.</span>' : ''}</div>
  ${totalsHTML(t)}<a class="btn" style="display:block;margin-top:14px" href="#/checkout">Proceed to checkout</a></div></div>`;
  $('#apply').onclick = () => {
    const e = applyCoupon($('#cc').value);
    if (e) { $('#cmsg').className = 'msg err'; $('#cmsg').textContent = e } else cartView();
  };
}
function checkout() {
  const L = lines(), t = totals();
  if (!L.length) { location.hash = '#/cart'; return }
  const f = (id, lab, type = 'text', cls = '') => `<div class="${cls}"><label for="${id}">${lab}</label><input id="${id}" name="${id}" type="${type}" required></div>`;
  app.innerHTML = `<h1>Checkout</h1><form id="co" class="two"><div class="box"><h2 style="margin-top:0">Billing & shipping</h2><div class="fields">
  ${f('nombre', 'First name')}${f('apellido', 'Last name')}${f('email', 'Email', 'email', 'full')}${f('tel', 'Phone', 'tel', 'full')}${f('dir', 'Address', 'text', 'full')}${f('ciudad', 'City')}${f('cp', 'Postcode')}</div>
  <h2>Payment</h2>
  <label class="pay"><input type="radio" name="pay" value="Credit card" checked> Credit / debit card</label>
  <div id="cardf" class="fields" style="margin-bottom:10px"><div class="full"><label>Card number</label><input value="4242 4242 4242 4242"></div><div><label>Expiry</label><input value="12/30"></div><div><label>CVC</label><input value="123"></div></div>
  <label class="pay"><input type="radio" name="pay" value="Mercado Pago"> Mercado Pago</label>
  <label class="pay"><input type="radio" name="pay" value="Bank transfer"> Bank transfer</label>
  <div class="note">This is a simulation: no payment is processed and no data leaves your browser.</div></div>
  <div class="box"><h2 style="margin-top:0">Your order</h2>${L.map(l => `<div class="tot"><span>${esc(l.name)} × ${l.q}</span><span>${money(l.price * l.q)}</span></div>`).join('')}<hr style="border:0;border-top:1px solid var(--line)">${totalsHTML(t)}<button class="btn" style="width:100%;margin-top:14px">Place order</button></div></form>`;
  document.querySelectorAll('[name=pay]').forEach(r => r.onchange = () => $('#cardf').style.display = r.value === 'Credit card' ? '' : 'none');
  $('#co').onsubmit = e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target)), id = 'SYNK-' + Date.now().toString().slice(-6);
    const orders = load('synk_orders', []);
    orders.push({ id, date: new Date().toLocaleString('en-GB'), items: L.map(l => ({ name: l.name, q: l.q, price: l.price })), t, cust: d, coupon: applied });
    save('synk_orders', orders);
    if (applied) { used = true; save('synk_coupon_used', true) }
    cart = []; applied = null; persist(); location.hash = '#/order/' + id;
  };
}
function order(id) {
  const o = load('synk_orders', []).find(x => x.id === id);
  if (!o) { location.hash = '#/'; return }
  app.innerHTML = `<div class="box" style="max-width:640px;margin:auto"><div class="ok-ico">✓</div><h1 style="text-align:center">Thank you! Your order has been received.</h1>
  <p class="muted" style="text-align:center">Order <b>${o.id}</b> · ${o.date} · ${esc(o.cust.pay)}</p>
  ${o.items.map(i => `<div class="tot"><span>${esc(i.name)} × ${i.q}</span><span>${money(i.price * i.q)}</span></div>`).join('')}${totalsHTML(o.t).replace(/Coupon [A-Z]+/, 'Coupon ' + (o.coupon || ''))}
  <p style="margin-top:16px"><b>Shipping to:</b> ${esc(o.cust.nombre)} ${esc(o.cust.apellido)}, ${esc(o.cust.dir)}, ${esc(o.cust.ciudad)} (${esc(o.cust.cp)})<br>A confirmation would be sent to ${esc(o.cust.email)}.</p>
  <div class="note">Simulated purchase for demonstration purposes.</div><div style="text-align:center"><a class="btn" href="#/">Continue shopping</a></div></div>`;
}

/* ---------- router y eventos ---------- */
function route() {
  const [, a, b] = location.hash.slice(1).split('/');
  ({ p: () => product(b), cart: cartView, checkout, order: () => order(b) }[a] || shop)();
}
window.addEventListener('hashchange', () => { route(); scrollTo(0, 0) });
document.addEventListener('click', e => {
  const t = e.target.closest('button,a,[data-close]'); if (!t) return;
  const d = t.dataset;
  if (d.add) add(+d.add);
  if (d.q) { const [k, n] = d.q.split(','); setQ(+k, +n) }
  if (d.del !== undefined) del(+d.del);
  if (d.cat) { F.cat = d.cat; shop() }
  if (d.close !== undefined) { drawer(false); $('#modal').classList.remove('on') }
  if (t.id === 'open-cart') drawer(true);
  if (t.id === 'copy') { navigator.clipboard?.writeText(CFG.coupon.code); t.textContent = 'Copied ✓' }
  if (t.id === 'reset') { Object.keys(localStorage).filter(k => k.startsWith('synk_')).forEach(k => localStorage.removeItem(k)); location.hash = '#/'; location.reload() }
});
document.addEventListener('change', e => {
  if (e.target.id === 'tag') { F.tag = e.target.value; $('#grid').innerHTML = gridHTML() }
  if (e.target.id === 'sort') { F.sort = e.target.value; $('#grid').innerHTML = gridHTML() }
});
$('#scrim').onclick = () => { drawer(false) };
$('#modal').onclick = e => { if (e.target.id === 'modal') e.target.classList.remove('on') };
document.querySelectorAll('[data-nav]').forEach(a => a.href = CFG.links[a.dataset.nav]);
persist(); drawer(); route();
