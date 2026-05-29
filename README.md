# 🇧🇫 Sènèkura Pro — Full Stack Application

> Plateforme e-commerce multi-services complète — Burkina Faso  
> **Backend** : Node.js · Express · PostgreSQL · Prisma · Socket.IO · Claude AI  
> **Frontend** : HTML5 · CSS3 · JavaScript Vanilla · PWA

---

## 📁 Structure du projet

```
senekura-fullstack/
├── backend/
│   ├── src/
│   │   ├── app.js                  ← Point d'entrée API + Socket.IO
│   │   ├── middleware/
│   │   │   └── auth.js             ← JWT verify middleware
│   │   └── routes/
│   │       ├── auth.js             ← POST /login /register /refresh /me
│   │       ├── products.js         ← GET/POST/PUT/DELETE /products
│   │       ├── vehicles.js         ← Auto-Kura + estimation IA prix
│   │       ├── orders.js           ← Commandes + notifications
│   │       ├── payments.js         ← Orange Money + Moov + webhook
│   │       ├── ai.js               ← Claude API chat + insights + desc
│   │       ├── cart.js             ← Panier utilisateur
│   │       ├── delivery.js         ← Livraisons + tracking
│   │       ├── services.js         ← Services & RDV
│   │       ├── notifications.js    ← Notifications utilisateur
│   │       ├── analytics.js        ← Dashboard BI
│   │       ├── users.js            ← Profil + favoris
│   │       └── upload.js           ← Cloudinary images
│   ├── prisma/
│   │   ├── schema.prisma           ← Schéma PostgreSQL complet
│   │   └── seed.js                 ← Données de test
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── index.html                  ← Accueil
│   ├── js/
│   │   ├── api.js                  ← Client API (remplace data.js)
│   │   ├── data.js                 ← Données statiques (fallback)
│   │   ├── utils.js                ← Fonctions UI partagées
│   │   └── partials.js             ← Nav, sidebar, bottomnav
│   ├── css/                        ← Styles (variables, base, layout, components)
│   └── pages/
│       ├── login.html              ← Auth (connexion + inscription)
│       ├── shop.html               ← Catalogue produits API
│       ├── auto.html               ← Auto-Kura API
│       ├── auto-sell.html          ← Vendre + estimation IA Claude
│       ├── delivery.html           ← Livraison API
│       ├── ai.html                 ← Chat Claude en temps réel
│       ├── analytics.html          ← Dashboard BI API
│       ├── cart.html               ← Panier API
│       ├── orders.html             ← Commandes API
│       ├── notifications.html      ← Notifications API
│       ├── profile.html            ← Profil API
│       └── settings.html           ← Paramètres
├── docker-compose.yml              ← Stack complète en 1 commande
├── nginx.conf                      ← Reverse proxy frontend
└── package.json                    ← Scripts monorepo
```

---

## 🚀 Démarrage rapide

### Option A — Docker (recommandé, tout en une commande)

```bash
# 1. Cloner ou extraire le projet
cd senekura-fullstack

# 2. Copier et configurer l'environnement
cp backend/.env.example backend/.env
# Éditez backend/.env avec votre ANTHROPIC_API_KEY

# 3. Lancer toute la stack
docker-compose up -d

# 4. Ouvrir l'application
# Frontend : http://localhost:3001
# API      : http://localhost:3000
# Adminer  : http://localhost:8080 (DB GUI)
```

---

### Option B — Développement local (sans Docker)

#### Étape 1 — PostgreSQL

```bash
# macOS
brew install postgresql@16 && brew services start postgresql@16

# Ubuntu/Debian
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql

# Créer la base de données
psql -U postgres -c "CREATE USER senekura WITH PASSWORD 'senekura2025';"
psql -U postgres -c "CREATE DATABASE senekura_db OWNER senekura;"
```

#### Étape 2 — Backend

```bash
cd backend

# Installer les dépendances
npm install

# Configurer l'environnement
cp .env.example .env
# Éditez .env : DATABASE_URL, JWT_SECRET, ANTHROPIC_API_KEY

# Migrations et seed
npx prisma migrate dev --name init
node prisma/seed.js

# Démarrer en développement
npm run dev
# API disponible sur http://localhost:3000
```

#### Étape 3 — Frontend

```bash
cd frontend

# Serveur local
npx serve . -p 3001
# Application sur http://localhost:3001
```

---

## 🔑 Compte de test (après seed)

| Champ | Valeur |
|-------|--------|
| Email | ibrahima@senekura.bf |
| Mot de passe | test1234 |

---

## 🌐 Routes API complètes

### Auth
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | /api/auth/register | Créer un compte |
| POST | /api/auth/login | Connexion JWT |
| POST | /api/auth/refresh | Renouveler token |
| GET | /api/auth/me | Profil connecté |
| POST | /api/auth/logout | Déconnexion |

### Produits
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | /api/products | Liste avec filtres |
| GET | /api/products/:id | Détail |
| POST | /api/products | Créer |
| PUT | /api/products/:id | Modifier |
| DELETE | /api/products/:id | Supprimer |

