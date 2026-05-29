/* =============================================
   SÈNÈKURA — Data Store
   ============================================= */
const DB = {

  products: [
    { id:1,  name:'Cases en Terre cuite',    shop:'Eclat Déco Vision',       price:1600,  old:3000,  disc:-20, cat:'deco',   e:'🏺', timer:'50:53:12' },
    { id:2,  name:'Poisson braisé',           shop:'Fany Saveurs & Passions', price:2800,  old:3500,  disc:-20, cat:'food',   e:'🐟', timer:'53:23:12' },
    { id:3,  name:'Cannettes plastiques',     shop:'Chic Bazar',              price:2750,  old:3000,  disc:-8,  cat:'deco',   e:'🏺', timer:'69:53:12' },
    { id:4,  name:'Velours nigérien',         shop:'Emeline shop',            price:6000,  old:7000,  disc:-14, cat:'mode',   e:'👗', timer:'118:10:12' },
    { id:5,  name:'Casque réducteur bruit',   shop:'KOOM LA VIMM STORE',      price:9000,  old:15000, disc:-40, cat:'tech',   e:'🎧', timer:'119:00:12' },
    { id:6,  name:'Pagne wax premium',        shop:'Mode Afrique',            price:4500,  old:5500,  disc:-18, cat:'mode',   e:'🧵', timer:'72:14:09' },
    { id:7,  name:'Smartphone Y9 Pro',        shop:'Tech Burkina',            price:85000, old:95000, disc:-11, cat:'tech',   e:'📱', timer:'96:00:00' },
    { id:8,  name:'Shea butter 500g',         shop:'Beauté Naturelle',        price:1200,  old:1500,  disc:-20, cat:'beaute', e:'🧴', timer:'48:00:00' },
    { id:9,  name:'Riz local 25 kg',          shop:'Grenier du Sahel',        price:12000, old:13500, disc:-11, cat:'food',   e:'🌾', timer:'120:00:00' },
    { id:10, name:'Chaussures cuir artisan',  shop:'Artisan Bobo',            price:18000, old:22000, disc:-18, cat:'mode',   e:'👞', timer:'80:00:00' },
    { id:11, name:'Huile de karité 1L',       shop:'Naturel BF',              price:2500,  old:3000,  disc:-17, cat:'beaute', e:'🫙', timer:'60:00:00' },
    { id:12, name:'Tablette graphique',       shop:'DigiShop Ouaga',          price:45000, old:55000, disc:-18, cat:'tech',   e:'🖥️', timer:'200:00:00' },
  ],

  vehicles: [
    { id:1,  make:'Toyota',   name:'Hilux Double Cabine', year:2022, km:45000,  price:12500000, type:'pickup', cond:'occasion', carb:'diesel',  color:'Blanc',   loc:'Ouagadougou',    seller:'Moussa Traoré',     rating:'4.9⭐', e:'🛻', verified:true,
      desc:'Excellente condition, révision complète faite en décembre 2024. Idéale pour les routes sahéliennes. Climatisation, GPS, régulateur de vitesse, attelage remorque.' },
    { id:2,  make:'Mercedes', name:'Classe C 220d',       year:2021, km:28000,  price:18000000, type:'sedan',  cond:'occasion', carb:'diesel',  color:'Gris',    loc:'Ouagadougou',    seller:'Aminata Diallo',    rating:'5.0⭐', e:'🚗', verified:true,
      desc:'Véhicule importé d\'Allemagne, full options. Cuir Nappa, toit ouvrant panoramique, caméra 360°, aide au stationnement, système MBUX.' },
    { id:3,  make:'Hyundai',  name:'Tucson 2.0 GDI',      year:2024, km:0,      price:16500000, type:'suv',    cond:'neuf',     carb:'essence', color:'Rouge',   loc:'Bobo-Dioulasso', seller:'Auto-Kura BF',      rating:'4.8⭐', e:'🚙', verified:true,
      desc:'Véhicule neuf avec garantie 3 ans / 100 000 km. Disponible en blanc, rouge et gris. Climatisation auto, caméra recul, Apple CarPlay.' },
    { id:4,  make:'Toyota',   name:'Corolla 1.6 VVT-i',   year:2020, km:62000,  price:7800000,  type:'sedan',  cond:'occasion', carb:'essence', color:'Blanc',   loc:'Koudougou',      seller:'Ibrahim Sawadogo',  rating:'4.7⭐', e:'🚗', verified:false,
      desc:'Bon état général, entretien récent. Carnet d\'entretien disponible. Idéale pour la ville et les longues distances. Pneus neufs posés en 2024.' },
    { id:5,  make:'Nissan',   name:'Patrol V8 4.8L',       year:2019, km:78000,  price:14000000, type:'suv',    cond:'occasion', carb:'diesel',  color:'Noir',    loc:'Ouagadougou',    seller:'Salif Compaoré',    rating:'4.6⭐', e:'🚙', verified:true,
      desc:'4x4 puissant idéal pour zones rurales, minières et humanitaires. Suspension renforcée, barre de toit, treuil avant. Carnet complet.' },
    { id:6,  make:'Honda',    name:'CB 500F',               year:2023, km:8000,   price:3200000,  type:'moto',   cond:'occasion', carb:'essence', color:'Bleu',    loc:'Ouagadougou',    seller:'Romuald Kaboré',    rating:'4.8⭐', e:'🏍️', verified:true,
      desc:'Moto sportive en parfait état. Révision faite à 7 500 km. Equipement inclus : casque, gants, veste de protection.' },
    { id:7,  make:'Peugeot',  name:'308 SW 1.5 BlueHDi',   year:2023, km:0,      price:11000000, type:'sedan',  cond:'neuf',     carb:'diesel',  color:'Bleu',    loc:'Ouagadougou',    seller:'Auto-Kura BF',      rating:'4.9⭐', e:'🚗', verified:true,
      desc:'Break familial spacieux, neuf avec garantie 2 ans. Toit panoramique, i-Cockpit, caméra recul. Stock limité.' },
    { id:8,  make:'Toyota',   name:'Land Cruiser 200',      year:2018, km:110000, price:22000000, type:'suv',    cond:'occasion', carb:'diesel',  color:'Blanc',   loc:'Dori',           seller:'Hamed Ouédraogo',   rating:'4.5⭐', e:'🚙', verified:true,
      desc:'Légendaire 4x4, entretien régulier chez concessionnaire Toyota. Rapport d\'inspection disponible. Toutes options.' },
  ],

  services: [
    { id:1, name:'Salon de coiffure',     ico:'💇', count:'24 salons',        badge:'Disponible maintenant', cat:'beaute' },
    { id:2, name:'Artisan menuisier',     ico:'🔨', count:'12 artisans',      badge:'RDV sous 24h',          cat:'artisan' },
    { id:3, name:'Soins beauté',          ico:'💄', count:'18 esthéticiennes', badge:'Disponible',           cat:'beaute' },
    { id:4, name:'Mécanicien auto',       ico:'🔧', count:'8 garages',        badge:'RDV libre',             cat:'auto' },
    { id:5, name:'Traiteur événement',    ico:'🍽️', count:'6 traiteurs',      badge:'Sur commande',          cat:'food' },
    { id:6, name:'Informaticien',         ico:'💻', count:'15 techniciens',   badge:'Express 2h',            cat:'tech' },
    { id:7, name:'Photographe',          ico:'📷', count:'9 photographes',   badge:'Réservation 48h',       cat:'art' },
    { id:8, name:'Traducteur mooré/fr',   ico:'🗣️', count:'7 traducteurs',    badge:'Disponible',            cat:'lang' },
  ],

  orders: [
    { id:1, name:'Velours nigérien x2',   shop:'Emeline shop',         price:12000,    date:"Aujourd'hui 14:32", status:'live', label:'En livraison 🏍️', e:'👗' },
    { id:2, name:'Riz local 25 kg',       shop:'Grenier du Sahel',     price:12000,    date:'Hier 09:15',        status:'prog', label:'En préparation',   e:'🌾' },
    { id:3, name:'Casque réducteur',      shop:'KOOM LA VIMM STORE',   price:9000,     date:'12 mai 2025',       status:'done', label:'Livré ✓',          e:'🎧' },
    { id:4, name:'Shea butter 500g',      shop:'Beauté Naturelle',     price:1200,     date:'10 mai 2025',       status:'done', label:'Livré ✓',          e:'🧴' },
    { id:5, name:'Toyota Hilux 2022',     shop:'Auto-Kura',            price:12500000, date:'05 mai 2025',       status:'done', label:'Vendu ✓',          e:'🛻' },
  ],

  livreurs: [
    { name:'Moussa Kaboré',   rating:'4.9⭐', dist:'0.8 km', eta:'12 min', e:'🏍️' },
    { name:'Awa Traoré',      rating:'4.8⭐', dist:'1.2 km', eta:'18 min', e:'🛵' },
    { name:'Idrissa Badjo',   rating:'5.0⭐', dist:'2.1 km', eta:'25 min', e:'🏍️' },
  ],

  chartData: {
    days: ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'],
    vals: [62, 45, 78, 55, 90, 110, 85],
    autoVals: [0, 1, 0, 2, 0, 1, 1],
  },

  aiResponses: {
    'Analyse mes ventes du mois':
      '📊 Analyse Mai 2026 :\n\n• CA total : 485 250 FCFA (+12.4%)\n• 247 commandes shop\n• 3 véhicules vendus via Auto-Kura\n• Panier moyen : 1 965 FCFA\n• Top catégorie : Mode (38%)\n\n💡 Recommandation : Augmentez le stock velours & pagnes — demande +23% cette semaine.',
    'Estimer le prix de ma voiture':
      '🚗 Estimation IA — marché burkinabè :\n\n• Toyota Corolla 2020 (60k km) : 7 500 000 – 8 200 000 FCFA\n• Toyota Hilux 2022 (45k km) : 11 000 000 – 13 500 000 FCFA\n• Hyundai Tucson 2021 : 12 000 000 – 14 000 000 FCFA\n\n💡 Basé sur 47 transactions récentes sur Auto-Kura. Les Toyota se vendent en moyenne en 12 jours.',
    'Meilleurs produits à commander':
      '🏆 Top produits à fort potentiel :\n\n1. Velours nigérien — 89 ventes/semaine ↑\n2. Shea butter local — rupture prévisible dans 3j\n3. Casque réducteur — -40% discount optimal\n\n💡 Demande +30% pour pagnes wax avant la fête nationale.',
    'Optimiser mes livraisons':
      '🏍️ Analyse livraisons :\n\n• Zone phare : Secteurs 15-22\n• Heure de pointe : 11h-13h & 17h-19h\n• Meilleur livreur : Moussa K. (5.0⭐)\n\n💡 Regroupez en zone Zogona le matin — économie estimée : 15 000 FCFA/mois.',
    'Prévisions semaine prochaine':
      '📈 Prévisions ML — Semaine 13 mai :\n\n• CA prévu : 520 000 FCFA (+7%)\n• Commandes : 265 (+7.3%)\n• Produit phare : Pagne wax (fête nationale)\n\n⚠️ Stock insuffisant pour casques (5 unités). Réapprovisionnement avant jeudi recommandé.',
    'Rédiger une annonce auto':
      '✍️ Modèle d\'annonce optimisé :\n\n🚗 [Marque Modèle Année] — [Prix] FCFA\n📍 [Ville] · [km] km · [Carburant]\n\n"[État général, options principales]. Propriétaire unique, carnet d\'entretien disponible. Possibilité d\'essai sur rendez-vous."\n\n💡 Ce format obtient 3x plus de contacts sur Auto-Kura.',
    'Quand vendre ma voiture':
      '⏱ Timing optimal pour vendre :\n\n• 🏆 Meilleur mois : Janvier & Septembre\n• 📅 Meilleur jour : Jeudi & Vendredi (+34% contacts)\n• ⏰ Meilleure heure de publication : 18h–21h\n\n💡 Ajoutez min. 8 photos pour vendre 40% plus vite. Une vidéo courte = +60% de visibilité.',
  },

  carPriceBase: {
    toyota:8000000, mercedes:16000000, nissan:9000000,
    hyundai:10000000, renault:7000000, peugeot:7500000,
    bmw:18000000, honda:6000000,
  },
};
