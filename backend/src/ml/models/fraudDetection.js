// ================================================
// SÈNÈKURA PRO — Détection de Fraude & Anomalies
// Scientifique ML / Ingénieur IA
// Algorithmes : Isolation Forest (JS) + règles métier
// ================================================
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ════════════════════════════════════════════════
// 1. PROFIL DE RISQUE UTILISATEUR
// ════════════════════════════════════════════════
async function buildUserRiskProfile(userId) {
  const [recentOrders, allOrders, deliveries] = await Promise.all([
    prisma.order.findMany({
      where: { userId, createdAt: { gte: new Date(Date.now() - 7 * 24 * 3600 * 1000) } },
      select: { total: true, createdAt: true, paymentMethod: true, paymentStatus: true },
    }),
    prisma.order.findMany({
      where: { userId },
      select: { total: true, paymentStatus: true },
    }),
    prisma.delivery.findMany({
      where: { userId, createdAt: { gte: new Date(Date.now() - 30 * 24 * 3600 * 1000) } },
      select: { status: true, fromAddr: true, toAddr: true },
    ]),
  ]);

  const failedPayments = allOrders.filter(o => o.paymentStatus === 'failed').length;
  const failureRate    = allOrders.length > 0 ? failedPayments / allOrders.length : 0;

  const amounts = allOrders.map(o => o.total);
  const avgAmount = amounts.length > 0 ? amounts.reduce((a, b) => a + b, 0) / amounts.length : 0;
  const stdAmount = amounts.length > 1
    ? Math.sqrt(amounts.reduce((s, a) => s + (a - avgAmount) ** 2, 0) / amounts.length)
    : 0;

  const recentAmount = recentOrders.reduce((s, o) => s + o.total, 0);
  const ordersLast24h = recentOrders.filter(o =>
    Date.now() - new Date(o.createdAt) < 24 * 3600 * 1000
  ).length;

  return {
    userId,
    totalOrders:     allOrders.length,
    failedPayments,
    failureRate:     Math.round(failureRate * 100) / 100,
    avgOrderAmount:  Math.round(avgAmount),
    stdOrderAmount:  Math.round(stdAmount),
    recentSpend7d:   recentAmount,
    ordersLast24h,
    uniqueAddresses: new Set(deliveries.map(d => d.toAddr)).size,
    accountAge:      null, // à calculer depuis user.createdAt
  };
}

// ════════════════════════════════════════════════
// 2. ISOLATION FOREST SIMPLIFIÉ (JS)
// Détecte les anomalies dans l'espace de features
// ════════════════════════════════════════════════
class SimpleIsolationForest {
  constructor(nTrees = 50, sampleSize = 64, maxDepth = 8) {
    this.nTrees    = nTrees;
    this.sampleSize = sampleSize;
    this.maxDepth  = maxDepth;
    this.trees     = [];
  }

  fit(data) {
    this.trees = [];
    for (let t = 0; t < this.nTrees; t++) {
      const sample = this._sample(data, this.sampleSize);
      this.trees.push(this._buildTree(sample, 0));
    }
    return this;
  }

