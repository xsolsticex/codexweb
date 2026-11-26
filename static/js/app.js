// Introduce las coordenadas en grados decimales como { latitude: 0, longitude: 0 }.
const STORE_COORDINATES = { latitude: 42.42764890858821, longitude: -8.64867967123562 };

const $ = (s) => document.querySelector(s),
  money = (n) =>
    new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n / 100),
  esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
let products = [],
  filter = 'Todas',
  cart = {};
try {
  const saved = JSON.parse(localStorage.getItem('codex-cart') || '{}');
  for (const [id, q] of Object.entries(saved))
    if (/^\d+$/.test(id) && Number.isInteger(q) && q > 0 && q <= 99) cart[id] = q;
} catch { }
async function api(path, method = 'GET', data) {
  const r = await fetch('/api/' + path, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const raw = await r.text();
  let result = {};
  try {
    result = JSON.parse(raw);
  } catch { }
  if (!r.ok) throw Error(result.error || 'No se pudo completar la operación');
  return result;
}
let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').style.display = 'none'), 3500);
}
function persist() {
  try {
    localStorage.setItem('codex-cart', JSON.stringify(cart));
  } catch { }
  renderCart();
}
async function load() {
  products = await api('products');
  render();
  renderCart();
}
function imageCredit(p) {
  if (!p.image_source) return '';
  return `<div class="photo-credit"><a href="${esc(p.image_source)}" target="_blank" rel="noopener noreferrer">Foto: ${esc(p.image_credit)}</a>${p.image_license_url ? ` · <a href="${esc(p.image_license_url)}" target="_blank" rel="noopener noreferrer">${esc(p.image_license)}</a>` : ''}</div>`;
}
function productCard(product) {
  const pack = product.kind === 'pack';
  const name = esc(product.name);
  const style = esc(product.style);
  const color = /^#[0-9a-f]{6}$/i.test(product.color) ? product.color : '#b77c35';
  const image = product.image
    ? `<button class="photo-zoom" type="button" aria-label="Ampliar foto de ${name}" aria-haspopup="dialog"><img class="beer-photo" src="${esc(product.image)}" alt="${name}" loading="lazy"></button>`
    : pack
      ? '<span class="pack-placeholder" aria-hidden="true">BEER<br>CODEX ★</span>'
      : `<div class="can" style="--beer:${color}"><div class="can-label"><small>THE BEER CODEX</small><b>${name}</b><span>${style}</span></div></div>`;
  const details = pack
    ? ''
    : `<span class="details">${style} · ${esc(product.abv_label || product.abv + '%')} vol. · ${product.volume ? product.volume + ' ml' : 'Formato por confirmar'}</span>`;
  const availability = !pack && !product.volume ? 'Pendiente de completar' : 'Sin existencias';
  return `
    <article>
      <div class="product-image"><span class="badge">${esc(product.style.toUpperCase())}</span>${image}</div>
      ${imageCredit(product)}
      <div class="product-meta">
        <div><span class="brewery">${esc(product.brewery)}</span><h3>${name}</h3>${details}</div>
        <span class="price">${money(product.price)}</span>
      </div>
      <p class="description">${esc(product.description)}</p>
      <button class="add" data-add="${product.id}" ${product.stock ? '' : 'disabled'}>
        ${product.stock ? 'Añadir al carrito' : availability} <span>+</span>
      </button>
    </article>`;
}
function render() {
  const search = $('#search').value.trim().toLowerCase();
  const sort = $('#sort').value;
  const beers = products.filter((product) => product.kind !== 'pack');
  const styles = ['Todas', ...new Set(beers.map((p) => p.style))];
  if (!styles.includes(filter)) filter = 'Todas';
  $('#styles').innerHTML = styles
    .map(
      (s) =>
        `<button data-filter="${esc(s)}" class="${filter === s ? 'active' : ''}" aria-pressed="${filter === s}">${esc(s)}</button>`,
    )
    .join('');
  const list = beers.filter(
    (p) =>
      (filter === 'Todas' || p.style === filter) &&
      `${p.name} ${p.brewery} ${p.style}`.toLowerCase().includes(search),
  );
  if (sort !== 'default') list.sort((a, b) => (sort === 'asc' ? 1 : -1) * (a.price - b.price));
  $('#products').innerHTML = list.map(productCard).join('');
  const packs = products.filter((product) => product.kind === 'pack');
  $('#packProducts').innerHTML = packs.map(productCard).join('');
  $('#packsStatus').textContent = packs.length ? '' : 'Todavía no hay packs en el catálogo.';
  const status = list.length === 1 ? '1 cerveza' : `${list.length} cervezas`;
  if ($('#catalogStatus').textContent !== status) $('#catalogStatus').textContent = status;
  $('#clearFilters').hidden = filter === 'Todas' && !search && sort === 'default';
}
function cartLines() {
  return Object.entries(cart)
    .map(([id, q]) => ({ p: products.find((p) => p.id === +id), q }))
    .filter((x) => x.p);
}
function totals() {
  let subtotal = cartLines().reduce((a, { p, q }) => a + p.price * q, 0);
  return {
    subtotal,
    shipping: subtotal >= 6000 || !subtotal ? 0 : 490,
    total: subtotal + (subtotal >= 6000 || !subtotal ? 0 : 490),
  };
}
function renderCart() {
  const lines = cartLines();
  $('#count').textContent = lines.reduce((s, x) => s + x.q, 0);
  $('#cartItems').innerHTML = lines.length
    ? lines
      .map(
        ({ p, q }) =>
          `<div class="cart-row"><div><h3>${esc(p.name)}</h3><small>${money(p.price)} · ${p.stock} disponibles</small></div><button data-qty="${p.id}" data-delta="-1" aria-label="Quitar una ${esc(p.name)}">−</button><span>${q}</span><button data-qty="${p.id}" data-delta="1" aria-label="Añadir una ${esc(p.name)}">+</button><button data-remove="${p.id}" aria-label="Eliminar ${esc(p.name)}">✕</button></div>`,
      )
      .join('')
    : '<p>Tu próxima cerveza favorita te espera. Explora el catálogo para empezar.</p>';
  const t = totals();
  $('#cartSummary').innerHTML = lines.length
    ? `<div class="summary-line"><span>Subtotal</span><span>${money(t.subtotal)}</span></div><div class="summary-line"><span>Envío en España</span><span>${t.shipping ? money(t.shipping) : 'Gratis'}</span></div><div class="summary-line"><strong>Total</strong><strong>${money(t.total)}</strong></div>`
    : '';
  $('#checkoutButton').disabled = !lines.length;
}
$('#styles').onclick = (e) => {
  const b = e.target.closest('[data-filter]');
  if (b) {
    filter = b.dataset.filter;
    render();
  }
};
$('#search').oninput = render;
$('#sort').onchange = render;
$('#clearFilters').onclick = () => {
  filter = 'Todas';
  $('#search').value = '';
  $('#sort').value = 'default';
  $('#search').focus();
  render();
};
$('#products').onclick = $('#packProducts').onclick = (e) => {
  const photoButton = e.target.closest('.photo-zoom');
  if (photoButton) {
    const thumbnail = photoButton.querySelector('img');
    $('#photoTitle').textContent = thumbnail.alt;
    $('#enlargedPhoto').src = thumbnail.src;
    $('#enlargedPhoto').alt = `Foto de ${thumbnail.alt}`;
    $('#photoViewer').showModal();
    return;
  }
  const b = e.target.closest('[data-add]');
  if (!b) return;
  const p = products.find((p) => p.id === +b.dataset.add);
  if ((cart[p.id] || 0) >= Math.min(p.stock, 99)) return toast('Has alcanzado el stock disponible');
  cart[p.id] = (cart[p.id] || 0) + 1;
  persist();
  toast(`En el carrito: ${p.name}`);
};
$('#cartButton').onclick = () => $('#cart').showModal();
document
  .querySelectorAll('[data-close]')
  .forEach((b) => (b.onclick = () => $('#' + b.dataset.close).close()));
