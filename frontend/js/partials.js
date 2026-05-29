/* =============================================
   SÈNÈKURA — Shared HTML Partials
   Auto-détection du chemin (root vs pages/)
   ============================================= */

const isInPages = window.location.pathname.includes('/pages/');
const ROOT = isInPages ? '../' : '';
const PAGES = isInPages ? '' : 'pages/';

const HTML = {

  topnav: `
  <nav class="topnav">
    <div class="topnav-left">
      <button class="menu-btn" id="menuBtn" aria-label="Menu">
        <span></span><span></span><span></span>
      </button>
      <a href="${ROOT}index.html" class="brand">
        <div class="brand-logo">SÈ</div>
        <div class="brand-text">
          <span class="brand-name">Sènèkura 🇧🇫</span>
          <span class="brand-sub">Place du commerce fertile</span>
        </div>
      </a>
    </div>
    <div class="topnav-center">
      <div class="search-wrap">
        <span class="search-ico">🔍</span>
        <input type="text" placeholder="Rechercher produits, voitures…" aria-label="Recherche"
               onkeydown="if(event.key==='Enter') window.location='${PAGES}shop.html'"/>
      </div>
    </div>
    <div class="topnav-right">
      <button class="icon-btn" onclick="toast('💬 Messages')" title="Messages">💬</button>
      <button class="icon-btn" style="position:relative" onclick="toast('🔔 3 nouvelles notifications')" title="Notifications">
        🔔<span class="badge-dot"></span>
      </button>
      <button class="icon-btn" onclick="toast('🛒 Votre panier')" title="Panier">🛒</button>
      <a href="${PAGES}cart.html" class="icon-btn" title="Panier">🛒</a>
      <a href="${PAGES}notifications.html" class="icon-btn" style="position:relative" title="Notifications">🔔<span class="badge-dot"></span></a>
      <a href="${PAGES}profile.html" class="avatar" title="Profil">IB</a>
    </div>
  </nav>`,

  sidebar: `
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-header">
      <a href="${ROOT}index.html" class="brand">
        <div class="brand-logo">SÈ</div>
        <div class="brand-text"><span class="brand-name">Sènèkura</span></div>
      </a>
      <button class="sidebar-close" id="sidebarClose" aria-label="Fermer">✕</button>
    </div>
    <nav class="sidebar-nav">
      <a href="${PAGES}search.html"          class="sidebar-link"><span class="link-ico">🔍</span> Recherche</a>
      <a href="${ROOT}index.html"          class="sidebar-link"><span class="link-ico">🏠</span> Accueil</a>
      <a href="${PAGES}shop.html"          class="sidebar-link"><span class="link-ico">🛍️</span> Explorer le Shop</a>
      <a href="${PAGES}delivery.html"      class="sidebar-link"><span class="link-ico">📦</span> Expédier / Recevoir</a>
      <a href="${PAGES}services.html"      class="sidebar-link"><span class="link-ico">📅</span> Services & RDV</a>
      <hr style="border:none;border-top:1px solid var(--g2);margin:8px 16px"/>
      <a href="${PAGES}auto.html"          class="sidebar-link"><span class="link-ico">🚗</span> Auto-Kura</a>
      <a href="${PAGES}auto-sell.html"     class="sidebar-link"><span class="link-ico">🏷️</span> Vendre mon véhicule</a>
      <hr style="border:none;border-top:1px solid var(--g2);margin:8px 16px"/>
      <a href="${PAGES}analytics.html"     class="sidebar-link"><span class="link-ico">📊</span> Analytics & BI</a>
      <a href="${PAGES}ai.html"            class="sidebar-link"><span class="link-ico">🤖</span> Assistant IA</a>
      <a href="${PAGES}ai-dashboard.html"    class="sidebar-link"><span class="link-ico">🧠</span> IA & ML Dashboard</a>
      <a href="${PAGES}orders.html"        class="sidebar-link"><span class="link-ico">📋</span> Mes Commandes</a>
      <a href="${PAGES}profile.html"       class="sidebar-link"><span class="link-ico">👤</span> Mon Profil</a>
    </nav>
    <div class="sidebar-footer">
      <a href="${PAGES}settings.html" class="sidebar-link"><span class="link-ico">⚙️</span> Paramètres</a>
    </div>
  </aside>
  <div class="overlay" id="overlay"></div>`,

  bottomnav: `
  <nav class="bottomnav">
    <button class="nav-item" data-href="index.html"    onclick="window.location='${ROOT}index.html'">
      <span class="nav-item-ico">🏠</span><span>Accueil</span>
    </button>
    <button class="nav-item" data-href="shop.html"     onclick="window.location='${PAGES}shop.html'">
      <span class="nav-item-ico">🛍️</span><span>Shop</span>
    </button>
    <button class="nav-center-btn" onclick="window.location='${PAGES}auto.html'" title="Auto-Kura">🚗</button>
    <button class="nav-item" data-href="orders.html"   onclick="window.location='${PAGES}orders.html'">
      <span class="nav-item-ico">📋</span><span>Commandes</span>
    </button>
    <button class="nav-item" data-href="profile.html"  onclick="window.location='${PAGES}profile.html'">
      <span class="nav-item-ico">👤</span><span>Profil</span>
    </button>
  </nav>`,
};

function utils_toast(msg) { if(typeof toast === 'function') toast(msg); }

function injectPartials() {
  ['topnav-placeholder','sidebar-placeholder','bottomnav-placeholder'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const key = id.replace('-placeholder','');
    if (HTML[key]) el.outerHTML = HTML[key];
  });
}

function setActiveNav() {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.sidebar-link').forEach(link => {
    const href = (link.getAttribute('href') || '').split('/').pop();
    link.classList.toggle('active', href === page);
  });
  document.querySelectorAll('.nav-item[data-href]').forEach(btn => {
    const href = (btn.dataset.href || '').split('/').pop();
    btn.classList.toggle('active', href === page);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  injectPartials();
  setTimeout(() => {
    initSidebar();
    setActiveNav();
  }, 0);
});
