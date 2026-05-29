// ================================================
// SÈNÈKURA PRO — Routes IA/ML Complètes v2
// Claude API + 5 modèles ML intégrés
// ================================================
const express   = require('express');
const Anthropic  = require('@anthropic-ai/sdk');
const { protect, optionalAuth } = require('../middleware/auth');
const { runUserPipeline, runMerchantAnalyticsPipeline,
        runTransactionPipeline, runVehiclePipeline, runGlobalPipeline } = require('../ml/pipelines/mlPipeline');
const { hybridRecommend, getCrossSell }           = require('../ml/models/recommendationEngine');
const { forecastSales, stockAlerts }              = require('../ml/models/salesForecasting');
const { analyzeTransaction }                      = require('../ml/models/fraudDetection');
const { estimateVehiclePrice, getDynamicProductPrice, competitivePriceAnalysis } = require('../ml/models/dynamicPricing');
const { analyzeAllSegments, getUserSegmentProfile } = require('../ml/models/customerSegmentation');
const { getMLOpsReport, logPrediction, logRecommendationFeedback } = require('../ml/monitoring/mlopsMonitoring');

const router    = express.Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL     = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6';

const SYSTEM = `Tu es l'assistant IA de Sènèkura, plateforme e-commerce multi-services au Burkina Faso.
Tu t'appelles "Sènè IA". Tu parles français et comprends le bambara/moore.
Tu es expert en : analyse de ventes, estimation véhicules marché BF, recommandations produits, ML/BI.
Contexte : marché FCFA, Toyota = marque #1 BF, pick-ups très demandés pour routes sahéliennes.
Tu es concis, professionnel, bienveillant. Tu peux commencer par "I ni ce !" parfois.`;

// ── POST /api/ai/chat ──
router.post('/chat', optionalAuth, async (req, res) => {
  const t0 = Date.now();
  try {
    const { message, history = [] } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: 'Message vide.' });
    const messages = [
      ...history.map(h => ({ role: h.role, content: h.content })),
      { role: 'user', content: message },
    ];
    const response = await anthropic.messages.create({ model: MODEL, max_tokens: 1024, system: SYSTEM, messages });
    const reply = response.content[0]?.text || 'Impossible de générer une réponse.';
    logPrediction('recommendation', Date.now() - t0);
    res.json({ reply, usage: response.usage, latencyMs: Date.now() - t0 });
  } catch (err) {
    logPrediction('recommendation', Date.now() - t0, err);
    if (err.message?.includes('API key') || err.status === 401) {
      return res.json({
        reply: `I ni ce ! Configurez ANTHROPIC_API_KEY dans le .env pour activer l'IA temps réel.\n\nDemo :\n• Mode +23% cette semaine\n• Augmentez stock velours et pagnes\n• Hilux : 3 contacts — prix compétitif`,
        fallback: true,
      });
    }
    res.status(500).json({ error: 'Erreur IA.' });
  }
});

// ── GET /api/ai/insights ──
router.get('/insights', protect, async (req, res) => {
  const t0 = Date.now();
  try {
    const pipeline = await runMerchantAnalyticsPipeline(req.user.id);
    const { kpis, stockAlerts: alerts, segmentProfile } = pipeline;
    let insights;
    try {
      const ctx = `Vendeur Sènèkura : CA=${kpis.totalCA?.toLocaleString('fr-FR')} FCFA, ${kpis.frequency} commandes, segment=${kpis.segment}, panier=${kpis.avgBasket?.toLocaleString('fr-FR')} FCFA. Alertes stock : ${alerts?.length || 0}.`;
      const resp = await anthropic.messages.create({
        model: MODEL, max_tokens: 600, system: SYSTEM,
        messages: [{ role: 'user', content: `${ctx}\nGénère 4 insights JSON : [{"icon":"emoji","title":"...","body":"...","priority":"high|medium|low"}]. JSON pur uniquement.` }],
      });
      const raw = resp.content[0]?.text || '[]';
      insights = JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      insights = [
        { icon:'📈', title:'Ventes en progression', body:`CA de ${kpis.totalCA?.toLocaleString('fr-FR')} FCFA sur ${kpis.frequency} commandes.`, priority:'high' },
        { icon:'🎯', title:`Segment : ${kpis.segment}`, body:`Panier moyen ${kpis.avgBasket?.toLocaleString('fr-FR')} FCFA.`, priority:'medium' },
        { icon:'⚠️', title:`${alerts?.length || 0} alertes stock`, body: alerts?.length ? alerts.slice(0,2).map(a=>a.action).join(' | ') : 'Stocks OK.', priority: alerts?.length ? 'high' : 'low' },
        { icon:'🚗', title:'Auto-Kura actif', body:'Publiez plus d\'annonces auto pour augmenter vos revenus.', priority:'medium' },
      ];
    }
    logPrediction('forecasting', Date.now() - t0);
    res.json({ insights, pipeline, latencyMs: Date.now() - t0 });
  } catch (err) {
    logPrediction('forecasting', Date.now() - t0, err);
    res.status(500).json({ error: 'Erreur insights ML.' });
  }
});

// ── GET /api/ai/recommendations ──
router.get('/recommendations', protect, async (req, res) => {
  const t0 = Date.now();
  try {
    const { limit = 8 } = req.query;
    const recs = await hybridRecommend(req.user.id, parseInt(limit));
    logPrediction('recommendation', Date.now() - t0);
    res.json({ recommendations: recs, count: recs.length, latencyMs: Date.now() - t0 });
  } catch (err) {
    logPrediction('recommendation', Date.now() - t0, err);
    res.status(500).json({ error: 'Erreur recommandations.' });
  }
});