$('#cartItems').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.remove) delete cart[b.dataset.remove];
  else if (b.dataset.qty) {
    const id = b.dataset.qty,
      p = products.find((p) => p.id === +id),
      next = cart[id] + Number(b.dataset.delta);
    if (next > Math.min(p.stock, 99)) return toast('No quedan más unidades disponibles');
    if (next <= 0) delete cart[id];
    else cart[id] = next;
  }
  persist();
};
$('#checkoutButton').onclick = () => {
  $('#cart').close();
  $('#checkoutTotal').textContent = 'Total del pedido: ' + money(totals().total);
  $('#checkoutStatus').textContent = '';
  $('#checkout').showModal();
};
$('#checkoutForm').onsubmit = async (e) => {
  e.preventDefault();
  const form = e.currentTarget,
    button = form.querySelector('button');
  button.disabled = true;
  try {
    const fields = Object.fromEntries(new FormData(form));
    const order = await api('orders', 'POST', {
      customer: fields,
      adult: fields.adult === 'on',
      items: cartLines().map(({ p, q }) => ({ id: p.id, quantity: q })),
    });
    cart = {};
    persist();
    form.reset();
    $('#checkoutStatus').textContent =
      `Pedido ${order.id} registrado. Total: ${money(order.total)}. Pendiente de pago; no se ha realizado ningún cobro. Conserva esta referencia. La tienda debe gestionar el pago antes del envío. ${order.email_status === 'queued' ? 'Te enviaremos un correo con el resumen del pedido. Revisa también la carpeta de spam.' : 'El correo de confirmación no está disponible en este momento. Guarda esta referencia para cualquier gestión.'}`;
    await load();
    button.hidden = true;
  } catch (err) {
    $('#checkoutStatus').textContent = err.message;
  } finally {
    button.disabled = false;
  }
};
$('#checkoutButton').addEventListener('click', () => {
  $('#checkoutForm button').hidden = false;
});
async function session() {
  const s = await api('session');
  $('#login').hidden = s.authenticated;
  $('#dashboard').hidden = !s.authenticated;
  if (!s.configured)
    $('#loginStatus').textContent =
      'Para activar este panel, configura ADMIN_PASSWORD en el servidor. Consulta README.md.';
  if (s.authenticated) await dashboard();
}
async function dashboard() {
  await load();
  renderAdminProducts();
  const orders = await api('orders');
  $('#orders').innerHTML = orders.length
    ? orders
      .map((o) => {
        const c = JSON.parse(o.customer),
          items = JSON.parse(o.items);
        return `<article class="order"><h3>${esc(o.id)} · ${money(o.total)}</h3><small>${new Date(o.created * 1000).toLocaleString('es-ES')} · ${o.status === 'pending_payment' ? 'Pendiente de pago' : esc(o.status)}</small><p class="order-email-status">${orderEmailStatus(o)}</p><p>${esc(c.name)} · ${esc(c.email)}<br>${esc(c.address)}, ${esc(c.postal)} ${esc(c.city)} · España</p>${items.map((i) => `<div>${i.quantity} × ${esc(i.name)} · ${money(i.price * i.quantity)}</div>`).join('')}${o.status === 'pending_payment' ? `<button class="cancel-order" data-cancel-order="${esc(o.id)}">Cancelar y eliminar pedido</button>` : ''}</article>`;
      })
      .join('')
    : '<p class="muted">Todavía no hay pedidos.</p>';
}
$('#login').onsubmit = async (e) => {
  e.preventDefault();
  const form = e.currentTarget,
    button = form.querySelector('button');
  button.disabled = true;
  $('#loginStatus').textContent = '';
  try {
    await api('login', 'POST', { password: new FormData(form).get('password') });
    form.reset();
    await session();
  } catch (err) {
    $('#loginStatus').textContent = err.message;
  } finally {
    button.disabled = false;
  }
};
$('#logout').onclick = async () => {
  await api('logout', 'POST');
  await session();
};
$('#changePassword').onclick = () => {
  $('#passwordForm').reset();
  $('#passwordStatus').textContent = '';
  $('#passwordDialog').showModal();
};
$('#passwordDialog').addEventListener('close', () => $('#passwordForm').reset());
$('#passwordForm').onsubmit = async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const button = form.querySelector('button');
  const status = $('#passwordStatus');
  const { current_password, new_password, confirmation } = Object.fromEntries(new FormData(form));
  if (new_password !== confirmation) {
    status.textContent = 'Las contraseñas nuevas no coinciden.';
    form.elements.confirmation.focus();
    return;
  }
  status.textContent = '';
  button.disabled = true;
  try {
    await api('admin/password', 'POST', { current_password, new_password });
    $('#passwordDialog').close();
    $('#dashboard').hidden = true;
    $('#login').hidden = false;
    $('#loginStatus').textContent = 'Contraseña guardada. Vuelve a iniciar sesión.';
    $('#login input[name="password"]').focus();
  } catch (err) {
    status.textContent = err.message;
  } finally {
    button.disabled = false;
  }
};
let editorImage = '',
  imageData = '',
  previewUrl = '';
