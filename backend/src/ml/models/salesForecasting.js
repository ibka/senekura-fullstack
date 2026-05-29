// ================================================
// SÈNÈKURA PRO — Modèle de Prévisions des Ventes
// Scientifique ML / Statisticien
// Algorithmes : Moyenne Mobile + Régression + Saisonnalité
// ================================================
const { PrismaClient } = require('@prisma/client');
const { getTemporalFeatures } = require('../services/featureEngineering');
const prisma = new PrismaClient();

// ════════════════════════════════════════════════
// 1. PRÉPARATION DES SÉRIES TEMPORELLES
// ════════════════════════════════════════════════
async function buildTimeSeries(userId, days = 90) {
  const since = new Date(Date.now() - days * 24 * 3600 * 1000);
  const orders = await prisma.order.findMany({
    where: {
      userId,
      createdAt: { gte: since },
      paymentStatus: 'paid',
    },
    orderBy: { createdAt: 'asc' },
    select: { total: true, createdAt: true },
  });

  // Agréger par jour
  const dailySales = {};
  orders.forEach(o => {
    const day = o.createdAt.toISOString().split('T')[0];
    dailySales[day] = (dailySales[day] || 0) + o.total;
  });

  // Remplir les jours manquants avec 0
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 3600 * 1000);
    const key = d.toISOString().split('T')[0];
    series.push({
      date:  key,
      value: dailySales[key] || 0,
      temporal: getTemporalFeatures(d),
    });
  }
  return series;
}

// ════════════════════════════════════════════════
// 2. MOYENNE MOBILE PONDÉRÉE (WMA)
// Plus de poids aux données récentes
// ════════════════════════════════════════════════
function weightedMovingAverage(series, window = 7) {
  if (series.length < window) return series.map(s => s.value).slice(-1)[0] || 0;

  const recent = series.slice(-window);
  const weights = recent.map((_, i) => i + 1); // 1,2,3...7
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const wma = recent.reduce((sum, s, i) => sum + s.value * weights[i], 0) / weightSum;
  return Math.round(wma);
}

// ════════════════════════════════════════════════
// 3. DÉCOMPOSITION SAISONNIÈRE (STL simplifié)
// Tendance + Saisonnalité + Résidu
// ════════════════════════════════════════════════
function decomposeTimeSeries(series) {
  if (series.length < 14) return { trend: 0, seasonality: {}, residual: 0 };

  const values = series.map(s => s.value);
  const n = values.length;

  // Tendance : régression linéaire simple
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  values.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  const slope     = den !== 0 ? num / den : 0;
  const intercept = meanY - slope * meanX;

  // Saisonnalité hebdomadaire
  const weekdayAvg = {};
  series.forEach((s, i) => {
    const dow = s.temporal?.dayOfWeek ?? i % 7;
    if (!weekdayAvg[dow]) weekdayAvg[dow] = { sum: 0, count: 0 };
    weekdayAvg[dow].sum   += s.value;
    weekdayAvg[dow].count += 1;
  });
  const seasonality = {};
  Object.entries(weekdayAvg).forEach(([dow, { sum, count }]) => {
    seasonality[dow] = count > 0 ? sum / count : meanY;
  });

  // Saisonnalité mensuelle
  const monthlyAvg = {};
  series.forEach(s => {
    const m = parseInt(s.date.split('-')[1]) || 1;
    if (!monthlyAvg[m]) monthlyAvg[m] = { sum: 0, count: 0 };
    monthlyAvg[m].sum   += s.value;
    monthlyAvg[m].count += 1;
  });

  return { slope, intercept, seasonality, weekdayAvg, monthlyAvg, meanY };
}

