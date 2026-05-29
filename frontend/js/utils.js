/* =============================================
   SÈNÈKURA — Utilities & Shared UI
   ============================================= */

/* ── Toast ── */
function toast(msg, type = '') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = msg;
  container.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

/* ── Sidebar ── */
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const menuBtn = document.getElementById('menuBtn');
  const closeBtn = document.getElementById('sidebarClose');
  if (!sidebar) return;
  function open()  { sidebar.classList.add('open');    overlay.classList.add('visible'); }
  function close() { sidebar.classList.remove('open'); overlay.classList.remove('visible'); }
  menuBtn?.addEventListener('click', open);
  closeBtn?.addEventListener('click', close);
  overlay?.addEventListener('click', close);
}

/* ── Active sidebar link ── */
function setActiveSidebarLink() {
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.sidebar-link').forEach(link => {
    link.classList.remove('active', 'active-au');
    const href = link.getAttribute('href')?.split('/').pop();
    if (href === path) {
      link.classList.add(path.includes('auto') ? 'active-au' : 'active');
    }
  });
}

/* ── Active bottom nav ── */
function setActiveBottomNav() {
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active', 'active-au');
    const href = item.getAttribute('data-href')?.split('/').pop();
    if (href === path) {
      item.classList.add(path.includes('auto') ? 'active-au' : 'active');
    }
  });
}

/* ── Filter pills ── */
function initFilterPills(rowSelector, callback, variant = 'orange') {
  const row = document.querySelector(rowSelector);
  if (!row) return;
  row.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      row.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active', 'active-au'));
      pill.classList.add(variant === 'blue' ? 'active-au' : 'active');
      callback(pill.dataset.filter);
    });
  });
}

/* ── Format number ── */
function fmt(n) {
  return Number(n).toLocaleString('fr-FR');
}

/* ── Build product card (scroll) ── */
function buildProductCardScroll(p) {
  return `
  <div class="product-card product-card-scroll" onclick="toast('🛒 ${p.name} ajouté au panier !')">
    <div class="product-card-img">
      <span style="font-size:2.2rem">${p.e}</span>
      ${p.disc ? `<span class="tag tag-discount" style="position:absolute;top:7px;left:7px">${p.disc}%</span>` : ''}
    </div>
    <div class="product-card-body">
      <p class="product-card-name">${p.name}</p>
      <p class="product-card-shop">${p.shop}</p>
      <p class="product-card-price">${fmt(p.price)} FCFA</p>
      ${p.old ? `<p class="product-card-old">${fmt(p.old)} FCFA</p>` : ''}
      ${p.timer ? `<p class="product-card-timer">⏱ ${p.timer}</p>` : ''}
    </div>
  </div>`;
}

/* ── Build product card (grid) ── */
function buildProductCardGrid(p) {
  return `
  <div class="product-card product-card-grid">
    <div class="product-card-img">
      <span style="font-size:2.6rem">${p.e}</span>
      ${p.disc ? `<span class="tag tag-discount" style="position:absolute;top:7px;left:7px">${p.disc}%</span>` : ''}
    </div>
    <div class="product-card-body">
      <p class="product-card-name">${p.name}</p>
      <p class="product-card-shop">${p.shop}</p>
      <div class="product-card-footer">
        <div>
          <p class="product-card-price">${fmt(p.price)} FCFA</p>
          ${p.old ? `<p class="product-card-old">${fmt(p.old)} FCFA</p>` : ''}
        </div>
        <button class="product-card-add" onclick="event.stopPropagation(); toast('🛒 ${p.name} ajouté !')">+</button>
      </div>
    </div>
  </div>`;
}