function previewImage(source) {
  $('#imagePreview').hidden = !source;
  $('#removeImage').hidden = !source;
  if (source) $('#imagePreview').src = source;
  else $('#imagePreview').removeAttribute('src');
}
$('#productImage').onchange = () => {
  const file = $('#productImage').files[0];
  $('#imageStatus').textContent = '';
  imageData = '';
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  if (!file) {
    previewImage(editorImage);
    return;
  }
  if (
    file.size > 4 * 1024 * 1024 ||
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  ) {
    $('#imageStatus').textContent = 'Elige una imagen JPG, PNG o WebP de hasta 4 MB.';
    $('#productImage').value = '';
    previewImage(editorImage);
    return;
  }
  previewUrl = URL.createObjectURL(file);
  previewImage(previewUrl);
};
$('#removeImage').onclick = () => {
  editorImage = '';
  imageData = '';
  $('#productImage').value = '';
  $('#imageStatus').textContent = '';
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = '';
  previewImage('');
};
function edit(p, kind = p?.kind || 'beer') {
  editorImage = p?.image || '';
  imageData = '';
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = '';
  $('#imageStatus').textContent = '';
  previewImage(editorImage);
  const form = $('#productForm');
  form.reset();
  form.elements.id.value = '';
  if (p)
    for (const [key, value] of Object.entries(p))
      if (form.elements[key]) form.elements[key].value = key === 'price' ? value / 100 : value;
  form.elements.kind.value = kind;
  const pack = kind === 'pack';
  for (const key of ['brewery', 'style', 'abv', 'abv_label', 'volume']) {
    const field = form.elements[key];
    field.disabled = pack;
    field.closest('label').hidden = pack;
  }
  $('#editorTitle').textContent = pack ? (p ? 'Editar pack' : 'Nuevo pack') : (p ? 'Editar cerveza' : 'Nueva cerveza');
  $('#productDescriptionLabel').textContent = pack ? 'Descripción y contenido del pack' : 'Descripción';
  $('#saveProduct').textContent = pack ? 'Guardar pack ↗' : 'Guardar cerveza ↗';
  $('#editorStatus').textContent =
    !pack && p && !p.volume ? 'Completa el volumen y las existencias para ponerla a la venta.' : '';
  $('#editor').showModal();
}
$('#newProduct').onclick = () => edit();
$('#newPack').onclick = () => edit(null, 'pack');
$('#adminProducts').onclick = $('#adminPacks').onclick = async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.edit) edit(products.find((p) => p.id === +b.dataset.edit));
  if (
    b.dataset.delete &&
    confirm('¿Eliminar este producto del catálogo? Los pedidos existentes se conservarán.')
  )
    try {
      await api('products/' + b.dataset.delete, 'DELETE');
      await dashboard();
    } catch (err) {
      toast(err.message);
    }
};
$('#productForm').onsubmit = async (e) => {
  e.preventDefault();
  const form = e.currentTarget,
    button = form.querySelector('button[type=submit]') || form.querySelector('.primary');
  const d = Object.fromEntries(new FormData(form)),
    id = d.id;
  delete d.id;
  for (const k of ['price', 'stock', 'abv', 'volume']) if (k in d) d[k] = Number(d[k]);
  d.price = Math.round(d.price * 100);
  button.disabled = true;
  try {
    const file = $('#productImage').files[0];
    d.image = editorImage;
    if (file) {
      const encoded = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(Error('No se pudo leer la imagen'));
        reader.readAsDataURL(file);
      });
      d.image_data = encoded;
    }
    await api('products' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', d);
    $('#editor').close();
    await dashboard();
    toast(d.kind === 'pack' ? 'Pack guardado' : 'Cerveza guardada');
  } catch (err) {
    $('#editorStatus').textContent = err.message;
  } finally {
    button.disabled = false;
  }
};
function adminProductRow(product) {
  return `<div class="admin-row"><strong>${esc(product.name)}</strong><span>${money(product.price)}</span><span>${product.stock} uds.</span><button type="button" data-edit="${product.id}">Editar</button><button type="button" data-delete="${product.id}">Eliminar</button></div>`;
}
function renderStoreMap(coordinates) {
  if (!coordinates) return;
  const { latitude, longitude } = coordinates;
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  ) return;

  const point = `${latitude},${longitude}`;
  const embedParams = new URLSearchParams({ q: point, z: '16', output: 'embed' });
  const map = $('#locationMap');
  map.src = `https://www.google.com/maps?${embedParams}`;
  map.hidden = false;
  const directions = $('#locationDirections');
  const searchParams = new URLSearchParams({ api: '1', query: point });
  directions.href = `https://www.google.com/maps/search/?${searchParams}`;
  directions.hidden = false;
  $('#locationPending').hidden = true;
}

