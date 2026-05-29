// ================================================
// SÈNÈKURA PRO — Feature Engineering Service
// Équipe Data Engineering / ML Engineering
// Calcule toutes les features nécessaires aux modèles ML
// ================================================
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ── FEATURES UTILISATEUR (pour recommandation & segmentation) ──
async function getUserFeatures(userId) {
  const [orders, favorites, cartHistory] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      include: { items: { include: { product: { select: { category: true, price: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.favorite.findMany({ where: { userId }, include: { product: { select: { category: true } } } }),
    prisma.cartItem.findMany({ where: { userId }, include: { product: { select: { category: true } } } }),
  ]);

  // Calcul RFM (Recency, Frequency, Monetary)
  const now = Date.now();
  const lastOrder = orders[0]?.createdAt;
  const recency   = lastOrder ? Math.floor((now - new Date(lastOrder)) / (1000 * 60 * 60 * 24)) : 999;
  const frequency = orders.length;
  const monetary  = orders.reduce((s, o) => s + o.total, 0);

  // Catégories préférées
  const catCounts = {};
  orders.forEach(o => o.items.forEach(i => {
    const cat = i.product?.category || 'autre';
    catCounts[cat] = (catCounts[cat] || 0) + 1;
  }));
  const topCategories = Object.entries(catCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat]) => cat);

  // Panier moyen
  const avgBasket = frequency > 0 ? Math.round(monetary / frequency) : 0;

  // Score RFM (1-5 pour chaque dimension)
  const rfmScore = {
    r: recency < 7 ? 5 : recency < 30 ? 4 : recency < 90 ? 3 : recency < 180 ? 2 : 1,
    f: frequency > 20 ? 5 : frequency > 10 ? 4 : frequency > 5 ? 3 : frequency > 2 ? 2 : 1,
    m: monetary > 500000 ? 5 : monetary > 200000 ? 4 : monetary > 100000 ? 3 : monetary > 50000 ? 2 : 1,
  };
  const rfmTotal = rfmScore.r + rfmScore.f + rfmScore.m; // 3-15

  return {
    userId,
    recency,
    frequency,
    monetary,
    avgBasket,
    topCategories,
    favoritesCount: favorites.length,
    cartAbandonRate: cartHistory.length / Math.max(1, frequency + cartHistory.length),
    rfmScore,
    rfmTotal,
    segment: rfmTotal >= 12 ? 'champion' : rfmTotal >= 9 ? 'loyal' : rfmTotal >= 6 ? 'potential' : 'at_risk',
    computedAt: new Date().toISOString(),
  };
}

// ── FEATURES PRODUIT (pour recommandation & popularité) ──
async function getProductFeatures(productId) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: {
      reviews:   { select: { rating: true } },
      orderItems: { select: { qty: true, order: { select: { createdAt: true } } } },
    },
  });
  if (!product) return null;

  const now = Date.now();
  const salesLast7d  = product.orderItems.filter(i =>
    (now - new Date(i.order.createdAt)) < 7 * 24 * 3600 * 1000
  ).reduce((s, i) => s + i.qty, 0);
  const salesLast30d = product.orderItems.filter(i =>
    (now - new Date(i.order.createdAt)) < 30 * 24 * 3600 * 1000
  ).reduce((s, i) => s + i.qty, 0);

  const avgRating = product.reviews.length > 0
    ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length
    : 0;

  // Score de popularité composite
  const popularityScore = (
    salesLast7d * 3 +
    salesLast30d * 1 +
    avgRating * 10 +
    (product.discount ? Math.abs(product.discount) * 0.5 : 0) +
    (product.stock < 5 ? 20 : 0) // urgency boost
  );

  return {
    productId,
    category:       product.category,
    price:          product.price,
    discountPct:    product.discount || 0,
    stockLevel:     product.stock,
    salesLast7d,
    salesLast30d,
    avgRating:      Math.round(avgRating * 10) / 10,
    reviewCount:    product.reviews.length,
    isFlash:        product.isFlash,
    popularityScore: Math.round(popularityScore),
    stockUrgency:   product.stock < 5 ? 'critical' : product.stock < 15 ? 'low' : 'normal',
    priceCategory:  product.price < 5000 ? 'budget' : product.price < 20000 ? 'mid' : 'premium',
    computedAt:     new Date().toISOString(),
  };
}