### Auto-Kura
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | /api/vehicles | Catalogue avec filtres |
| GET | /api/vehicles/estimate | Estimation IA du prix |
| GET | /api/vehicles/:id | Fiche détail |
| POST | /api/vehicles | Publier annonce |
| PUT | /api/vehicles/:id | Modifier annonce |
| POST | /api/vehicles/:id/contact | Incrémenter contacts |

### Commandes & Paiements
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | /api/orders/me | Mes commandes |
| POST | /api/orders | Créer commande |
| POST | /api/payments/orange-money | Payer via Orange Money |
| POST | /api/payments/moov | Payer via Moov Flooz |
| POST | /api/payments/simulate | Simuler paiement (dev) |
| POST | /api/payments/webhook | Callback confirmation |

### IA Claude
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | /api/ai/chat | Chat conversationnel |
| GET | /api/ai/insights | Insights ML personnalisés |
| POST | /api/ai/generate-description | Description annonce auto |
| POST | /api/ai/price-estimate | Estimation Claude |

### Autres
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | /api/cart | Panier |
| POST | /api/cart/add | Ajouter au panier |
| GET | /api/delivery/me | Mes livraisons |
| POST | /api/delivery | Commander livraison |
| GET | /api/analytics/dashboard | Dashboard BI |
| GET | /api/notifications | Notifications |
| GET | /api/services | Services & RDV |
| POST | /api/upload/image | Upload Cloudinary |

---

## ⚙️ Variables d'environnement

```bash
# Backend (.env)
DATABASE_URL=postgresql://senekura:senekura2025@localhost:5432/senekura_db
JWT_SECRET=votre_secret_64_caracteres_minimum
ANTHROPIC_API_KEY=sk-ant-...          # Claude AI (optionnel, fallback inclus)
CLOUDINARY_CLOUD_NAME=...             # Upload images (optionnel)
ORANGE_MONEY_CLIENT_ID=...            # Paiement (optionnel, simulation incluse)
MOOV_API_KEY=...                      # Paiement (optionnel)
FRONTEND_URL=http://localhost:3001
PORT=3000
```

---

## 🚢 Déploiement production

### Backend sur Railway

```bash
# Installer Railway CLI
npm install -g @railway/cli

# Déployer
railway login
railway init
railway add postgresql
railway up
railway variables set ANTHROPIC_API_KEY=sk-ant-...
```

### Frontend sur Vercel

```bash
cd frontend
npx vercel --prod
# Définir SENEKURA_API=https://votre-api.railway.app/api dans Vercel env vars
```

### Variables de config frontend

```javascript
// Dans frontend/js/api.js, ligne 1 :
const API_URL = window.SENEKURA_API || 'http://localhost:3000/api';

// Pour le déploiement, ajouter dans index.html :
<script>window.SENEKURA_API = 'https://api.senekura.bf/api';</script>
```

---

## 🛠️ Commandes utiles

```bash
# Base de données
npm run db:migrate      # Appliquer les migrations
npm run db:seed         # Injecter les données de test
npm run db:studio       # Interface graphique Prisma Studio

# Développement
npm run dev             # Frontend + Backend en parallèle

# Docker
docker-compose up -d    # Démarrer tout
docker-compose logs -f  # Voir les logs
docker-compose down     # Arrêter tout

# Tests API avec curl
curl http://localhost:3000/health
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ibrahima@senekura.bf","password":"test1234"}'
```

---

## 📊 Architecture technique

```
┌─────────────────────────────────────────────────┐
│              SÈNÈKURA PRO                        │
├─────────────┬───────────────────────────────────┤
│  FRONTEND   │           BACKEND                  │
│  Vanilla JS │   Node.js + Express + Socket.IO    │
│  PWA ready  │          Port 3000                 │
├─────────────┼───────────────────────────────────┤
│  js/api.js  │──────────→  Routes API REST        │
│             │                   ↓                │
│             │            Prisma ORM              │
│             │                   ↓                │
│             │         PostgreSQL (port 5432)     │
├─────────────┼───────────────────────────────────┤
│  IA Claude  │   POST /api/ai/chat                │
│             │──────────→  Anthropic API          │
│             │             claude-sonnet-4-6      │
├─────────────┼───────────────────────────────────┤
│  Paiements  │   Orange Money / Moov Flooz        │
│             │──────────→  Mobile Money APIs      │
├─────────────┼───────────────────────────────────┤
│  Images     │   Upload photos véhicules/produits │
│             │──────────→  Cloudinary CDN         │
├─────────────┼───────────────────────────────────┤
│  Temps réel │   Suivi livraison GPS              │
│             │──────────→  Socket.IO              │
└─────────────┴───────────────────────────────────┘
```

---

## 🌍 Roadmap

- [ ] Notifications push (Firebase FCM)
- [ ] Application React Native (iOS + Android)
- [ ] Intégration GPS Google Maps pour livraisons
- [ ] Panel admin complet
- [ ] Multi-langue (Moore, Dioula, Bambara)
- [ ] Micro-crédits auto (Wafasalaf API)
- [ ] Marketplace multi-vendeurs

---

*Sènèkura — "I ni sogoma !" — Burkina Faso 2026*  
*Développé avec Claude AI (Anthropic)*