/* ── Build car card (grid) ── */
function buildCarCard(c) {
  const badge = c.cond === 'neuf'
    ? `<span class="tag tag-new" style="position:absolute;top:7px;left:7px">NEUF</span>`
    : `<span class="tag tag-occ" style="position:absolute;top:7px;left:7px">OCCASION</span>`;
  return `
  <div class="car-card" onclick="window.location='auto-detail.html?id=${c.id}'">
    <div class="car-card-img">
      <span>${c.e}</span>${badge}
      <span style="position:absolute;top:7px;right:7px;font-size:1.1rem;cursor:pointer" onclick="event.stopPropagation();toast('❤️ Véhicule sauvegardé !')">🤍</span>
    </div>
    <div class="car-card-body">
      <p class="car-card-make">${c.make}</p>
      <p class="car-card-name">${c.name}</p>
      <p class="car-card-specs">${c.year} · ${c.cond==='neuf'?'Neuf':fmt(c.km)+' km'} · ${c.carb}</p>
      <p class="car-card-price">${fmt(c.price)} FCFA</p>
      <div class="car-card-footer">
        <span class="car-card-loc">📍 ${c.loc}</span>
        <button class="car-contact-btn" onclick="event.stopPropagation();toast('📞 Contacter ${c.seller}')">Contacter</button>
      </div>
    </div>
  </div>`;
}

/* ── Build car card (scroll) ── */
function buildCarCardScroll(c) {
  return `
  <div class="car-card car-card-scroll" onclick="window.location='auto-detail.html?id=${c.id}'">
    <div class="car-card-img">
      <span>${c.e}</span>
      <span class="tag ${c.cond==='neuf'?'tag-new':'tag-occ'}" style="position:absolute;top:5px;left:5px;font-size:.6rem">${c.cond==='neuf'?'NEUF':'OCC.'}</span>
    </div>
    <div class="car-card-body">
      <p class="car-card-make">${c.make}</p>
      <p class="car-card-name" style="font-size:.8rem">${c.name.split(' ').slice(0,2).join(' ')}</p>
      <p class="car-card-specs">${c.year} · ${c.carb}</p>
      <p class="car-card-price" style="font-size:.82rem">${(c.price/1000000).toFixed(1)}M FCFA</p>
    </div>
  </div>`;
}

/* ── AI Chat ── */
function initAIChat(containerId, inputId, suggestionsId) {
  const chat = document.getElementById(containerId);
  const input = document.getElementById(inputId);
  if (!chat || !input) return;

  function addUser(msg) {
    chat.innerHTML += `
      <div class="chat-msg user">
        <div class="chat-avatar chat-avatar-user">IB</div>
        <div class="chat-bubble chat-bubble-user">${msg}</div>
      </div>`;
    chat.scrollTop = chat.scrollHeight;
  }

  function addBot(msg) {
    chat.innerHTML += `
      <div class="chat-msg">
        <div class="chat-avatar chat-avatar-bot">🤖</div>
        <div class="chat-bubble chat-bubble-bot">${msg.replace(/\n/g,'<br>')}</div>
      </div>`;
    chat.scrollTop = chat.scrollHeight;
  }

  function showTyping() {
    chat.innerHTML += `
      <div class="chat-msg" id="typing-indicator">
        <div class="chat-avatar chat-avatar-bot">🤖</div>
        <div class="chat-typing"><span></span><span></span><span></span></div>
      </div>`;
    chat.scrollTop = chat.scrollHeight;
  }

  function removeTyping() {
    document.getElementById('typing-indicator')?.remove();
  }

  function send(msg) {
    if (!msg.trim()) return;
    input.value = '';
    addUser(msg);
    showTyping();
    const reply = DB.aiResponses[msg] || '🤖 Analyse en cours sur vos données Sènèkura…\n\nBasé sur votre historique, je recommande de vous concentrer sur la catégorie Mode (+23%) et de vérifier votre stock véhicules avant la fête nationale.';
    setTimeout(() => { removeTyping(); addBot(reply); }, 1400 + Math.random() * 500);
  }

  input.addEventListener('keydown', e => { if (e.key === 'Enter') send(input.value); });
  document.getElementById('chatSendBtn')?.addEventListener('click', () => send(input.value));

  // Suggestions
  const sugRow = document.getElementById(suggestionsId);
  sugRow?.querySelectorAll('.chat-sugg').forEach(btn => {
    btn.addEventListener('click', () => {
      send(btn.textContent.replace(/^[📊🚗🏆🏍️📈⏱✍️]\s*/,''));
      btn.remove();
    });
  });
}

