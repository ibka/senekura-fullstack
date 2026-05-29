// ================================================
// SÈNÈKURA PRO — Pipeline ML Orchestrateur
// Ingénieur ML / Ingénieur IA
// Coordonne tous les modèles ML en parallèle
// ================================================
const { hybridRecommend, recommendVehicles, getCrossSell } = require('../models/recommendationEngine');
const { forecastSales, forecastByCategory, stockAlerts }   = require('../models/salesForecasting');
const { analyzeTransaction, getFraudReport }                = require('../models/fraudDetection');
const { estimateVehiclePrice, getDynamicProductPrice, competitivePriceAnalysis } = require('../models/dynamicPricing');
const { analyzeAllSegments, getUserSegmentProfile }         = require('../models/customerSegmentation');
const { getCachedUserFeatures }                             = require('../services/featureEngineering');

// ════════════════════════════════════════════════
// 1. PIPELINE UTILISATEUR COMPLET
// Toutes les inférences pour un utilisateur donné
// ════════════════════════════════════════════════
async function runUserPipeline(userId) {
  const start = Date.now();
  try {
    const [features, recommendations, vehicleRecs, segment, forecast] = await Promise.allSettled([
      getCachedUserFeatures(userId),
      hybridRecommend(userId, 8),
      recommendVehicles(userId, 4),
      getUserSegmentProfile(userId),
      forecastSales(userId, 7),
    ]);

    return {
      userId,
      features:        features.status === 'fulfilled'     ? features.value     : null,
      recommendations: recommendations.status === 'fulfilled' ? recommendations.value : [],
      vehicleRecs:     vehicleRecs.status === 'fulfilled'  ? vehicleRecs.value  : [],
      segment:         segment.status === 'fulfilled'      ? segment.value      : null,
      forecast:        forecast.status === 'fulfilled'     ? forecast.value     : null,
      processingMs:    Date.now() - start,
      computedAt:      new Date().toISOString(),
    };
  } catch (err) {
    console.error('User pipeline error:', err);
    return { userId, error: err.message, processingMs: Date.now() - start };
  }
}

// ════════════════════════════════════════════════
// 2. PIPELINE ANALYTIQUE MARCHAND
// Dashboard BI enrichi pour un vendeur
// ════════════════════════════════════════════════
async function runMerchantAnalyticsPipeline(userId) {
  const start = Date.now();
  try {
    const [features, forecast, forecastCats, alerts, segment] = await Promise.allSettled([
      getCachedUserFeatures(userId),
      forecastSales(userId, 30),
      forecastByCategory(userId, 7),
      stockAlerts(userId),
      getUserSegmentProfile(userId),
    ]);

    const f = features.status === 'fulfilled' ? features.value : {};

    return {
      userId,
      kpis: {
        totalCA:    f.monetary || 0,
        frequency:  f.frequency || 0,
        avgBasket:  f.avgBasket || 0,
        segment:    f.segment || 'unknown',
        rfmTotal:   f.rfmTotal || 0,
      },
      forecast:       forecast.status === 'fulfilled'     ? forecast.value     : null,
      forecastByCategory: forecastCats.status === 'fulfilled' ? forecastCats.value : [],
      stockAlerts:    alerts.status === 'fulfilled'       ? alerts.value       : [],
      segmentProfile: segment.status === 'fulfilled'      ? segment.value      : null,
      processingMs:   Date.now() - start,
      computedAt:     new Date().toISOString(),
    };
  } catch (err) {
    console.error('Merchant analytics pipeline error:', err);
    return { userId, error: err.message };
  }
}

// ════════════════════════════════════════════════
// 3. PIPELINE TRANSACTION (pré-paiement)
// Anti-fraude avant chaque paiement
// ════════════════════════════════════════════════
async function runTransactionPipeline(transactionData) {
  const start = Date.now();
  try {
    const fraudAnalysis = await analyzeTransaction(transactionData);

    return {
      ...fraudAnalysis,
      approved:     fraudAnalysis.decision !== 'BLOCK',
      processingMs: Date.now() - start,
    };
  } catch (err) {
    // En cas d'erreur ML, on laisse passer (fail-open)
    console.error('Transaction pipeline error:', err);
    return {
      decision:    'ALLOW',
      riskScore:   0,
      error:       err.message,
      processingMs: Date.now() - start,
    };
  }
}

// ════════════════════════════════════════════════
// 4. PIPELINE VÉHICULE
// Estimation + analyse compétitive + recommandations similaires
// ════════════════════════════════════════════════
async function runVehiclePipeline(vehicleData, vehicleId = null) {
  const start = Date.now();
  try {
    const estimation = estimateVehiclePrice(vehicleData);

    let competitive = null;
    if (vehicleId) {
      competitive = await competitivePriceAnalysis(vehicleId).catch(() => null);
    }

    return {
      estimation,
      competitive,
      processingMs: Date.now() - start,
      computedAt:   new Date().toISOString(),
    };
  } catch (err) {
    console.error('Vehicle pipeline error:', err);
    return { error: err.message, processingMs: Date.now() - start };
  }
}

// ════════════════════════════════════════════════
// 5. PIPELINE GLOBAL (Admin / BI)
// Stats agrégées sur toute la plateforme
// ════════════════════════════════════════════════
async function runGlobalPipeline() {
  const start = Date.now();
  try {
    const [segmentation, fraudReport] = await Promise.allSettled([
      analyzeAllSegments(),
      getFraudReport(30),
    ]);

    return {
      segmentation: segmentation.status === 'fulfilled' ? segmentation.value : null,
      fraud:        fraudReport.status === 'fulfilled'  ? fraudReport.value  : null,
      processingMs: Date.now() - start,
      computedAt:   new Date().toISOString(),
    };
  } catch (err) {
    console.error('Global pipeline error:', err);
    return { error: err.message };
  }
}

// ════════════════════════════════════════════════
// 6. WARM-UP : précalcul au démarrage
// ════════════════════════════════════════════════
async function warmupPipelines() {
  console.log('🤖 ML Pipelines warming up...');
  try {
    await runGlobalPipeline();
    console.log('✅ Global ML pipeline ready');
  } catch (err) {
    console.warn('⚠️  ML warm-up non-critique:', err.message);
  }
}

module.exports = {
  runUserPipeline,
  runMerchantAnalyticsPipeline,
  runTransactionPipeline,
  runVehiclePipeline,
  runGlobalPipeline,
  warmupPipelines,
};