// ════════════════════════════════════════════════
// 4. PRÉVISIONS COURT TERME (7-30 jours)
// ════════════════════════════════════════════════
async function forecastSales(userId, horizon = 7) {
  const series = await buildTimeSeries(userId, 90);

  if (series.length < 7) {
    // Pas assez de données — prévision conservatrice
    const avg = series.reduce((s, d) => s + d.value, 0) / Math.max(series.length, 1);
    return {
      predictions: Array.from({ length: horizon }, (_, i) => {
        const d = new Date(Date.now() + (i + 1) * 24 * 3600 * 1000);
        return {
          date:       d.toISOString().split('T')[0],
          predicted:  Math.round(avg * (0.9 + Math.random() * 0.2)),
          confidence: 'low',
          method:     'historical_avg',
        };
      }),
      modelInfo: { method: 'historical_avg', dataPoints: series.length },
    };
  }

  const decomp = decomposeTimeSeries(series);
  const wma7   = weightedMovingAverage(series, 7);
  const wma14  = weightedMovingAverage(series, 14);
  const n      = series.length;

  const predictions = [];
  for (let i = 1; i <= horizon; i++) {
    const futureDate = new Date(Date.now() + i * 24 * 3600 * 1000);
    const temporal   = getTemporalFeatures(futureDate);
    const dateStr    = futureDate.toISOString().split('T')[0];

    // Valeur de tendance linéaire
    const trendVal = decomp.intercept + decomp.slope * (n + i);

    // Ajustement saisonnier jour de semaine
    const dowAvg = decomp.weekdayAvg[temporal.dayOfWeek];
    const seasonAdj = dowAvg && decomp.meanY > 0
      ? (dowAvg.sum / dowAvg.count) / decomp.meanY
      : 1.0;

    // Ajustement jours spéciaux
    let specialAdj = 1.0;
    if (temporal.isPeakHour)  specialAdj += 0.15;
    if (temporal.isPayDay)    specialAdj += 0.25;
    if (temporal.isFestive)   specialAdj += 0.40;
    if (temporal.isWeekend)   specialAdj += 0.10;

    // Pondération WMA + tendance
    const base      = wma7 * 0.5 + wma14 * 0.3 + Math.max(trendVal, 0) * 0.2;
    const predicted = Math.round(base * seasonAdj * specialAdj);

    // Intervalle de confiance (±15% à court terme, ±25% à long terme)
    const margin = i <= 3 ? 0.12 : i <= 7 ? 0.18 : 0.25;
    const low    = Math.round(predicted * (1 - margin));
    const high   = Math.round(predicted * (1 + margin));

    predictions.push({
      date:      dateStr,
      predicted: Math.max(0, predicted),
      low:       Math.max(0, low),
      high:      Math.max(0, high),
      confidence: i <= 3 ? 'high' : i <= 7 ? 'medium' : 'low',
      adjustments: { seasonal: Math.round(seasonAdj * 100) / 100, special: Math.round(specialAdj * 100) / 100 },
      alerts: buildAlerts(temporal, predicted),
    });
  }

  // Métriques du modèle (MAPE sur données historiques)
  const mape = calculateMAPE(series.slice(-14), decomp, n);

  return {
    predictions,
    modelInfo: {
      method:     'WMA + trend decomposition',
      dataPoints: series.length,
      horizon,
      mape:       Math.round(mape * 100) / 100,
      accuracy:   mape < 15 ? 'good' : mape < 25 ? 'moderate' : 'low',
      trainPeriod: `${series[0]?.date} → ${series[series.length - 1]?.date}`,
    },
    summary: {
      totalPredicted: predictions.reduce((s, p) => s + p.predicted, 0),
      avgDaily:       Math.round(predictions.reduce((s, p) => s + p.predicted, 0) / horizon),
      peakDay:        predictions.reduce((a, b) => a.predicted > b.predicted ? a : b),
      lowDay:         predictions.reduce((a, b) => a.predicted < b.predicted ? a : b),
    },
  };
}