if (location.pathname === '/admin') {
  $('#store').hidden = true;
  $('#admin').hidden = false;
  session().catch((err) => toast(err.message));
} else {
  renderStoreMap(STORE_COORDINATES);
  load().catch(() => {
    $('#catalogStatus').textContent =
      'No se pudo cargar el catálogo. Comprueba la conexión y recarga la página.';
  });
}

$('#orders').onclick = async (e) => {
  const button = e.target.closest('[data-cancel-order]');
  if (!button) return;
  const id = button.dataset.cancelOrder;
  if (
    !confirm(
      `¿Cancelar y eliminar definitivamente el pedido ${id}? Sus unidades volverán al stock. Esta acción no se puede deshacer.`,
    )
  )
    return;
  button.disabled = true;
  try {
    await api('orders/' + encodeURIComponent(id), 'DELETE');
    await dashboard();
    toast('Pedido cancelado y eliminado. Stock devuelto.');
  } catch (err) {
    toast(err.message);
  } finally {
    button.disabled = false;
  }
};

function renderAdminProducts() {
  const normalize = (value) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const query = normalize($('#adminSearch').value.trim());
  const beers = products.filter((product) => product.kind !== 'pack');
  const packs = products.filter((product) => product.kind === 'pack');
  $('#adminPacks').innerHTML = packs.map(adminProductRow).join('') || '<p class="muted">Todavía no has añadido ningún pack.</p>';
  const filtered = beers.filter((p) =>
    normalize(`${p.name} ${p.brewery} ${p.style}`).includes(query),
  );
  const groups = new Map();
  for (const p of filtered) {
    if (!groups.has(p.style)) groups.set(p.style, []);
    groups.get(p.style).push(p);
  }
  $('#adminProducts').innerHTML =
    [...groups]
      .sort(([a], [b]) => a.localeCompare(b, 'es'))
      .map(
        ([style, group]) =>
          `<section class="admin-style-group"><h3>${esc(style)} <span>${group.length} ${group.length === 1 ? 'cerveza' : 'cervezas'}</span></h3>${group.map(adminProductRow).join('')}</section>`,
      )
      .join('') || '<p class="muted">No hay cervezas que coincidan con la búsqueda.</p>';
  $('#adminSearchStatus').textContent = `${filtered.length} de ${beers.length} cervezas`;
}
$('#adminSearch').oninput = renderAdminProducts;
$('#clearAdminSearch').onclick = () => {
  $('#adminSearch').value = '';
  renderAdminProducts();
  $('#adminSearch').focus();
};

function orderEmailStatus(order) {
  if (order.email_status === 'sent') return 'Correo de confirmación enviado';
  if (order.email_status === 'not_configured')
    return 'Correo pendiente: configura el servicio de correo en el servidor';
  if (order.email_status === 'processing') return 'Enviando correo de confirmación';
  if (order.email_status === 'pending')
    return order.email_attempts > 0
      ? 'Correo pendiente: se reintentará el envío'
      : 'Correo de confirmación en cola';
  return 'Sin correo de confirmación (pedido anterior)';
}
