# 🤖 Sènèkura Pro — Documentation ML & IA

## Architecture des modèles

```
backend/src/ml/
├── services/
│   └── featureEngineering.js    ← Feature Store (RFM, features produit/véhicule/temporelles)
├── models/
│   ├── recommendationEngine.js  ← Collaborative Filtering + Content-Based + Hybride
│   ├── salesForecasting.js      ← WMA + Décomposition saisonnière + Alertes stock
│   ├── fraudDetection.js        ← Isolation Forest + Règles métier
│   ├── dynamicPricing.js        ← Pricing ML véhicules + Prix dynamique produits
│   ├── customerSegmentation.js  ← RFM Scoring + K-Means clustering
│   └── ml_training.py           ← Scripts Python avancés (Régression, K-Means)
├── pipelines/
│   └── mlPipeline.js            ← Orchestrateur — coordonne tous les modèles
└── monitoring/
    └── mlopsMonitoring.js       ← MLOps, drift detection, health check
```

---

## 1. Feature Engineering

### Features utilisateur (RFM)
| Feature | Description | Usage |
|---------|-------------|-------|
| `recency` | Jours depuis dernier achat | Segmentation, Reco |
| `frequency` | Nombre de commandes | RFM scoring |
| `monetary` | CA total généré | RFM scoring, LTV |
| `avgBasket` | Panier moyen | Pricing, Reco |
| `topCategories` | Top 3 catégories achetées | Content-based reco |
| `rfmScore` | Score R/F/M (1-5 chacun) | Segmentation |
| `segment` | champion/loyal/potential/at_risk/hibernating | CRM |

### Features véhicule (Auto-Kura)
| Feature | Description |
|---------|-------------|
| `ageDepreciation` | `max(0.3, 1 - age × depRate)` |
| `kmDepreciation`  | `max(0.5, 1 - km × 0.000003)` |
| `typeMultiplier`  | SUV/Pickup +25%, Moto -60% |
| `fuelMultiplier`  | Hybride +15%, Diesel +5% |
| `qualityScore`    | 0-100 basé sur âge, km, vérification |
| `locationBonus`   | +5% si Ouagadougou |

### Features temporelles
| Feature | Valeur | Impact |
|---------|--------|--------|
| `isPayDay` | 1,15,25,30,31 du mois | +25% ventes |
| `isFestive` | Fête nationale BF | +40% ventes |
| `isWeekend` | Sam/Dim | +10% ventes |
| `isPeakHour` | 11h-13h & 17h-20h | Recommandations |

---

## 2. Moteur de Recommandation

### Algorithmes implémentés

**Collaborative Filtering (user-based)**
- Co-achats entre utilisateurs similaires
- Score de similarité Jaccard simplifié
- Pondéré par fréquence de co-achat

**Content-Based Filtering**
- Basé sur catégories préférées (topCategories)
- Scoring par proximité de prix (avgBasket ± 30%)
- Boost popularité (rating, reviewCount, discount)

**Hybride (production)**
```
score_hybride = CF_score × 0.6 + CB_score × 0.4  (utilisateurs actifs)
score_hybride = CF_score × 0.2 + CB_score × 0.8  (nouveaux utilisateurs)
```

**Cross-sell**
- Produits fréquemment achetés ensemble (market basket analysis)
- Jointure sur OrderItems par OrderId commun

### Métriques cibles
| Métrique | Seuil acceptable | Seuil excellent |
|----------|-----------------|-----------------|
| CTR (Click-Through Rate) | > 5% | > 12% |
| Précision@10 | > 30% | > 50% |
| Diversité | > 0.6 | > 0.8 |

---

## 3. Prévisions des Ventes

### Algorithme WMA (Weighted Moving Average)
```
WMA_7 = Σ(valeur[i] × poids[i]) / Σ(poids)
poids = [1, 2, 3, 4, 5, 6, 7]  (plus récent = plus lourd)
```

### Décomposition STL simplifiée
```
valeur = tendance + saisonnalité_dow + saisonnalité_payday + résidu
tendance = régression_linéaire(série_historique)
saisonnalité_dow = moyenne_par_jour_semaine / moyenne_globale
```

### Ajustements burkinabè
| Événement | Coefficient | Base |
|-----------|-------------|------|
| Fête nationale (11 déc) | ×1.40 | Données historiques |
| Jour de paie (1,15,25,30) | ×1.25 | Enquêtes terrain |
| Samedi | ×1.20 | Analyse 12 mois |
| Ramadan | ×0.85 | Données sectorielles |

### Intervalles de confiance
- H = 1-3 jours : ±12%
- H = 4-7 jours : ±18%
- H = 8-30 jours : ±25%

### Métriques de performance
| Métrique | Formule | Objectif |
|----------|---------|---------|
| MAPE | `mean(|actual-pred| / actual × 100)` | < 15% |
| RMSE | `√(mean((actual-pred)²))` | < 50K FCFA |
| MAE  | `mean(|actual-pred|)` | < 30K FCFA |

---

## 4. Détection de Fraude

