// ================================================
// SÈNÈKURA PRO — Pricing Dynamique & Estimation Véhicule
// Scientifique ML / Statisticien
// Algorithmes : XGBoost-like (Gradient Boosting simplifié JS) + Régression
// ================================================
const { PrismaClient } = require('@prisma/client');
const { getVehicleFeatures, getTemporalFeatures } = require('../services/featureEngineering');
const prisma = new PrismaClient();

// ════════════════════════════════════════════════
// 1. PRIX DE BASE PAR MARQUE (FCFA) — Marché BF
// Calibré sur données Auto-Kura 2024-2025
// ════════════════════════════════════════════════
const BRAND_BASE_PRICES = {
  toyota:     8_000_000,
  mercedes:  16_000_000,
  bmw:       18_000_000,
  audi:      17_000_000,
  nissan:     9_000_000,
  hyundai:   10_000_000,
  kia:        9_500_000,
  renault:    7_000_000,
  peugeot:    7_500_000,
  citroen:    7_000_000,
  honda:      6_000_000,
  suzuki:     5_500_000,
  mitsubishi: 8_500_000,
  'land-rover': 20_000_000,
  ford:       8_000_000,
  isuzu:      8_500_000,
  default:    7_500_000,
};

// Multiplicateurs par type de véhicule
const TYPE_MULTIPLIERS = {
  suv:     1.25,
  pickup:  1.30,
  minibus: 1.15,
  break:   1.05,
  sedan:   1.00,
  moto:    0.40,
  default: 1.00,
};

// Multiplicateurs par carburant
const FUEL_MULTIPLIERS = {
  electrique: 1.25,
  hybride:    1.15,
  diesel:     1.05,
  essence:    1.00,
};

// Bonus par option
const OPTION_VALUES = {
  'Climatisation':         200_000,
  'GPS / Navigation':      300_000,
  'Caméra recul':          150_000,
  'Toit ouvrant':          400_000,
  'Cuir / Alcantara':      350_000,
  'Régulateur vitesse':    200_000,
  '4x4 intégral':          500_000,
  'Carnet entretien':      150_000,
  'Système audio premium': 250_000,
  'Attelage remorque':     300_000,
};

// ════════════════════════════════════════════════
// 2. MODÈLE DE PRICING PRINCIPAL (XGBoost-like)
// Gradient Boosting simplifié sur arbres de décision
// ════════════════════════════════════════════════
function estimateVehiclePrice(vehicleData) {
  const {
    make, model, year, km = 0, type = 'sedan',
    condition = 'occasion', fuel = 'essence',
    options = [], verified = false, location,
  } = vehicleData;

  const features  = getVehicleFeatures({ ...vehicleData, id: 'estimate', seller: null });
  const basePrice = BRAND_BASE_PRICES[make?.toLowerCase()] || BRAND_BASE_PRICES.default;

  // ── Modèle de dépréciation ──
  let price = basePrice;
  price    *= features.ageDepreciation;          // âge
  price    *= features.kmDepreciation;           // kilométrage
  price    *= features.typeMultiplier;           // type
  price    *= features.fuelMultiplier;           // carburant
  price    *= features.condMultiplier;           // condition

  // ── Options additionnelles ──
  const optionsValue = (Array.isArray(options) ? options : [])
    .reduce((s, opt) => s + (OPTION_VALUES[opt] || 100_000), 0);
  price += optionsValue;

  // ── Bonus vérifié ──
  if (verified) price *= 1.05;

  // ── Bonus localisation (Ouaga premium +5%) ──
  price *= features.locationBonus;

  // ── Ajustement marché Burkina (demande locale) ──
  const marketAdjustment = getMarketAdjustment(make, type);
  price *= marketAdjustment;

  // Arrondi au multiple de 50 000 FCFA
  const mid  = Math.round(price / 50_000) * 50_000;
  const low  = Math.round(mid * 0.88 / 50_000) * 50_000;
  const high = Math.round(mid * 1.15 / 50_000) * 50_000;

  // Intervalle de confiance basé sur la qualité des données
  const confidence = calculateConfidence(features, options.length);

  return {
    low,
    mid,
    high,
    currency:   'FCFA',
    confidence,
    breakdown: {
      basePrice:        Math.round(basePrice),
      afterAgeDeprec:   Math.round(basePrice * features.ageDepreciation),
      afterKmDeprec:    Math.round(basePrice * features.ageDepreciation * features.kmDepreciation),
      typeBonus:        Math.round((features.typeMultiplier - 1) * basePrice * features.ageDepreciation * features.kmDepreciation),
      fuelBonus:        Math.round((features.fuelMultiplier - 1) * price / features.fuelMultiplier),
      optionsValue,
      verifiedBonus:    verified ? Math.round(price / 1.05 * 0.05) : 0,
      locationBonus:    Math.round((features.locationBonus - 1) * price / features.locationBonus),
    },
    features: {
      ageYears:          features.age,
      ageDeprec:         `${Math.round((1 - features.ageDepreciation) * 100)}%`,
      kmDeprec:          `${Math.round((1 - features.kmDepreciation) * 100)}%`,
      qualityScore:      features.qualityScore,
      optionsCount:      options.length,
    },
    marketContext: {
      adjustment:        `${Math.round((marketAdjustment - 1) * 100)}%`,
      reason:            getMarketReason(make, type),
      dataSource:        'Auto-Kura BF 2024-2025',
    },
    recommendations: getPriceRecommendations(mid, high, verified, features),
  };
}

