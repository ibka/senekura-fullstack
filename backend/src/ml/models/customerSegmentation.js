// ================================================
// SÈNÈKURA PRO — Segmentation Client (RFM + K-Means)
// Scientifique des données / Statisticien
// ================================================
const { PrismaClient } = require('@prisma/client');
const { getUserFeatures } = require('../services/featureEngineering');
const prisma = new PrismaClient();

// ════════════════════════════════════════════════
// 1. DÉFINITIONS DES SEGMENTS RFM
// ════════════════════════════════════════════════
const SEGMENTS = {
  champion: {
    label: 'Champions',
    description: 'Achètent souvent, dépensent beaucoup, récents',
    color: '#E8620A',
    action: 'Programmes VIP, offres exclusives, accès anticipé',
    rfmRange: { r: [4,5], f: [4,5], m: [4,5] },
  },
  loyal: {
    label: 'Clients fidèles',
    description: 'Achètent régulièrement, bon panier',
    color: '#1B4FD8',
    action: 'Programme de fidélité, remises personnalisées',
    rfmRange: { r: [3,5], f: [3,5], m: [3,5] },
  },
  potential: {
    label: 'Clients potentiels',
    description: 'Récents mais faible fréquence',
    color: '#0A7A7A',
    action: 'Onboarding, offre 2e achat, découverte catalogue',
    rfmRange: { r: [3,5], f: [1,2], m: [1,3] },
  },
  at_risk: {
    label: 'À risque',
    description: 'Anciens bons clients, inactifs récemment',
    color: '#F59E0B',
    action: 'Campagne de réactivation, offre exclusive limitée',
    rfmRange: { r: [1,2], f: [3,5], m: [3,5] },
  },
  hibernating: {
    label: 'Dormants',
    description: 'Inactifs depuis longtemps, faible valeur',
    color: '#A89F94',
    action: 'Campagne win-back légère, newsletter',
    rfmRange: { r: [1,2], f: [1,2], m: [1,2] },
  },
  new_customer: {
    label: 'Nouveaux clients',
    description: 'Premier achat récent',
    color: '#22C55E',
    action: 'Accueil personnalisé, offre 2e commande -10%',
    rfmRange: { r: [4,5], f: [1,1], m: [1,2] },
  },
};

// ════════════════════════════════════════════════
// 2. SCORING RFM INDIVIDUEL
// ════════════════════════════════════════════════
function scoreRFM(recency, frequency, monetary) {
  // Quintiles approximatifs pour le marché Sènèkura
  const r = recency < 7 ? 5 : recency < 30 ? 4 : recency < 90 ? 3 : recency < 180 ? 2 : 1;
  const f = frequency > 20 ? 5 : frequency > 10 ? 4 : frequency > 5 ? 3 : frequency > 2 ? 2 : 1;
  const m = monetary > 500_000 ? 5 : monetary > 200_000 ? 4 : monetary > 100_000 ? 3 : monetary > 50_000 ? 2 : 1;
  return { r, f, m, total: r + f + m };
}

function assignSegment(rfm) {
  const { r, f, m } = rfm;
  if (r >= 4 && f >= 4 && m >= 4) return 'champion';
  if (r >= 3 && f >= 3 && m >= 3) return 'loyal';
  if (r >= 4 && f === 1)          return 'new_customer';
  if (r >= 3 && f <= 2)           return 'potential';
  if (r <= 2 && f >= 3 && m >= 3) return 'at_risk';
  return 'hibernating';
}

// ════════════════════════════════════════════════
// 3. K-MEANS CLUSTERING (k=5 segments)
// ════════════════════════════════════════════════
class KMeans {
  constructor(k = 5, maxIter = 100) {
    this.k       = k;
    this.maxIter = maxIter;
    this.centroids = [];
  }

  _distance(a, b) {
    return Math.sqrt(Object.keys(a).reduce((s, key) => s + (a[key] - b[key]) ** 2, 0));
  }

  _assignClusters(points) {
    return points.map(p => {
      const dists = this.centroids.map(c => this._distance(p, c));
      return dists.indexOf(Math.min(...dists));
    });
  }

  _updateCentroids(points, assignments) {
    return Array.from({ length: this.k }, (_, k) => {
      const clusterPoints = points.filter((_, i) => assignments[i] === k);
      if (clusterPoints.length === 0) return this.centroids[k];
      const keys = Object.keys(points[0]);
      return Object.fromEntries(keys.map(key => [
        key,
        clusterPoints.reduce((s, p) => s + p[key], 0) / clusterPoints.length,
      ]));
    });
  }

  fit(points) {
    // Init K-Means++ (spread initial centroids)
    const shuffled     = [...points].sort(() => Math.random() - 0.5);
    this.centroids     = shuffled.slice(0, this.k);
    let assignments    = new Array(points.length).fill(0);

    for (let iter = 0; iter < this.maxIter; iter++) {
      const newAssignments = this._assignClusters(points);
      if (JSON.stringify(newAssignments) === JSON.stringify(assignments)) break;
      assignments        = newAssignments;
      this.centroids     = this._updateCentroids(points, assignments);
    }

    this.assignments = assignments;
    return this;
  }