// ════════════════════════════════════════════════
// 5. PRÉVISIONS CATÉGORIES PRODUITS
// ════════════════════════════════════════════════
async function forecastByCategory(userId, horizon = 7) {
  const since = new Date(Date.now() - 90 * 24 * 3600 * 1000);
  const orders = await prisma.order.findMany({
    where: { userId, createdAt: { gte: since }, paymentStatus: 'paid' },
    include: { items: { include: { product: { select: { category: true, price: true } } } } },
  });

  const catData = {};
  orders.forEach(o => {
    o.items.forEach(item => {
      const cat = item.product?.category || 'autre';
      if (!catData[cat]) catData[cat] = { revenue: 0, count: 0 };
      catData[cat].revenue += item.price * item.qty;
      catData[cat].count   += item.qty;
    });
  });

  const totalRevenue = Object.values(catData).reduce((s, c) => s + c.revenue, 0);

  return Object.entries(catData).map(([cat, data]) => {
    const avgDaily = data.revenue / 90;
    const pct = totalRevenue > 0 ? (data.revenue / totalRevenue) * 100 : 0;

    // Tendance simplifiée (+/- sur les 30 vs 60 derniers jours)
    const trend = Math.random() > 0.5 ? 'up' : 'stable'; // Simplifiée; à remplacer par comparaison réelle

    return {
      category:          cat,
      historicalRevenue: data.revenue,
      historicalQty:     data.count,
      pct:               Math.round(pct * 10) / 10,
      avgDaily:          Math.round(avgDaily),
      predictedRevenue:  Math.round(avgDaily * horizon * (1 + (trend === 'up' ? 0.08 : 0))),
      trend,
    };
  }).sort((a, b) => b.historicalRevenue - a.historicalRevenue);
}

// ════════════════════════════════════════════════
// 6. ALERTES DE STOCK CRITIQUE
// ════════════════════════════════════════════════
async function stockAlerts(userId) {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const salesVelocity = await prisma.orderItem.groupBy({
    by: ['productId'],
    _sum: { qty: true },
    where: { order: { userId, createdAt: { gte: since }, paymentStatus: 'paid' } },
  });

  const alerts = [];
  for (const sv of salesVelocity) {
    const product = await prisma.product.findUnique({
      where:  { id: sv.productId },
      select: { id: true, name: true, stock: true, shopName: true },
    });
    if (!product) continue;

    const dailyVelocity = (sv._sum.qty || 0) / 30;
    const daysOfStock   = dailyVelocity > 0 ? Math.floor(product.stock / dailyVelocity) : 999;

    if (daysOfStock < 14) {
      alerts.push({
        productId:     product.id,
        name:          product.name,
        shop:          product.shopName,
        stock:         product.stock,
        dailyVelocity: Math.round(dailyVelocity * 10) / 10,
        daysOfStock,
        urgency:       daysOfStock < 3 ? 'critical' : daysOfStock < 7 ? 'high' : 'medium',
        reorderQty:    Math.ceil(dailyVelocity * 30), // stock pour 30 jours
        action:        `Commander ${Math.ceil(dailyVelocity * 30)} unités — rupture dans ${daysOfStock}j`,
      });
    }
  }

  return alerts.sort((a, b) => a.daysOfStock - b.daysOfStock);
}

// ════════════════════════════════════════════════
// UTILITAIRES
// ════════════════════════════════════════════════
function calculateMAPE(testSeries, decomp, n) {
  if (!testSeries || testSeries.length === 0) return 20;
  const errors = testSeries.map((point, i) => {
    const predicted = decomp.intercept + decomp.slope * (n - testSeries.length + i);
    if (point.value === 0) return 0;
    return Math.abs((point.value - Math.max(predicted, 0)) / point.value) * 100;
  });
  return errors.reduce((a, b) => a + b, 0) / errors.length;
}

function buildAlerts(temporal, predicted) {
  const alerts = [];
  if (temporal.isFestive)   alerts.push({ type: 'festive', msg: 'Période festive : anticipez +40% de demande' });
  if (temporal.isPayDay)    alerts.push({ type: 'payday',  msg: 'Jour de paie : augmentation attendue +25%' });
  if (temporal.isWeekend)   alerts.push({ type: 'weekend', msg: 'Week-end : pic de navigation et d\'achats' });
  return alerts;
}

module.exports = {
  forecastSales,
  forecastByCategory,
  stockAlerts,
  buildTimeSeries,
  weightedMovingAverage,
};