// ── FEATURES VÉHICULE (pour pricing ML) ──
function getVehicleFeatures(vehicle) {
  const currentYear = new Date().getFullYear();
  const age = currentYear - vehicle.year;

  // Dépréciation annuelle par marque
  const depRates = {
    toyota: 0.07, mercedes: 0.10, bmw: 0.11, nissan: 0.08,
    hyundai: 0.09, renault: 0.10, peugeot: 0.10, honda: 0.08,
  };
  const depRate = depRates[vehicle.make?.toLowerCase()] || 0.09;

  // Multiplicateurs
  const typeMult  = { suv: 1.25, pickup: 1.25, minibus: 1.10, sedan: 1.0, moto: 0.75 };
  const fuelMult  = { hybride: 1.12, diesel: 1.05, essence: 1.0, electrique: 1.20 };
  const condMult  = { neuf: 1.15, occasion: 1.0 };

  // Score qualité (0-100)
  const qualityScore = Math.max(0, 100 - age * 5 - vehicle.km / 10000 * 3 + (vehicle.verified ? 10 : 0));

  // Demande géographique (Ouagadougou premium)
  const locationBonus = vehicle.location?.toLowerCase().includes('ouagadougou') ? 1.05 : 1.0;

  return {
    vehicleId:      vehicle.id,
    make:           vehicle.make,
    model:          vehicle.model,
    year:           vehicle.year,
    km:             vehicle.km,
    age,
    type:           vehicle.type,
    condition:      vehicle.condition,
    fuel:           vehicle.fuel,
    depreciationRate: depRate,
    ageDepreciation: Math.max(0.3, 1 - age * depRate),
    kmDepreciation:  Math.max(0.5, 1 - vehicle.km * 0.000003),
    typeMultiplier:  typeMult[vehicle.type] || 1.0,
    fuelMultiplier:  fuelMult[vehicle.fuel] || 1.0,
    condMultiplier:  condMult[vehicle.condition] || 1.0,
    locationBonus,
    qualityScore:   Math.round(qualityScore),
    optionsCount:   vehicle.options?.length || 0,
    verified:       vehicle.verified,
    computedAt:     new Date().toISOString(),
  };
}

// ── FEATURES TEMPORELLES (pour séries temporelles) ──
function getTemporalFeatures(date = new Date()) {
  const d = new Date(date);
  return {
    year:        d.getFullYear(),
    month:       d.getMonth() + 1,
    dayOfWeek:   d.getDay(),         // 0=Dim, 1=Lun, ..., 6=Sam
    dayOfMonth:  d.getDate(),
    weekOfYear:  Math.ceil((d - new Date(d.getFullYear(), 0, 1)) / (7 * 24 * 3600 * 1000)),
    isWeekend:   [0, 6].includes(d.getDay()),
    isPayDay:    [1, 15, 25, 30, 31].includes(d.getDate()), // jours de paie fréquents au BF
    isFestive:   isFestivePeriod(d),
    seasonIndex: Math.floor(d.getMonth() / 3), // 0=Q1, 1=Q2, 2=Q3, 3=Q4
    hourOfDay:   d.getHours(),
    isPeakHour:  [11, 12, 13, 17, 18, 19, 20].includes(d.getHours()),
  };
}

function isFestivePeriod(d) {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  // Fête nationale BF (11 décembre), Tabaski, Ramadan approx.
  if (m === 12 && day >= 8 && day <= 15) return true;
  if (m === 1 && day <= 5) return true; // Nouvel an
  return false;
}

// ── FEATURE STORE : cache en mémoire simple ──
// En production : Redis ou une table PostgreSQL dédiée
const featureCache = new Map();
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

async function getCachedUserFeatures(userId) {
  const key = `user:${userId}`;
  const cached = featureCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.data;
  const features = await getUserFeatures(userId);
  featureCache.set(key, { data: features, ts: Date.now() });
  return features;
}

async function getCachedProductFeatures(productId) {
  const key = `product:${productId}`;
  const cached = featureCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.data;
  const features = await getProductFeatures(productId);
  featureCache.set(key, { data: features, ts: Date.now() });
  return features;
}

function invalidateCache(type, id) {
  featureCache.delete(`${type}:${id}`);
}

module.exports = {
  getUserFeatures,
  getProductFeatures,
  getVehicleFeatures,
  getTemporalFeatures,
  getCachedUserFeatures,
  getCachedProductFeatures,
  invalidateCache,
};