/* ── Bar chart ── */
function buildBarChart(containerId, days, vals, altIdx = -1) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const max = Math.max(...vals);
  el.innerHTML = days.map((d, i) => `
    <div class="bar-col">
      <div class="bar${i === altIdx ? ' alt' : ''}" style="height:${Math.round(vals[i]/max*100)}%"></div>
      <span class="bar-lbl">${d}</span>
    </div>`).join('');
}

/* ── Category bar ── */
function buildCategoryBars(containerId, cats) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = cats.map(c => `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
      <span style="font-size:.78rem;font-weight:700;color:var(--g4);width:46px">${c.name}</span>
      <div style="flex:1;height:8px;background:var(--g2);border-radius:999px;overflow:hidden">
        <div style="height:100%;width:${c.pct}%;background:${c.color};border-radius:999px"></div>
      </div>
      <span style="font-size:.78rem;font-weight:800;color:var(--g4);min-width:28px;text-align:right">${c.pct}%</span>
    </div>`).join('');
}

/* ── Car price estimator ── */
function calcCarEstimate() {
  const m  = document.getElementById('sell-marque')?.value;
  const y  = parseInt(document.getElementById('sell-annee')?.value) || 0;
  const km = parseInt(document.getElementById('sell-km')?.value) || 0;
  const t  = document.getElementById('sell-type')?.value;
  const el = document.getElementById('ai-estimate');
  if (!el) return;
  if (!m || !y) { el.textContent = '— FCFA'; return; }
  let base = DB.carPriceBase[m] || 8000000;
  base *= Math.max(0.3, 1 - (2025 - y) * 0.08);
  base *= Math.max(0.5, 1 - km * 0.000003);
  if (t === 'suv' || t === 'pickup') base *= 1.25;
  if (t === 'minibus') base *= 1.1;
  el.textContent = fmt(Math.round(base / 50000) * 50000) + ' FCFA';
}

/* ── Delivery estimate ── */
let _delayMult = 1.5;
function setDeliveryDelay(mult) { _delayMult = mult; updateDeliveryEstimate(); }
function updateDeliveryEstimate() {
  const w = parseFloat(document.getElementById('weight-input')?.value) || 1;
  const price = Math.round((500 + w * 300) * _delayMult / 50) * 50;
  const el = document.getElementById('delivery-price');
  if (el) el.textContent = fmt(price) + ' FCFA';
}

/* ── Build livreur list ── */
function buildLivreurs(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = DB.livreurs.map(l => `
    <div class="order-card card" style="cursor:pointer" onclick="toast('🏍️ ${l.name} sélectionné !')">
      <div class="order-ico" style="font-size:1.4rem">${l.e}</div>
      <div class="order-info">
        <p class="order-name">${l.name} ${l.rating}</p>
        <p class="order-meta">${l.dist} · ETA ${l.eta}</p>
      </div>
      <span class="status-pill s-live">Libre</span>
    </div>`).join('');
}

/* ── Build services grid ── */
function buildServices(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = DB.services.map(s => `
    <div class="card service-card" onclick="toast('📅 Réservation : ${s.name}')">
      <div class="service-ico">${s.ico}</div>
      <p class="service-name">${s.name}</p>
      <p class="service-info">${s.count}</p>
      <span class="tag tag-tl" style="margin-top:6px;font-size:.65rem">${s.badge}</span>
    </div>`).join('');
}