// ── POST /api/ai/recommendation-feedback ──
router.post('/recommendation-feedback', protect, async (req, res) => {
  logRecommendationFeedback(!!req.body.clicked);
  res.json({ message: 'Feedback enregistré.' });
});

// ── GET /api/ai/cross-sell/:productId ──
router.get('/cross-sell/:productId', optionalAuth, async (req, res) => {
  const t0 = Date.now();
  try {
    const items = await getCrossSell(req.params.productId, 4);
    logPrediction('recommendation', Date.now() - t0);
    res.json({ items, latencyMs: Date.now() - t0 });
  } catch (err) {
    res.status(500).json({ error: 'Erreur cross-sell.' });
  }
});

// ── GET /api/ai/forecast ──
router.get('/forecast', protect, async (req, res) => {
  const t0 = Date.now();
  try {
    const { horizon = 7 } = req.query;
    const result = await forecastSales(req.user.id, parseInt(horizon));
    logPrediction('forecasting', Date.now() - t0);
    res.json({ ...result, latencyMs: Date.now() - t0 });
  } catch (err) {
    logPrediction('forecasting', Date.now() - t0, err);
    res.status(500).json({ error: 'Erreur prévisions.' });
  }
});

// ── GET /api/ai/stock-alerts ──
router.get('/stock-alerts', protect, async (req, res) => {
  try {
    const alerts = await stockAlerts(req.user.id);
    res.json({ alerts, count: alerts.length });
  } catch (err) {
    res.status(500).json({ error: 'Erreur alertes stock.' });
  }
});

// ── POST /api/ai/price-estimate ──
router.post('/price-estimate', protect, async (req, res) => {
  const t0 = Date.now();
  try {
    const result = await runVehiclePipeline(req.body);
    logPrediction('pricing', Date.now() - t0);
    res.json({ ...result, latencyMs: Date.now() - t0 });
  } catch (err) {
    logPrediction('pricing', Date.now() - t0, err);
    res.status(500).json({ error: 'Erreur estimation prix.' });
  }
});

// ── GET /api/ai/dynamic-price/:productId ──
router.get('/dynamic-price/:productId', optionalAuth, async (req, res) => {
  const t0 = Date.now();
  try {
    const result = await getDynamicProductPrice(req.params.productId);
    logPrediction('pricing', Date.now() - t0);
    res.json({ ...result, latencyMs: Date.now() - t0 });
  } catch (err) {
    res.status(500).json({ error: 'Erreur prix dynamique.' });
  }
});

// ── GET /api/ai/competitive-analysis/:vehicleId ──
router.get('/competitive-analysis/:vehicleId', protect, async (req, res) => {
  try {
    const result = await competitivePriceAnalysis(req.params.vehicleId);
    if (!result) return res.status(404).json({ error: 'Véhicule introuvable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Erreur analyse compétitive.' });
  }
});

// ── POST /api/ai/fraud-check ──
router.post('/fraud-check', protect, async (req, res) => {
  const t0 = Date.now();
  try {
    const result = await runTransactionPipeline({ ...req.body, userId: req.user.id });
    res.json({ ...result, latencyMs: Date.now() - t0 });
  } catch (err) {
    res.status(500).json({ error: 'Erreur analyse fraude.' });
  }
});

// ── GET /api/ai/segment ──
router.get('/segment', protect, async (req, res) => {
  try {
    const profile = await getUserSegmentProfile(req.user.id);
    res.json({ profile });
  } catch (err) {
    res.status(500).json({ error: 'Erreur segmentation.' });
  }
});

// ── GET /api/ai/segments ──
router.get('/segments', protect, async (req, res) => {
  try {
    const result = await analyzeAllSegments();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Erreur segmentation globale.' });
  }
});

// ── GET /api/ai/mlops ──
router.get('/mlops', protect, async (req, res) => {
  try {
    const report = await getMLOpsReport();
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: 'Erreur MLOps.' });
  }
});

// ── GET /api/ai/dashboard ──
router.get('/dashboard', protect, async (req, res) => {
  const t0 = Date.now();
  try {
    const result = await runUserPipeline(req.user.id);
    res.json({ ...result, latencyMs: Date.now() - t0 });
  } catch (err) {
    res.status(500).json({ error: 'Erreur dashboard IA.' });
  }
});

// ── POST /api/ai/generate-description ──
router.post('/generate-description', protect, async (req, res) => {
  try {
    const { make, model, year, km, fuel, condition, location, options = [] } = req.body;
    let description;
    try {
      const resp = await anthropic.messages.create({
        model: MODEL, max_tokens: 300, system: SYSTEM,
        messages: [{ role: 'user', content: `Rédige une description d'annonce optimisée pour ${make} ${model} ${year}, ${km}km, ${fuel}, ${condition}, ${location}. Options : ${options.join(', ')||'standard'}. 3-4 phrases, français, sans titre.` }],
      });
      description = resp.content[0]?.text;
    } catch {
      description = `${make} ${model} ${year} en ${condition==='neuf'?'excellent état neuf':'très bon état'}. ${km?`${Number(km).toLocaleString('fr-FR')} km.`:''} ${fuel}. ${options.length?`Équipements : ${options.slice(0,3).join(', ')}.`:''} Essai possible à ${location}.`;
    }
    res.json({ description });
  } catch (err) {
    res.status(500).json({ error: 'Erreur génération description.' });
  }
});

// ── GET /api/ai/global ──
router.get('/global', protect, async (req, res) => {
  try {
    const result = await runGlobalPipeline();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Erreur pipeline global.' });
  }
});

module.exports = router;
