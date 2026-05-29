// ================================================
// SÈNÈKURA PRO — MLOps & Monitoring
// Ingénieur ML / Ingénieur Data
// Suivi des performances, drift detection, alertes
// ================================================
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ════════════════════════════════════════════════
// 1. MÉTRIQUES DES MODÈLES EN TEMPS RÉEL
// ════════════════════════════════════════════════
const modelMetrics = {
  recommendation: {
    name:         'Hybrid Recommender',
    version:      '1.2.0',
    lastTrained:  null,
    predictions:  0,
    hits:         0,     // clicked after recommendation
    misses:       0,
    avgLatencyMs: 0,
    totalLatencyMs: 0,
    errors:       0,
  },
  forecasting: {
    name:         'Sales Forecasting (WMA)',
    version:      '1.0.0',
    lastTrained:  null,
    predictions:  0,
    mapeSum:      0,     // running MAPE sum
    avgMAPE:      0,
    avgLatencyMs: 0,
    totalLatencyMs: 0,
    errors:       0,
  },
  fraud: {
    name:         'Fraud Detection (Isolation Forest)',
    version:      '1.1.0',
    lastTrained:  null,
    analyzed:     0,
    blocked:      0,
    reviewed:     0,
    falsePositives: 0,
    avgLatencyMs: 0,
    errors:       0,
  },
  pricing: {
    name:         'Dynamic Pricing (XGBoost-like)',
    version:      '1.0.0',
    predictions:  0,
    avgError:     0,     // MAE vs actual sale price
    avgLatencyMs: 0,
    errors:       0,
  },
  segmentation: {
    name:         'Customer Segmentation (RFM + K-Means)',
    version:      '1.0.0',
    lastRun:      null,
    usersSegmented: 0,
    distribution: {},
    avgLatencyMs: 0,
    errors:       0,
  },
};

// ════════════════════════════════════════════════
// 2. LOGGER DE PRÉDICTION
// Enregistre chaque inférence pour le monitoring
// ════════════════════════════════════════════════
function logPrediction(model, latencyMs, error = null) {
  const m = modelMetrics[model];
  if (!m) return;

  m.predictions   = (m.predictions || 0) + 1;
  m.totalLatencyMs = (m.totalLatencyMs || 0) + latencyMs;
  m.avgLatencyMs  = Math.round(m.totalLatencyMs / m.predictions);
  if (error) m.errors = (m.errors || 0) + 1;
}

function logRecommendationFeedback(clicked) {
  if (clicked) modelMetrics.recommendation.hits++;
  else         modelMetrics.recommendation.misses++;

  const total = modelMetrics.recommendation.hits + modelMetrics.recommendation.misses;
  modelMetrics.recommendation.ctr = total > 0
    ? Math.round(modelMetrics.recommendation.hits / total * 100) / 100
    : 0;
}

function logFraudDecision(decision) {
  modelMetrics.fraud.analyzed++;
  if (decision === 'BLOCK')  modelMetrics.fraud.blocked++;
  if (decision === 'REVIEW') modelMetrics.fraud.reviewed++;
}

function logForecastMAPE(mape) {
  modelMetrics.forecasting.predictions++;
  modelMetrics.forecasting.mapeSum += mape;
  modelMetrics.forecasting.avgMAPE =
    Math.round(modelMetrics.forecasting.mapeSum / modelMetrics.forecasting.predictions * 100) / 100;
}

// ════════════════════════════════════════════════
// 3. DÉTECTION DE DRIFT DES DONNÉES
// Vérifie si la distribution des données a changé
// ════════════════════════════════════════════════
async function detectDataDrift() {
  const now   = Date.now();
  const week1 = new Date(now - 7 * 24 * 3600 * 1000);
  const week2 = new Date(now - 14 * 24 * 3600 * 1000);

  try {
    const [recentOrders, oldOrders] = await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: week1 }, paymentStatus: 'paid' },
        select: { total: true },
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: week2, lt: week1 }, paymentStatus: 'paid' },
        select: { total: true },
      }),
    ]);

    if (recentOrders.length < 5 || oldOrders.length < 5) {
      return { driftDetected: false, reason: 'insufficient_data', dataPoints: recentOrders.length };
    }

    const recentAmounts = recentOrders.map(o => o.total);
    const oldAmounts    = oldOrders.map(o => o.total);

    const recentMean = recentAmounts.reduce((a, b) => a + b, 0) / recentAmounts.length;
    const oldMean    = oldAmounts.reduce((a, b) => a + b, 0) / oldAmounts.length;
    const recentStd  = Math.sqrt(recentAmounts.reduce((s, x) => s + (x - recentMean) ** 2, 0) / recentAmounts.length);
    const oldStd     = Math.sqrt(oldAmounts.reduce((s, x) => s + (x - oldMean) ** 2, 0) / oldAmounts.length);

    // Test PSI (Population Stability Index) simplifié
    const meanShift = Math.abs(recentMean - oldMean) / Math.max(oldMean, 1);
    const stdShift  = Math.abs(recentStd - oldStd) / Math.max(oldStd, 1);
    const psi       = meanShift + stdShift * 0.5;

    const driftDetected = psi > 0.2; // Seuil PSI standard
    const severity      = psi > 0.5 ? 'high' : psi > 0.2 ? 'medium' : 'low';

    return {
      driftDetected,
      severity,
      psi:         Math.round(psi * 1000) / 1000,
      recentMean:  Math.round(recentMean),
      oldMean:     Math.round(oldMean),
      meanShiftPct: Math.round(meanShift * 100),
      recentCount: recentOrders.length,
      oldCount:    oldOrders.length,
      recommendation: driftDetected
        ? `Drift détecté (PSI=${psi.toFixed(2)}). Réentraîner les modèles de prévision.`
        : 'Distribution stable — aucune action requise.',
      checkedAt:   new Date().toISOString(),
    };
  } catch (err) {
    return { driftDetected: false, error: err.message };
  }
}