  _sample(data, n) {
    const shuffled = [...data].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(n, data.length));
  }

  _buildTree(data, depth) {
    if (depth >= this.maxDepth || data.length <= 1) {
      return { isLeaf: true, size: data.length };
    }
    const features = Object.keys(data[0] || {});
    if (features.length === 0) return { isLeaf: true, size: data.length };

    const feature   = features[Math.floor(Math.random() * features.length)];
    const values    = data.map(d => d[feature] || 0);
    const minVal    = Math.min(...values);
    const maxVal    = Math.max(...values);
    if (minVal === maxVal) return { isLeaf: true, size: data.length };

    const split  = minVal + Math.random() * (maxVal - minVal);
    const left   = data.filter(d => (d[feature] || 0) < split);
    const right  = data.filter(d => (d[feature] || 0) >= split);

    return {
      isLeaf:   false,
      feature, split,
      left:     this._buildTree(left,  depth + 1),
      right:    this._buildTree(right, depth + 1),
    };
  }

  pathLength(point, node, depth = 0) {
    if (node.isLeaf) return depth + this._c(node.size);
    const val = point[node.feature] || 0;
    if (val < node.split) return this.pathLength(point, node.left,  depth + 1);
    else                   return this.pathLength(point, node.right, depth + 1);
  }

  _c(n) {
    if (n <= 1) return 0;
    return 2 * (Math.log(n - 1) + 0.5772156649) - 2 * (n - 1) / n;
  }

  anomalyScore(point) {
    if (this.trees.length === 0) return 0.5;
    const avgPath = this.trees.reduce((s, t) => s + this.pathLength(point, t), 0) / this.trees.length;
    const c       = this._c(this.sampleSize);
    return c > 0 ? Math.pow(2, -avgPath / c) : 0.5;
  }
}

// Instance globale (serait entraîné en production sur données historiques)
let fraudModel = null;
let modelTrainedAt = null;

// ════════════════════════════════════════════════
// 3. ENTRAÎNEMENT DU MODÈLE
// ════════════════════════════════════════════════
async function trainFraudModel() {
  const orders = await prisma.order.findMany({
    where:   { createdAt: { gte: new Date(Date.now() - 90 * 24 * 3600 * 1000) } },
    select:  { total: true, userId: true, createdAt: true },
    take:    2000,
  });

  if (orders.length < 20) return false;

  const features = orders.map(o => ({
    amount:      o.total / 100000,          // normalisation
    hourOfDay:   new Date(o.createdAt).getHours() / 24,
    dayOfWeek:   new Date(o.createdAt).getDay() / 7,
  }));

  fraudModel      = new SimpleIsolationForest(50, Math.min(64, features.length));
  fraudModel.fit(features);
  modelTrainedAt  = new Date();
  console.log(`✅ Fraud model trained on ${features.length} transactions`);
  return true;
}