### Règles métier (Rule-based)
| Règle | Condition | Score risque |
|-------|-----------|-------------|
| HIGH_AMOUNT | > 5× panier moyen | +25 |
| HIGH_FREQUENCY | > 5 commandes/24h | +20 |
| HIGH_FAILURE_RATE | > 30% paiements échoués | +15 |
| UNUSUAL_HOUR | 00h-05h | +10 |
| NEW_ACCOUNT_LARGE | Compte < 7j + montant > 50K | +20 |

### Modèle ML (Isolation Forest)
```
anomaly_score = 2^(-avg_path_length / c(n))
c(n) = 2 × (ln(n-1) + 0.5772) - 2(n-1)/n  # constante normalisation
score > 0.7 → suspect (+10-20 pts risque)
```

### Décisions
| Score | Décision | Action |
|-------|----------|--------|
| 0-39 | ALLOW | Transaction approuvée |
| 40-69 | REVIEW | OTP SMS requis |
| 70-100 | BLOCK | Transaction bloquée + alerte |

---

## 5. Pricing Dynamique

### Estimation prix véhicule
```
prix = base_marque
     × max(0.3, 1 - age × dep_rate)
     × max(0.5, 1 - km × 0.000003)
     × multiplicateur_type
     × multiplicateur_carburant
     × (1.05 si vérifié)
     × bonus_localisation
     + valeur_options
     × ajustement_marché_BF
```

### Pricing dynamique produits
| Condition | Ajustement |
|-----------|-----------|
| > 50 ventes/7j | +10% |
| Stock < 5 unités | +13% |
| Stock > 100 unités | -5% |
| Période festive | +5% |
| Limite max | +20% |
| Limite min | -15% |

---

## 6. Segmentation RFM

### Scoring (1-5 par dimension)

**Recency (R)**
| Score | Condition |
|-------|-----------|
| 5 | < 7 jours |
| 4 | 7-30 jours |
| 3 | 30-90 jours |
| 2 | 90-180 jours |
| 1 | > 180 jours |

**Frequency (F)**
| Score | Condition |
|-------|-----------|
| 5 | > 20 commandes |
| 4 | 10-20 commandes |
| 3 | 5-10 commandes |
| 2 | 2-5 commandes |
| 1 | 1-2 commandes |

**Monetary (M)**
| Score | Condition |
|-------|-----------|
| 5 | > 500 000 FCFA |
| 4 | 200-500K FCFA |
| 3 | 100-200K FCFA |
| 2 | 50-100K FCFA |
| 1 | < 50 000 FCFA |

### Segments et actions CRM
| Segment | RFM total | Action |
|---------|-----------|--------|
| Champion | ≥ 12 | Programme VIP, offres exclusives |
| Loyal | 9-11 | Fidélité, remises personnalisées |
| New Customer | R=5, F=1 | Accueil, -10% 2e commande |
| Potential | R≥3, F≤2 | Onboarding, découverte |
| At Risk | R≤2, F≥3 | Réactivation urgente |
| Hibernating | ≤ 6 | Win-back légère |

---

## 7. MLOps & Monitoring

### Métriques trackées
```javascript
logPrediction(model, latencyMs, error)   // latence + erreurs
logRecommendationFeedback(clicked)        // CTR recommandations
logFraudDecision(decision)                // taux blocage
logForecastMAPE(mape)                    // précision prévisions
```

### Détection de drift (PSI)
```
PSI = |mean_shift| + |std_shift| × 0.5
PSI < 0.10 → Distribution stable (vert)
PSI 0.10-0.20 → Légère déviation (jaune)
PSI > 0.20 → Drift significatif → RÉENTRAÎNER (rouge)
```

### Endpoints MLOps
```
GET  /api/ai/mlops              → Rapport complet
GET  /api/ai/recommendations    → Reco hybride
GET  /api/ai/forecast?horizon=7 → Prévisions 7-30j
GET  /api/ai/segment            → Profil RFM
POST /api/ai/fraud-check        → Analyse transaction
POST /api/ai/price-estimate     → Estimation véhicule
GET  /api/ai/dynamic-price/:id  → Prix dynamique produit
GET  /api/ai/stock-alerts       → Alertes rupture stock
GET  /api/ai/cross-sell/:id     → Produits associés
GET  /api/ai/segments           → Tous les segments
GET  /api/ai/insights           → Insights Claude + ML
POST /api/ai/chat               → Chat Claude
```

---

## 8. Scripts Python — Exécution

```bash
# Entraînement et rapport ML complet
cd backend/src/ml/models
python3 ml_training.py

# Résultats attendus :
# R² modèle prix     : > 0.65
# MAPE test          : < 35%
# Silhouette K-Means : > 0.25
# Rapport JSON       : ml_report.json
```

---

## 9. Prochaines étapes ML

- [ ] **Gradient Boosting** (XGBoost natif Python) pour pricing véhicule
- [ ] **LSTM** (TensorFlow.js) pour prévisions longue durée (90j)
- [ ] **NLP** — Analyse sentiment des avis clients
- [ ] **Computer Vision** — Évaluation qualité photos annonces auto
- [ ] **Graph Neural Network** — Recommandations basées sur réseau social
- [ ] **Reinforcement Learning** — Optimisation des prix en temps réel
- [ ] **A/B Testing framework** — Tests statistiques sur modèles
- [ ] **Feature Store** Redis — Cache features à faible latence

---

*Sènèkura Pro — ML Layer v1.0 — Équipe Data Science 2026*
