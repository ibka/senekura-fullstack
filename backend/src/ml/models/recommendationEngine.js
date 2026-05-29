// ================================================
// SÈNÈKURA PRO — Moteur de Recommandation
// Scientifique ML / Ingénieur ML
// Algorithmes : Collaborative Filtering + Content-Based + Hybride
// ================================================
const { PrismaClient } = require('@prisma/client');
const { getCachedUserFeatures, getCachedProductFeatures } = require('./featureEngineering');
const prisma = new PrismaClient();

// ════════════════════════════════════════════════
// 1. COLLABORATIVE FILTERING (user-based)
// "Les utilisateurs similaires à toi ont aimé..."
// ════════════════════════════════════════════════
async function collaborativeFiltering(userId, limit = 10) {
  // Récupérer les achats de l'utilisateur cible
  const userOrders = await prisma.order.findMany({
    where: { userId },
    include: { items: { select: { productId: true } } },
  });
  const userProductIds = new Set(userOrders.flatMap(o => o.items.map(i => i.productId)));
  if (userProductIds.size === 0) return contentBasedFallback(userId, limit);

  // Trouver les utilisateurs similaires (co-achats)
  const similarUsers = await prisma.orderItem.findMany({
    where: { productId: { in: [...userProductIds] } },
    include: { order: { select: { userId: true } } },
  });

  // Score de similarité (Jaccard simplifié)
  const userSimilarity = {};
  similarUsers.forEach(item => {
    const otherUserId = item.order.userId;
    if (otherUserId !== userId) {
      userSimilarity[otherUserId] = (userSimilarity[otherUserId] || 0) + 1;
    }
  });

  const topSimilarUsers = Object.entries(userSimilarity)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([uid]) => uid);

  if (topSimilarUsers.length === 0) return contentBasedFallback(userId, limit);

  // Produits achetés par les utilisateurs similaires (non encore achetés par l'utilisateur)
  const similarOrders = await prisma.order.findMany({
    where: { userId: { in: topSimilarUsers } },
    include: { items: { include: { product: true } } },
  });

  const productScores = {};
  similarOrders.forEach(order => {
    const simScore = userSimilarity[order.userId] || 0;
    order.items.forEach(item => {
      if (!userProductIds.has(item.productId)) {
        productScores[item.productId] = (productScores[item.productId] || 0) + simScore;
        // Stocker les données produit
        if (!productScores[`data_${item.productId}`]) {
          productScores[`data_${item.productId}`] = item.product;
        }
      }
    });
  });

  const recommendations = Object.entries(productScores)
    .filter(([key]) => !key.startsWith('data_'))
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([productId, score]) => ({
      product: productScores[`data_${productId}`],
      score:   Math.round(score * 100) / 100,
      reason:  'collaborative',
      label:   'Acheté par des clients similaires',
    }));

  return recommendations;
}

