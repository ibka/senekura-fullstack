#!/usr/bin/env python3
"""
================================================
SÈNÈKURA PRO — Scripts Python ML Avancés
Équipe Data Science / Scientifique ML
Entraînement offline des modèles plus lourds
================================================
"""

import json
import math
import random
import statistics
from datetime import datetime, timedelta
from collections import defaultdict

# ════════════════════════════════════════════════
# 1. ANALYSE STATISTIQUE DES DONNÉES
# ════════════════════════════════════════════════

def describe_dataset(data: list[float]) -> dict:
    """Statistiques descriptives complètes."""
    if not data:
        return {}
    n = len(data)
    sorted_data = sorted(data)
    mean = statistics.mean(data)
    return {
        "n":        n,
        "mean":     round(mean, 2),
        "median":   round(statistics.median(data), 2),
        "std":      round(statistics.stdev(data) if n > 1 else 0, 2),
        "min":      min(data),
        "max":      max(data),
        "q1":       round(sorted_data[n // 4], 2),
        "q3":       round(sorted_data[3 * n // 4], 2),
        "iqr":      round(sorted_data[3 * n // 4] - sorted_data[n // 4], 2),
        "skewness": round(_skewness(data, mean), 3),
        "cv":       round(statistics.stdev(data) / mean * 100 if mean != 0 and n > 1 else 0, 2),
    }

def _skewness(data: list[float], mean: float) -> float:
    n = len(data)
    if n < 3:
        return 0.0
    std = statistics.stdev(data)
    if std == 0:
        return 0.0
    return (n / ((n-1) * (n-2))) * sum(((x - mean) / std) ** 3 for x in data)


# ════════════════════════════════════════════════
# 2. RÉGRESSION LINÉAIRE (Moindres Carrés)
# Pour prédiction de prix véhicules
# ════════════════════════════════════════════════

class LinearRegression:
    """Régression linéaire multiple — implémentation pure Python."""

    def __init__(self):
        self.coefs_     = []
        self.intercept_ = 0.0
        self.r2_        = 0.0
        self.rmse_      = 0.0
        self.mae_       = 0.0
        self.feature_names_ = []

    def fit(self, X: list[list[float]], y: list[float], feature_names: list[str] = None):
        n, p = len(X), len(X[0]) if X else 0
        if n < p + 1:
            raise ValueError(f"Pas assez d'échantillons ({n}) pour {p} features.")

        self.feature_names_ = feature_names or [f"x{i}" for i in range(p)]

        # Normaliser X (Z-score)
        self.means_  = [statistics.mean(col) for col in zip(*X)]
        self.stds_   = [statistics.stdev(col) if len(col) > 1 else 1.0 for col in zip(*X)]
        Xn = [[(X[i][j] - self.means_[j]) / max(self.stds_[j], 1e-8)
                for j in range(p)] for i in range(n)]

        # Gradient Descent
        w = [0.0] * p
        b = 0.0
        lr = 0.01
        epochs = 1000
        y_mean = statistics.mean(y)

        for _ in range(epochs):
            preds = [sum(w[j] * Xn[i][j] for j in range(p)) + b for i in range(n)]
            errors = [preds[i] - y[i] for i in range(n)]
            for j in range(p):
                grad_w = sum(errors[i] * Xn[i][j] for i in range(n)) / n
                w[j] -= lr * grad_w
            b -= lr * sum(errors) / n

        self.coefs_     = w
        self.intercept_ = b
        preds_final = self.predict(X)
        ss_res = sum((y[i] - preds_final[i]) ** 2 for i in range(n))
        ss_tot = sum((y[i] - y_mean) ** 2 for i in range(n))
        self.r2_   = 1 - ss_res / max(ss_tot, 1e-8)
        self.rmse_ = math.sqrt(sum((y[i] - preds_final[i]) ** 2 for i in range(n)) / n)
        self.mae_  = sum(abs(y[i] - preds_final[i]) for i in range(n)) / n
        return self

    def predict(self, X: list[list[float]]) -> list[float]:
        p = len(self.coefs_)
        results = []
        for row in X:
            xn = [(row[j] - self.means_[j]) / max(self.stds_[j], 1e-8) for j in range(p)]
            results.append(sum(self.coefs_[j] * xn[j] for j in range(p)) + self.intercept_)
        return results

    def feature_importance(self) -> dict:
        total = sum(abs(c) for c in self.coefs_) or 1.0
        return {self.feature_names_[i]: round(abs(self.coefs_[i]) / total * 100, 2)
                for i in range(len(self.coefs_))}

    def summary(self) -> dict:
        return {
            "r2":        round(self.r2_, 4),
            "rmse":      round(self.rmse_, 2),
            "mae":       round(self.mae_, 2),
            "intercept": round(self.intercept_, 2),
            "coefficients": {self.feature_names_[i]: round(self.coefs_[i], 4)
                             for i in range(len(self.coefs_))},
            "feature_importance": self.feature_importance(),
        }


# ════════════════════════════════════════════════
# 3. MODÈLE PRIX VÉHICULE — ENTRAÎNEMENT
# ════════════════════════════════════════════════

def generate_vehicle_dataset(n: int = 500) -> tuple[list[list[float]], list[float]]:
    """Génère un dataset simulé de véhicules burkinabè."""
    BRANDS = {"toyota": 8e6, "mercedes": 16e6, "nissan": 9e6,
              "hyundai": 10e6, "renault": 7e6, "peugeot": 7.5e6}
    TYPE_M = {"suv": 1.25, "pickup": 1.30, "sedan": 1.0, "moto": 0.40}
    FUEL_M = {"diesel": 1.05, "essence": 1.0, "hybride": 1.15}

    X, y = [], []
    for _ in range(n):
        brand   = random.choice(list(BRANDS.keys()))
        year    = random.randint(2010, 2024)
        km      = random.randint(0, 200_000)
        vtype   = random.choice(list(TYPE_M.keys()))
        fuel    = random.choice(list(FUEL_M.keys()))
        opts    = random.randint(0, 8)
        verified = random.random() > 0.4

        age   = 2025 - year
        base  = BRANDS[brand]
        price = (base
                 * max(0.3, 1 - age * 0.08)
                 * max(0.5, 1 - km * 3e-6)
                 * TYPE_M[vtype]
                 * FUEL_M[fuel]
                 * (1.05 if verified else 1.0)
                 + opts * 200_000)
        noise = price * random.gauss(0, 0.05)  # bruit 5%
        price = max(500_000, price + noise)

        X.append([
            age,
            km / 100_000,           # normalisation
            TYPE_M[vtype],
            FUEL_M[fuel],
            opts,
            1 if verified else 0,
            list(BRANDS.keys()).index(brand) / len(BRANDS),
        ])
        y.append(price / 1_000_000)  # en millions FCFA

    return X, y


def train_vehicle_price_model():
    """Entraîne et évalue le modèle de prix véhicule."""
    print("🚗 Entraînement modèle prix véhicule Auto-Kura BF...")

    X, y = generate_vehicle_dataset(500)

    # Split train/test (80/20)
    split = int(len(X) * 0.8)
    X_train, X_test = X[:split], X[split:]
    y_train, y_test = y[:split], y[split:]

    model = LinearRegression()
    model.fit(X_train, y_train, feature_names=[
        "age", "km_norm", "type_mult", "fuel_mult",
        "options", "verified", "brand_idx"
    ])

    # Évaluation sur test set
    preds_test  = model.predict(X_test)
    test_errors = [abs(y_test[i] - preds_test[i]) for i in range(len(y_test))]
    test_mape   = statistics.mean([
        abs(y_test[i] - preds_test[i]) / max(y_test[i], 0.01) * 100
        for i in range(len(y_test))
    ])

    summary = model.summary()
    print(f"\n📊 Résultats du modèle :")
    print(f"  R²   : {summary['r2']}")
    print(f"  RMSE : {summary['rmse']:.4f} M FCFA ({summary['rmse']*1e6:,.0f} FCFA)")
    print(f"  MAE  : {summary['mae']:.4f} M FCFA")
    print(f"  MAPE (test) : {test_mape:.2f}%")
    print(f"\n📈 Importance des features :")
    for feat, imp in sorted(summary['feature_importance'].items(), key=lambda x: -x[1]):
        print(f"  {feat:20s} : {imp:6.2f}%")

    return model, {"r2": summary['r2'], "rmse": summary['rmse'], "mape_test": round(test_mape, 2)}


# ════════════════════════════════════════════════
# 4. SÉRIES TEMPORELLES — ANALYSE AVANCÉE
# ════════════════════════════════════════════════

def generate_sales_series(days: int = 180) -> list[dict]:
    """Génère une série temporelle de ventes simulées avec saisonnalité."""
    base = 50_000
    series = []
    for i in range(days):
        d = datetime(2025, 1, 1) + timedelta(days=i)
        # Tendance linéaire
        trend = base + i * 200
        # Saisonnalité hebdomadaire
        week_pattern = [0.7, 0.9, 1.0, 1.1, 1.3, 1.5, 1.2]
        seasonal = week_pattern[d.weekday()]
        # Saisonnalité mensuelle (fin de mois = paie)
        month_boost = 1.25 if d.day in [25, 26, 27, 28, 29, 30, 31, 1] else 1.0
        # Bruit
        noise = random.gauss(1.0, 0.08)
        value = max(0, trend * seasonal * month_boost * noise)
        series.append({"date": d.strftime("%Y-%m-%d"), "value": round(value)})
    return series

def compute_moving_averages(series: list[dict], windows: list[int] = [7, 14, 30]) -> dict:
    """Calcule plusieurs moyennes mobiles."""
    values = [s["value"] for s in series]
    results = {}
    for w in windows:
        ma = []
        for i in range(len(values)):
            if i < w - 1:
                ma.append(None)
            else:
                ma.append(round(statistics.mean(values[i-w+1:i+1]), 2))
        results[f"MA{w}"] = ma
    return results

def detect_seasonality(series: list[dict]) -> dict:
    """Décompose la saisonnalité hebdomadaire et mensuelle."""
    by_weekday = defaultdict(list)
    by_day_of_month = defaultdict(list)
    for s in series:
        d = datetime.fromisoformat(s["date"])
        by_weekday[d.weekday()].append(s["value"])
        by_day_of_month[d.day].append(s["value"])

    overall_mean = statistics.mean(s["value"] for s in series)
    DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]

    weekday_indices = {}
    for dow, vals in by_weekday.items():
        avg = statistics.mean(vals)
        weekday_indices[DAYS[dow]] = round(avg / max(overall_mean, 1), 3)

    return {
        "weekday_indices": weekday_indices,
        "peak_day": max(weekday_indices, key=weekday_indices.get),
        "low_day":  min(weekday_indices, key=weekday_indices.get),
        "overall_mean": round(overall_mean, 2),
    }


# ════════════════════════════════════════════════
# 5. CLUSTERING K-MEANS — SEGMENTATION AVANCÉE
# ════════════════════════════════════════════════

class KMeans:
    """K-Means clustering pur Python avec initialisation K-Means++."""

    def __init__(self, k: int = 5, max_iter: int = 300, random_state: int = 42):
        self.k           = k
        self.max_iter    = max_iter
        self.random_state = random_state
        self.centroids_  = []
        self.labels_     = []
        self.inertia_    = 0.0
        random.seed(random_state)

    @staticmethod
    def _dist(a: list[float], b: list[float]) -> float:
        return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

    def _kmeans_plus_plus(self, X: list[list[float]]) -> list[list[float]]:
        """Initialisation K-Means++ pour meilleure convergence."""
        centroids = [random.choice(X)]
        for _ in range(self.k - 1):
            dists = [min(self._dist(x, c) ** 2 for c in centroids) for x in X]
            total = sum(dists)
            probs = [d / total for d in dists]
            cumulative = 0.0
            r = random.random()
            for i, p in enumerate(probs):
                cumulative += p
                if r <= cumulative:
                    centroids.append(X[i])
                    break
        return centroids

    def fit(self, X: list[list[float]]) -> 'KMeans':
        self.centroids_ = self._kmeans_plus_plus(X)
        for _ in range(self.max_iter):
            labels = [min(range(self.k), key=lambda k: self._dist(x, self.centroids_[k])) for x in X]
            new_centroids = []
            for k in range(self.k):
                pts = [X[i] for i, l in enumerate(labels) if l == k]
                if pts:
                    new_centroids.append([statistics.mean(col) for col in zip(*pts)])
                else:
                    new_centroids.append(self.centroids_[k])
            if new_centroids == self.centroids_:
                break
            self.centroids_ = new_centroids
        self.labels_  = labels
        self.inertia_ = sum(self._dist(X[i], self.centroids_[labels[i]]) ** 2 for i in range(len(X)))
        return self

    def predict(self, X: list[list[float]]) -> list[int]:
        return [min(range(self.k), key=lambda k: self._dist(x, self.centroids_[k])) for x in X]

    def silhouette_score(self, X: list[list[float]]) -> float:
        """Score de silhouette moyen (qualité du clustering)."""
        if len(X) < 2 * self.k:
            return 0.0
        scores = []
        for i, x in enumerate(X):
            label_i = self.labels_[i]
            same    = [X[j] for j, l in enumerate(self.labels_) if l == label_i and j != i]
            a = statistics.mean(self._dist(x, y) for y in same) if same else 0.0
            other_means = []
            for k in range(self.k):
                if k == label_i:
                    continue
                others = [X[j] for j, l in enumerate(self.labels_) if l == k]
                if others:
                    other_means.append(statistics.mean(self._dist(x, y) for y in others))
            b = min(other_means) if other_means else 0.0
            s = (b - a) / max(a, b, 1e-8)
            scores.append(s)
        return round(statistics.mean(scores), 4)


def run_rfm_clustering(n_customers: int = 200) -> dict:
    """Simule et clusterise des données RFM."""
    print("\n👥 Segmentation RFM K-Means++...")
    rfm_data = [
        [random.uniform(1, 365), random.randint(1, 30), random.uniform(5_000, 500_000)]
        for _ in range(n_customers)
    ]
    # Normalisation Min-Max
    for col in range(3):
        vals = [r[col] for r in rfm_data]
        mn, mx = min(vals), max(vals)
        for r in rfm_data:
            r[col] = (r[col] - mn) / max(mx - mn, 1e-8)

    model  = KMeans(k=5, max_iter=200)
    model.fit(rfm_data)
    sil    = model.silhouette_score(rfm_data)
    labels = model.labels_

    dist = defaultdict(int)
    for l in labels:
        dist[l] += 1

    print(f"  Inertie     : {model.inertia_:.4f}")
    print(f"  Silhouette  : {sil}")
    print(f"  Distribution: { {k: round(v/n_customers*100,1) for k,v in dist.items()} }")
    return {"inertia": round(model.inertia_, 4), "silhouette": sil, "distribution": dict(dist)}


# ════════════════════════════════════════════════
# 6. RAPPORT COMPLET
# ════════════════════════════════════════════════

def run_full_ml_report():
    print("=" * 56)
    print("🇧🇫 SÈNÈKURA PRO — Rapport ML complet")
    print("=" * 56)

    # 1. Modèle véhicule
    model, metrics = train_vehicle_price_model()

    # 2. Séries temporelles
    print("\n📈 Analyse séries temporelles (180 jours)...")
    series = generate_sales_series(180)
    mas    = compute_moving_averages(series, [7, 14, 30])
    seas   = detect_seasonality(series)
    stats  = describe_dataset([s["value"] for s in series])
    print(f"  Jour de pointe  : {seas['peak_day']}")
    print(f"  Jour creux      : {seas['low_day']}")
    print(f"  Vente moyenne   : {stats['mean']:,.0f} FCFA")
    print(f"  Écart-type      : {stats['std']:,.0f} FCFA")
    print(f"  Asymétrie (skew): {stats['skewness']}")

    # 3. Clustering RFM
    seg_results = run_rfm_clustering(300)

    # 4. Export JSON
    report = {
        "generated_at":  datetime.now().isoformat(),
        "vehicle_model": metrics,
        "time_series":   {"n_days": len(series), "stats": stats, "seasonality": seas},
        "segmentation":  seg_results,
    }
    with open("ml_report.json", "w") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    print(f"\n✅ Rapport sauvegardé : ml_report.json")
    print("=" * 56)
    return report


if __name__ == "__main__":
    run_full_ml_report()