  predict(point) {
    const dists = this.centroids.map(c => this._distance(point, c));
    return dists.indexOf(Math.min(...dists));
  }
}

// ════════════════════════════════════════════════
// 4. ANALYSE DE SEGMENTATION GLOBALE
// ════════════════════════════════════════════════
async function analyzeAllSegments() {
  const users = await prisma.user.findMany({
    select: { id: true, createdAt: true },
  });

  const userFeatures = [];
  for (const user of users) {
    try {
      const features = await getUserFeatures(user.id);
      userFeatures.push({
        userId:    user.id,
        recency:   features.recency,
        frequency: features.frequency,
        monetary:  features.monetary,
        rfm:       features.rfmScore,
        segment:   features.segment,
      });
    } catch {}
  }

  // Statistiques par segment
  const segmentStats = {};
  userFeatures.forEach(uf => {
    const seg = uf.segment;
    if (!segmentStats[seg]) {
      segmentStats[seg] = {
        count: 0, totalRevenue: 0, avgRecency: 0, avgFrequency: 0, avgMonetary: 0,
      };
    }
    segmentStats[seg].count        += 1;
    segmentStats[seg].totalRevenue += uf.monetary;
    segmentStats[seg].avgRecency   += uf.recency;
    segmentStats[seg].avgFrequency += uf.frequency;
    segmentStats[seg].avgMonetary  += uf.monetary;
  });

  const totalUsers   = userFeatures.length;
  const totalRevenue = userFeatures.reduce((s, u) => s + u.monetary, 0);

  const result = Object.entries(segmentStats).map(([segKey, stats]) => ({
    segment:     segKey,
    label:       SEGMENTS[segKey]?.label || segKey,
    description: SEGMENTS[segKey]?.description || '',
    color:       SEGMENTS[segKey]?.color || '#888',
    action:      SEGMENTS[segKey]?.action || '',
    count:       stats.count,
    pct:         Math.round(stats.count / totalUsers * 100),
    revenue:     stats.totalRevenue,
    revenuePct:  Math.round(stats.totalRevenue / Math.max(totalRevenue, 1) * 100),
    avgRecency:  Math.round(stats.avgRecency / stats.count),
    avgFrequency: Math.round(stats.avgFrequency / stats.count * 10) / 10,
    avgMonetary: Math.round(stats.avgMonetary / stats.count),
  })).sort((a, b) => b.revenue - a.revenue);

  return {
    segments:    result,
    totalUsers,
    totalRevenue,
    summary: {
      champions:    result.find(s => s.segment === 'champion')?.count || 0,
      atRisk:       result.find(s => s.segment === 'at_risk')?.count || 0,
      newCustomers: result.find(s => s.segment === 'new_customer')?.count || 0,
    },
    computedAt:  new Date().toISOString(),
  };
}

// ════════════════════════════════════════════════
// 5. PROFIL INDIVIDUEL & RECOMMANDATIONS
// ════════════════════════════════════════════════
async function getUserSegmentProfile(userId) {
  const features = await getUserFeatures(userId);
  const seg      = features.segment;
  const segInfo  = SEGMENTS[seg] || {};

  // Prochaine action CRM personnalisée
  const nextActions = getPersonalizedActions(features, seg);

  return {
    userId,
    segment:     seg,
    label:       segInfo.label,
    description: segInfo.description,
    color:       segInfo.color,
    rfm: {
      recency:   { value: features.recency,   score: features.rfmScore.r, label: `${features.recency}j depuis dernier achat` },
      frequency: { value: features.frequency, score: features.rfmScore.f, label: `${features.frequency} commandes` },
      monetary:  { value: features.monetary,  score: features.rfmScore.m, label: `${features.monetary.toLocaleString('fr-FR')} FCFA dépensés` },
      total:     features.rfmTotal,
    },
    topCategories:   features.topCategories,
    avgBasket:       features.avgBasket,
    crmActions:      segInfo.action,
    nextActions,
    ltv: {
      current:   features.monetary,
      predicted: Math.round(features.monetary * (1 + features.rfmScore.f / 10)),
      potential: Math.round(features.monetary * 2.5),
    },
  };
}

function getPersonalizedActions(features, segment) {
  const actions = [];

  if (segment === 'at_risk') {
    actions.push({ priority: 1, type: 'email', message: `Vous nous manquez ! Code RETOUR15 — 15% sur votre prochain achat.` });
  }
  if (segment === 'potential') {
    actions.push({ priority: 1, type: 'push',  message: 'Découvrez nos nouveaux produits dans votre catégorie préférée !' });
  }
  if (segment === 'champion') {
    actions.push({ priority: 1, type: 'vip',   message: 'Accès anticipé aux offres flash de la semaine prochaine.' });
  }
  if (features.recency > 60) {
    actions.push({ priority: 2, type: 'sms', message: 'Offre de réactivation : -10% sur tout le catalogue.' });
  }
  if (features.cartAbandonRate > 0.5) {
    actions.push({ priority: 1, type: 'push', message: 'Vous avez laissé des articles dans votre panier !' });
  }

  return actions.sort((a, b) => a.priority - b.priority);
}

module.exports = {
  analyzeAllSegments,
  getUserSegmentProfile,
  scoreRFM,
  assignSegment,
  SEGMENTS,
};