// ════════════════════════════════════════════════
// 4. HEALTH CHECK DES MODÈLES
// ════════════════════════════════════════════════
async function getModelsHealth() {
  const drift = await detectDataDrift();

  return {
    models: Object.entries(modelMetrics).map(([key, m]) => ({
      id:          key,
      name:        m.name,
      version:     m.version,
      status:      m.errors > 10 ? 'degraded' : 'healthy',
      predictions: m.predictions || 0,
      avgLatencyMs: m.avgLatencyMs || 0,
      errorRate:   m.predictions > 0
        ? Math.round((m.errors || 0) / m.predictions * 100) / 100
        : 0,
      lastTrained: m.lastTrained,
      metrics: getModelSpecificMetrics(key, m),
    })),
    dataDrift: drift,
    systemInfo: {
      nodeVersion:  process.version,
      uptime:       Math.round(process.uptime()),
      memoryMB:     Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      checkedAt:    new Date().toISOString(),
    },
  };
}

function getModelSpecificMetrics(key, m) {
  switch (key) {
    case 'recommendation':
      return { ctr: m.ctr || 0, hits: m.hits || 0, misses: m.misses || 0 };
    case 'forecasting':
      return { avgMAPE: m.avgMAPE || 0, accuracy: m.avgMAPE < 15 ? 'good' : m.avgMAPE < 25 ? 'moderate' : 'low' };
    case 'fraud':
      return { blocked: m.blocked || 0, reviewed: m.reviewed || 0, blockRate: m.analyzed > 0 ? Math.round(m.blocked / m.analyzed * 100) / 100 : 0 };
    case 'pricing':
      return { avgError: m.avgError || 0 };
    case 'segmentation':
      return { usersSegmented: m.usersSegmented || 0, distribution: m.distribution || {} };
    default:
      return {};
  }
}

// ════════════════════════════════════════════════
// 5. RAPPORT MLOPS COMPLET
// ════════════════════════════════════════════════
async function getMLOpsReport() {
  const [health, drift] = await Promise.all([
    getModelsHealth(),
    detectDataDrift(),
  ]);

  // Alertes système
  const alerts = [];
  health.models.forEach(m => {
    if (m.status === 'degraded') {
      alerts.push({ level: 'error', model: m.name, msg: `Modèle dégradé — taux d'erreur élevé` });
    }
    if (m.avgLatencyMs > 2000) {
      alerts.push({ level: 'warning', model: m.name, msg: `Latence élevée : ${m.avgLatencyMs}ms` });
    }
  });
  if (drift.driftDetected) {
    alerts.push({ level: drift.severity === 'high' ? 'error' : 'warning', model: 'Data', msg: `Drift données PSI=${drift.psi}` });
  }

  return {
    health,
    drift,
    alerts,
    recommendations: generateMLOpsRecommendations(health, drift, alerts),
    reportedAt: new Date().toISOString(),
  };
}

function generateMLOpsRecommendations(health, drift, alerts) {
  const recs = [];
  if (drift.driftDetected) {
    recs.push({ priority: 1, action: 'Réentraîner les modèles de prévision', reason: `Drift PSI=${drift.psi}` });
  }
  if (alerts.some(a => a.level === 'error')) {
    recs.push({ priority: 1, action: 'Investiguer les modèles dégradés', reason: 'Erreurs détectées' });
  }
  const highLatency = health.models.filter(m => m.avgLatencyMs > 1500);
  if (highLatency.length > 0) {
    recs.push({ priority: 2, action: `Optimiser ${highLatency.map(m => m.name).join(', ')}`, reason: 'Latence > 1.5s' });
  }
  if (recs.length === 0) {
    recs.push({ priority: 3, action: 'Aucune action requise', reason: 'Tous les modèles sont sains' });
  }
  return recs;
}

// ════════════════════════════════════════════════
// 6. MONITORING AUTOMATIQUE (toutes les heures)
// ════════════════════════════════════════════════
let monitoringInterval = null;

function startMonitoring(intervalMs = 60 * 60 * 1000) {
  if (monitoringInterval) return;
  console.log('📊 MLOps monitoring started');
  monitoringInterval = setInterval(async () => {
    const report = await getMLOpsReport();
    const errorAlerts = report.alerts.filter(a => a.level === 'error');
    if (errorAlerts.length > 0) {
      console.error('🚨 MLOps ALERTS:', errorAlerts);
    }
  }, intervalMs);
}

function stopMonitoring() {
  if (monitoringInterval) {
    clearInterval(monitoringInterval);
    monitoringInterval = null;
  }
}

module.exports = {
  logPrediction,
  logRecommendationFeedback,
  logFraudDecision,
  logForecastMAPE,
  detectDataDrift,
  getModelsHealth,
  getMLOpsReport,
  startMonitoring,
  stopMonitoring,
  modelMetrics,
};