/* ── Build orders list ── */
function buildOrdersList(containerId, filter = 'tout') {
  const el = document.getElementById(containerId);
  if (!el) return;
  const list = filter === 'tout' ? DB.orders : DB.orders.filter(o => o.status === filter);
  if (!list.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-state-ico">📦</div><p class="empty-state-title">Aucune commande</p><p class="empty-state-sub">Aucune commande dans cette catégorie.</p></div>`;
    return;
  }
  el.innerHTML = list.map(o => `
    <div class="order-card card" style="margin-bottom:8px;cursor:pointer" onclick="toast('📦 ${o.name}')">
      <div class="order-ico ${o.price > 1000000 ? 'order-ico-au' : ''}">${o.e}</div>
      <div class="order-info">
        <p class="order-name">${o.name}</p>
        <p class="order-meta">${o.shop} · ${o.date}</p>
      </div>
      <div class="order-right">
        <p class="order-price">${o.price > 1000000 ? (o.price/1000000).toFixed(1)+'M' : fmt(o.price)} FCFA</p>
        <span class="status-pill s-${o.status}">${o.label}</span>
      </div>
    </div>`).join('');
}

/* ── Profile menu builder ── */
function buildProfileMenu(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const sections = [
    { title: 'Mon compte', items: [
      { ico:'🛍️', txt:'Mes achats',         href:'orders.html' },
      { ico:'🚗', txt:'Mes annonces auto',  href:'auto-sell.html' },
      { ico:'💰', txt:'Portefeuille',        fn:"toast('💰 Solde : 45 200 FCFA')" },
      { ico:'⭐', txt:'Mes avis',            fn:"toast('⭐ 4.8/5 sur 24 avis')" },
    ]},
    { title: 'Auto-Kura', items: [
      { ico:'🚗', txt:'Vendre mon véhicule', href:'auto-sell.html', au:true },
      { ico:'❤️', txt:'Véhicules favoris',   fn:"toast('❤️ 3 véhicules sauvegardés')", au:true },
      { ico:'📊', txt:'Analytics auto',      href:'analytics.html', au:true },
    ]},
    { title: 'Boutique', items: [
      { ico:'🏪', txt:'Gérer ma boutique',  fn:"toast('🏪 Ibra Tech')" },
      { ico:'📊', txt:'Analytics',          href:'analytics.html' },
      { ico:'🤖', txt:'Assistant IA',       href:'ai.html' },
    ]},
    { title: 'Paramètres', items: [
      { ico:'🔔', txt:'Alertes prix auto',  fn:"toast('🔔 Alertes configurées')" },
      { ico:'🌐', txt:'Français / Bambara', fn:"toast('I ni ce !')" },
      { ico:'🔒', txt:'Sécurité',           fn:"toast('Sécurité du compte')" },
      { ico:'🚪', txt:'Déconnexion',        fn:"toast('I ka kɛnɛ !')" },
    ]},
  ];
  el.innerHTML = sections.map(sec => `
    <div class="profile-menu-section">
      <p class="profile-menu-title">${sec.title}</p>
      ${sec.items.map(item => `
        <div class="profile-menu-item" onclick="${item.href ? `window.location='${item.href}'` : item.fn}">
          <div class="pmi-ico ${item.au ? 'pmi-ico-au' : ''}">${item.ico}</div>
          <span class="pmi-txt">${item.txt}</span>
          <span class="pmi-arr">›</span>
        </div>`).join('')}
    </div>`).join('');
}

/* ── Init shared components on DOM ready ── */
document.addEventListener('DOMContentLoaded', () => {
  initSidebar();
  setActiveSidebarLink();
  setActiveBottomNav();
});

/* ── Delivery delay setter (alias guard) ── */
if (typeof setDeliveryDelay === 'undefined') {
  // Already defined above — no-op
}

/* ── Scroll to top on page load ── */
window.addEventListener('load', () => {
  window.scrollTo(0, 0);
});

/* ── PWA Service Worker Registration ── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      console.log('SW registered:', reg.scope);
    }).catch(err => {
      console.log('SW registration failed:', err);
    });
  });
}