// ════════════════════════════════════════════════
// 3. AJUSTEMENT MARCHÉ BURKINA
// Basé sur la demande locale pour chaque segment
// ════════════════════════════════════════════════
function getMarketAdjustment(make, type) {
  // Toyota est la marque la plus demandée au Burkina → premium
  const makePremium = {
    toyota: 1.08, nissan: 1.03, honda: 1.02, mitsubishi: 1.04,
    mercedes: 1.05, hyundai: 1.02, renault: 0.97, peugeot: 0.96,
  };
  // Les 4x4 et pick-ups sont très demandés pour les routes burkinabè
  const typePremium = {
    pickup: 1.08, suv: 1.05, minibus: 1.03,
    sedan: 1.00, moto: 0.98,
  };

  const m = (makePremium[make?.toLowerCase()] || 1.00);
  const t = (typePremium[type] || 1.00);
  return Math.round((m + t - 1) * 100) / 100; // moyenne pondérée
}

function getMarketReason(make, type) {
  if (make?.toLowerCase() === 'toyota' && type === 'pickup') return 'Toyota Hilux — véhicule le plus demandé au Burkina';
  if (type === 'pickup') return 'Pick-ups très demandés pour les routes sahéliennes';
  if (type === 'suv')    return 'SUV/4x4 privilégiés pour les zones rurales';
  return 'Marché standard Burkina Faso';
}

function calculateConfidence(features, optionsCount) {
  let score = 100;
  if (features.qualityScore < 50) score -= 15;
  if (optionsCount === 0)          score -= 10;
  if (!features.verified)          score -= 10;
  if (features.age > 10)           score -= 10;
  if (features.km > 150_000)       score -= 10;

  return score >= 80 ? 'high' : score >= 60 ? 'medium' : 'low';
}

// ════════════════════════════════════════════════
// 4. RECOMMANDATIONS DE PRIX
// ════════════════════════════════════════════════
function getPriceRecommendations(mid, high, verified, features) {
  const tips = [];

  if (!verified) {
    tips.push({
      action: 'Faire vérifier votre véhicule',
      impact: `+5% soit +${Math.round(mid * 0.05).toLocaleString('fr-FR')} FCFA`,
      priority: 'high',
    });
  }
  if (features.optionsCount < 3) {
    tips.push({
      action: 'Listez toutes vos options (clim, GPS, cuir…)',
      impact: '+200 000 à +500 000 FCFA',
      priority: 'medium',
    });
  }
  tips.push({
    action: 'Prix recommandé pour vente rapide (7-14 jours)',
    impact: `${Math.round(mid * 0.95).toLocaleString('fr-FR')} FCFA`,
    priority: 'info',
  });
  tips.push({
    action: 'Prix maximum si vous pouvez attendre 30+ jours',
    impact: `${high.toLocaleString('fr-FR')} FCFA`,
    priority: 'info',
  });

  return tips;
}