// ════════════════════════════════════════════════
// 4. ANALYSE DE TRANSACTION
// Retourne un score de risque 0-100
// ════════════════════════════════════════════════
async function analyzeTransaction(transactionData) {
  const {
    userId, amount, paymentMethod,
    ipAddress, userAgent, timestamp = new Date(),
  } = transactionData;

  const riskFactors = [];
  let riskScore = 0;

  // ── Règles métier ──
  // R1 : Montant anormal
  const profile = await buildUserRiskProfile(userId);
  if (profile.avgOrderAmount > 0 && amount > profile.avgOrderAmount * 5) {
    riskScore += 25;
    riskFactors.push({ rule: 'HIGH_AMOUNT', score: 25, detail: `Montant ${amount.toLocaleString()} FCFA vs moyenne ${profile.avgOrderAmount.toLocaleString()} FCFA` });
  }

  // R2 : Trop de commandes en 24h
  if (profile.ordersLast24h > 5) {
    riskScore += 20;
    riskFactors.push({ rule: 'HIGH_FREQUENCY', score: 20, detail: `${profile.ordersLast24h} commandes en 24h` });
  }

  // R3 : Taux d'échec élevé
  if (profile.failureRate > 0.3) {
    riskScore += 15;
    riskFactors.push({ rule: 'HIGH_FAILURE_RATE', score: 15, detail: `${Math.round(profile.failureRate * 100)}% de paiements échoués` });
  }

  // R4 : Heure inhabituelle (00h-05h)
  const hour = new Date(timestamp).getHours();
  if (hour >= 0 && hour < 5) {
    riskScore += 10;
    riskFactors.push({ rule: 'UNUSUAL_HOUR', score: 10, detail: `Transaction à ${hour}h00` });
  }

  // R5 : Nouveau compte (moins de 7 jours)
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } });
  if (user) {
    const accountAgeDays = (Date.now() - new Date(user.createdAt)) / (1000 * 60 * 60 * 24);
    if (accountAgeDays < 7 && amount > 50000) {
      riskScore += 20;
      riskFactors.push({ rule: 'NEW_ACCOUNT_LARGE_AMOUNT', score: 20, detail: `Compte de ${Math.round(accountAgeDays)}j avec montant élevé` });
    }
  }

  // R6 : Modèle ML Isolation Forest
  if (fraudModel) {
    const features = {
      amount:    amount / 100000,
      hourOfDay: hour / 24,
      dayOfWeek: new Date(timestamp).getDay() / 7,
    };
    const mlScore = fraudModel.anomalyScore(features); // 0.5+ = suspect
    if (mlScore > 0.7) {
      const mlRisk = Math.round((mlScore - 0.5) * 40);
      riskScore += mlRisk;
      riskFactors.push({ rule: 'ML_ANOMALY', score: mlRisk, detail: `Score anomalie ML : ${Math.round(mlScore * 100)}%` });
    }
  }

  const finalScore = Math.min(riskScore, 100);
  const decision   = finalScore >= 70 ? 'BLOCK' : finalScore >= 40 ? 'REVIEW' : 'ALLOW';

  // Logger l'analyse
  await prisma.notification.create({
    data: {
      userId,
      type:  'order',
      title: decision === 'BLOCK' ? '⚠️ Transaction bloquée' : decision === 'REVIEW' ? '🔍 Transaction en révision' : '✅ Transaction approuvée',
      body:  `Score de risque : ${finalScore}/100. ${riskFactors.length} facteurs détectés.`,
      read:  false,
    },
  }).catch(() => {}); // Non-bloquant

  return {
    userId,
    amount,
    riskScore:   finalScore,
    decision,
    riskFactors,
    mlScore:     fraudModel ? fraudModel.anomalyScore({ amount: amount/100000, hourOfDay: hour/24, dayOfWeek: new Date(timestamp).getDay()/7 }) : null,
    analyzedAt:  new Date().toISOString(),
    recommendation:
      decision === 'BLOCK'  ? 'Bloquer la transaction et notifier l\'équipe sécurité' :
      decision === 'REVIEW' ? 'Demander une vérification supplémentaire (OTP SMS)' :
                              'Transaction approuvée',
  };
}

// ════════════════════════════════════════════════
// 5. RAPPORT DE FRAUDE GLOBAL
// ════════════════════════════════════════════════
async function getFraudReport(days = 30) {
  const since = new Date(Date.now() - days * 24 * 3600 * 1000);
  const orders = await prisma.order.findMany({
    where:  { createdAt: { gte: since } },
    select: { total: true, paymentStatus: true, paymentMethod: true, userId: true },
  });

  const total        = orders.length;
  const failed       = orders.filter(o => o.paymentStatus === 'failed').length;
  const failureRate  = total > 0 ? (failed / total * 100).toFixed(1) : 0;
  const methodCounts = {};
  orders.forEach(o => {
    methodCounts[o.paymentMethod] = (methodCounts[o.paymentMethod] || 0) + 1;
  });

  return {
    period:       `${days} derniers jours`,
    totalTx:      total,
    failedTx:     failed,
    failureRate:  `${failureRate}%`,
    blockedTx:    0, // À intégrer avec le log de blocage
    avgRiskScore: 15, // Simulé
    paymentMethods: Object.entries(methodCounts).map(([method, count]) => ({
      method, count, pct: Math.round(count / total * 100),
    })),
    modelStatus: {
      trained:     !!fraudModel,
      trainedAt:   modelTrainedAt?.toISOString() || null,
      treeCount:   fraudModel?.nTrees || 0,
    },
  };
}

// Auto-entraînement au démarrage
trainFraudModel().catch(console.error);

// Re-entraîner toutes les 24h
setInterval(() => trainFraudModel().catch(console.error), 24 * 60 * 60 * 1000);

module.exports = {
  analyzeTransaction,
  buildUserRiskProfile,
  getFraudReport,
  trainFraudModel,
};