// ════════════════════════════════════════════════
// 2. CONTENT-BASED FILTERING
// "Basé sur ce que tu as acheté..."
// ════════════════════════════════════════════════
async function contentBasedFiltering(userId, limit = 10) {
  const features = await getCachedUserFeatures(userId);
  if (!features || features.topCategories.length === 0) {
    return popularProductsFallback(limit);
  }

  const { topCategories, avgBasket } = features;

  // Chercher des produits dans les catégories préférées
  const products = await prisma.product.findMany({
    where: {
      category: { in: topCategories },
      stock:    { gt: 0 },
    },
    orderBy: [{ rating: 'desc' }, { reviewCount: 'desc' }],
    take: limit * 3,
  });

  // Filtrer les déjà achetés
  const bought = await prisma.orderItem.findMany({
    where: { order: { userId } },
    select: { productId: true },
  });
  const boughtIds = new Set(bought.map(b => b.productId));

  const scored = products
    .filter(p => !boughtIds.has(p.id))
    .map(p => {
      // Score de pertinence content-based
      const catIdx    = topCategories.indexOf(p.category);
      const catScore  = catIdx === 0 ? 3 : catIdx === 1 ? 2 : 1;
      const priceScore = Math.abs(p.price - avgBasket) < avgBasket * 0.3 ? 2 : 1;
      const discScore  = p.discount ? Math.abs(p.discount) / 10 : 0;
      const ratingScore = p.rating || 0;
      const score = catScore * 10 + priceScore * 5 + discScore * 3 + ratingScore * 2;

      return {
        product: p,
        score:   Math.round(score * 10) / 10,
        reason:  'content-based',
        label:   `Recommandé pour vous — ${p.category}`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}

// ════════════════════════════════════════════════
// 3. HYBRID RECOMMENDER (pondéré CF + CB)
// Combine les deux approches
// ════════════════════════════════════════════════
async function hybridRecommend(userId, limit = 10) {
  const features = await getCachedUserFeatures(userId);
  const isNewUser = features.frequency < 3;

  let cfWeight = isNewUser ? 0.2 : 0.6;
  let cbWeight = isNewUser ? 0.8 : 0.4;

  const [cfRecs, cbRecs] = await Promise.all([
    collaborativeFiltering(userId, limit * 2),
    contentBasedFiltering(userId, limit * 2),
  ]);

  // Fusionner et pondérer
  const merged = {};

  cfRecs.forEach(rec => {
    if (rec.product) {
      const id = rec.product.id;
      merged[id] = {
        product: rec.product,
        score:   (merged[id]?.score || 0) + rec.score * cfWeight,
        reasons: [...(merged[id]?.reasons || []), 'collaborative'],
      };
    }
  });

  cbRecs.forEach(rec => {
    if (rec.product) {
      const id = rec.product.id;
      merged[id] = {
        product: rec.product,
        score:   (merged[id]?.score || 0) + rec.score * cbWeight,
        reasons: [...(merged[id]?.reasons || []), 'content-based'],
      };
    }
  });

  return Object.values(merged)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(item => ({
      ...item,
      score:  Math.round(item.score * 10) / 10,
      label:  item.reasons.length > 1
        ? 'Recommandé basé sur vos achats et clients similaires'
        : item.reasons[0] === 'collaborative'
          ? 'Acheté par des clients similaires'
          : 'Recommandé pour vous',
    }));
}

// ════════════════════════════════════════════════
// 4. RECOMMANDATION VÉHICULES
// Basée sur l'historique de vues et les favoris
// ════════════════════════════════════════════════
async function recommendVehicles(userId, limit = 6) {
  const features = await getCachedUserFeatures(userId);

  // Favoris véhicules de l'utilisateur
  const favVehicles = await prisma.favorite.findMany({
    where:   { userId, vehicleId: { not: null } },
    include: { vehicle: { select: { type: true, fuel: true, make: true } } },
  });

  // Types et marques préférés
  const prefTypes  = [...new Set(favVehicles.map(f => f.vehicle?.type).filter(Boolean))];
  const prefMakes  = [...new Set(favVehicles.map(f => f.vehicle?.make).filter(Boolean))];
  const prefFuels  = [...new Set(favVehicles.map(f => f.vehicle?.fuel).filter(Boolean))];

  // Budget estimé (panier moyen × 3 comme proxy)
  const budgetProxy = features.avgBasket * 10;

  const where = {
    sold: false,
    ...(prefTypes.length  > 0 ? { type: { in: prefTypes } }  : {}),
    ...(budgetProxy > 0        ? { price: { lte: Math.max(budgetProxy, 5000000) } } : {}),
  };

  const vehicles = await prisma.vehicle.findMany({
    where,
    orderBy: [{ verified: 'desc' }, { views: 'desc' }],
    take:    limit * 3,
    include: { seller: { select: { name: true, verified: true } } },
  });

  return vehicles
    .map(v => ({
      vehicle: v,
      score:   (prefMakes.includes(v.make) ? 30 : 0) +
               (prefTypes.includes(v.type) ? 20 : 0) +
               (prefFuels.includes(v.fuel) ? 10 : 0) +
               (v.verified ? 15 : 0) +
               Math.min(v.views / 10, 25),
      label: prefMakes.includes(v.make) ? `Marque ${v.make} que vous aimez` : 'Véhicule recommandé',
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// ════════════════════════════════════════════════
// 5. FALLBACKS
// ════════════════════════════════════════════════
async function popularProductsFallback(limit) {
  const products = await prisma.product.findMany({
    where:   { stock: { gt: 0 } },
    orderBy: [{ reviewCount: 'desc' }, { rating: 'desc' }],
    take:    limit,
  });
  return products.map(p => ({
    product: p, score: p.rating || 0,
    reason: 'popular', label: 'Populaire sur Sènèkura',
  }));
}

async function contentBasedFallback(userId, limit) {
  return popularProductsFallback(limit);
}

// ════════════════════════════════════════════════
// 6. CROSS-SELL & UPSELL
// ════════════════════════════════════════════════
async function getCrossSell(productId, limit = 4) {
  // Produits fréquemment achetés ensemble
  const coOrders = await prisma.orderItem.findMany({
    where:   { productId },
    include: { order: { include: { items: { include: { product: true } } } } },
    take:    50,
  });

  const coScores = {};
  coOrders.forEach(item => {
    item.order.items.forEach(i => {
      if (i.productId !== productId) {
        coScores[i.productId] = (coScores[i.productId] || 0) + 1;
        coScores[`data_${i.productId}`] = i.product;
      }
    });
  });

  return Object.entries(coScores)
    .filter(([key]) => !key.startsWith('data_'))
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([productId, score]) => ({
      product: coScores[`data_${productId}`],
      score,
      label: 'Souvent acheté ensemble',
    }));
}

module.exports = {
  hybridRecommend,
  collaborativeFiltering,
  contentBasedFiltering,
  recommendVehicles,
  getCrossSell,
  popularProductsFallback,
};