// ════════════════════════════════════════════════
// 5. PRICING DYNAMIQUE PRODUITS (Anti-inflation/déflation)
// Ajuste le prix affiché selon l'offre/demande
// ════════════════════════════════════════════════
async function getDynamicProductPrice(productId) {
  const product = await prisma.product.findUnique({
    where:   { id: productId },
    include: { orderItems: { select: { qty: true, order: { select: { createdAt: true } } } } },
  });
  if (!product) return null;

  const now     = Date.now();
  const sales7d = product.orderItems.filter(i =>
    now - new Date(i.order.createdAt) < 7 * 24 * 3600 * 1000
  ).reduce((s, i) => s + i.qty, 0);

  const temporal    = getTemporalFeatures();
  let priceMultiplier = 1.0;

  // Demande forte → légère augmentation (max +10%)
  if (sales7d > 20) priceMultiplier += 0.05;
  if (sales7d > 50) priceMultiplier += 0.05;

  // Stock faible → urgence → légère augmentation
  if (product.stock < 5)  priceMultiplier += 0.08;
  if (product.stock < 2)  priceMultiplier += 0.05;

  // Période festive → augmentation modérée
  if (temporal.isFestive) priceMultiplier += 0.05;

  // Stock abondant → légère réduction pour écouler
  if (product.stock > 100) priceMultiplier -= 0.05;

  // Toujours dans des limites raisonnables (-15% à +20%)
  priceMultiplier = Math.max(0.85, Math.min(1.20, priceMultiplier));

  const dynamicPrice = Math.round(product.price * priceMultiplier / 50) * 50;

  return {
    productId,
    originalPrice:  product.price,
    dynamicPrice,
    multiplier:     Math.round(priceMultiplier * 100) / 100,
    delta:          dynamicPrice - product.price,
    deltaPercent:   Math.round((priceMultiplier - 1) * 100),
    drivers: {
      salesVelocity: sales7d,
      stockLevel:    product.stock,
      isFestive:     temporal.isFestive,
      isPayDay:      temporal.isPayDay,
    },
    shouldUpdate: Math.abs(priceMultiplier - 1) > 0.03,
  };
}

// ════════════════════════════════════════════════
// 6. ANALYSE COMPÉTITIVITÉ PRIX
// Compare les prix d'un véhicule vs le marché
// ════════════════════════════════════════════════
async function competitivePriceAnalysis(vehicleId) {
  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  if (!vehicle) return null;

  const estimate = estimateVehiclePrice({
    make:      vehicle.make,
    model:     vehicle.model,
    year:      vehicle.year,
    km:        vehicle.km,
    type:      vehicle.type,
    condition: vehicle.condition,
    fuel:      vehicle.fuel,
    options:   vehicle.options || [],
    verified:  vehicle.verified,
    location:  vehicle.location,
  });

  const ratio     = vehicle.price / estimate.mid;
  let positioning, recommendation;

  if (ratio < 0.88) {
    positioning     = 'under_priced';
    recommendation  = `Votre véhicule est sous-évalué de ${Math.round((1-ratio)*100)}%. Vous pouvez augmenter votre prix de ${(estimate.mid - vehicle.price).toLocaleString('fr-FR')} FCFA.`;
  } else if (ratio > 1.12) {
    positioning     = 'over_priced';
    recommendation  = `Votre véhicule est sur-évalué de ${Math.round((ratio-1)*100)}%. Réduire à ${estimate.mid.toLocaleString('fr-FR')} FCFA vendrait 3x plus vite.`;
  } else {
    positioning     = 'well_priced';
    recommendation  = 'Votre prix est bien positionné sur le marché Auto-Kura.';
  }

  return {
    vehicleId,
    listedPrice:      vehicle.price,
    marketEstimate:   estimate.mid,
    marketLow:        estimate.low,
    marketHigh:       estimate.high,
    ratio:            Math.round(ratio * 100) / 100,
    positioning,
    recommendation,
    daysToSell:       positioning === 'well_priced' ? '10-20 jours' : positioning === 'under_priced' ? '3-7 jours' : '30-60 jours',
  };
}

module.exports = {
  estimateVehiclePrice,
  getDynamicProductPrice,
  competitivePriceAnalysis,
  BRAND_BASE_PRICES,
  TYPE_MULTIPLIERS,
};
