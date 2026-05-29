// ================================================
// SÈNÈKURA PRO — Seed de données de test
// Lancer avec : node prisma/seed.js
// ================================================

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Sènèkura database...');

  // ── Utilisateur de test ──
  const hash = await bcrypt.hash('test1234', 10);
  const user = await prisma.user.upsert({
    where: { email: 'ibrahima@senekura.bf' },
    update: {},
    create: {
      email:       'ibrahima@senekura.bf',
      phone:       '+22670000001',
      name:        'Ibrahima Badjo',
      passwordHash: hash,
      level:       'initié',
      verified:    true,
    },
  });
  console.log('✅ Utilisateur créé:', user.email);

  // ── Produits ──
  const products = [
    { name:'Cases en Terre cuite',   price:1600, oldPrice:3000, discount:-20, category:'deco',   shopName:'Eclat Déco Vision',       stock:15, isFlash:true,  flashTimer:'50:53:12' },
    { name:'Poisson braisé',         price:2800, oldPrice:3500, discount:-20, category:'food',   shopName:'Fany Saveurs & Passions', stock:50, isFlash:true,  flashTimer:'53:23:12' },
    { name:'Velours nigérien',       price:6000, oldPrice:7000, discount:-14, category:'mode',   shopName:'Emeline shop',            stock:30, isFlash:true,  flashTimer:'118:10:12' },
    { name:'Casque réducteur bruit', price:9000, oldPrice:15000,discount:-40, category:'tech',   shopName:'KOOM LA VIMM STORE',      stock:8,  isFlash:true,  flashTimer:'119:00:12' },
    { name:'Pagne wax premium',      price:4500, oldPrice:5500, discount:-18, category:'mode',   shopName:'Mode Afrique',            stock:40, isFlash:false },
    { name:'Shea butter 500g',       price:1200, oldPrice:1500, discount:-20, category:'beaute', shopName:'Beauté Naturelle',        stock:60, isFlash:false },
    { name:'Smartphone Y9 Pro',      price:85000,oldPrice:95000,discount:-11, category:'tech',   shopName:'Tech Burkina',            stock:5,  isFlash:false },
    { name:'Riz local 25kg',         price:12000,oldPrice:13500,discount:-11, category:'food',   shopName:'Grenier du Sahel',        stock:100,isFlash:false },
    { name:'Chaussures cuir artisan',price:18000,oldPrice:22000,discount:-18, category:'mode',   shopName:'Artisan Bobo',            stock:12, isFlash:false },
    { name:'Huile de karité 1L',     price:2500, oldPrice:3000, discount:-17, category:'beaute', shopName:'Naturel BF',              stock:45, isFlash:false },
    { name:'Tablette graphique',     price:45000,oldPrice:55000,discount:-18, category:'tech',   shopName:'DigiShop Ouaga',          stock:3,  isFlash:false },
    { name:'Poterie artisanale',     price:3500, oldPrice:null, discount:null, category:'deco',   shopName:'Art Africain',            stock:20, isFlash:false },
  ];

  for (const p of products) {
    await prisma.product.create({ data: p });
  }
  console.log(`✅ ${products.length} produits créés`);

  // ── Véhicules ──
  const vehicles = [
    { make:'Toyota',  model:'Hilux Double Cabine', year:2022, km:45000,  price:12500000, type:'pickup', condition:'occasion', fuel:'diesel',  color:'Blanc', location:'Ouagadougou', sellerId:user.id,
      description:'Excellente condition, révision complète faite en décembre 2024. Climatisation, GPS, régulateur de vitesse, attelage remorque.', verified:true },
    { make:'Mercedes',model:'Classe C 220d',       year:2021, km:28000,  price:18000000, type:'sedan',  condition:'occasion', fuel:'diesel',  color:'Gris',  location:'Ouagadougou', sellerId:user.id,
      description:'Full options. Cuir Nappa, toit ouvrant panoramique, caméra 360°.', verified:true },
    { make:'Hyundai', model:'Tucson 2.0 GDI',      year:2024, km:0,      price:16500000, type:'suv',    condition:'neuf',     fuel:'essence', color:'Rouge', location:'Bobo-Dioulasso', sellerId:user.id,
      description:'Neuf avec garantie 3 ans / 100 000 km. Clim auto, caméra recul.', verified:true },
    { make:'Toyota',  model:'Corolla 1.6 VVT-i',   year:2020, km:62000,  price:7800000,  type:'sedan',  condition:'occasion', fuel:'essence', color:'Blanc', location:'Koudougou', sellerId:user.id,
      description:'Bon état général, entretien récent. Carnet disponible.', verified:false },
    { make:'Nissan',  model:'Patrol V8 4.8L',       year:2019, km:78000,  price:14000000, type:'suv',    condition:'occasion', fuel:'diesel',  color:'Noir',  location:'Ouagadougou', sellerId:user.id,
      description:'4x4 puissant idéal pour zones rurales. Treuil avant, suspension renforcée.', verified:true },
    { make:'Honda',   model:'CB 500F',               year:2023, km:8000,   price:3200000,  type:'moto',   condition:'occasion', fuel:'essence', color:'Bleu',  location:'Ouagadougou', sellerId:user.id,
      description:'Moto sportive en parfait état. Révision faite à 7 500 km.', verified:true },
    { make:'Peugeot', model:'308 SW 1.5 BlueHDi',   year:2023, km:0,      price:11000000, type:'sedan',  condition:'neuf',     fuel:'diesel',  color:'Bleu',  location:'Ouagadougou', sellerId:user.id,
      description:'Break familial spacieux, neuf. Toit panoramique, caméra recul.', verified:true },
    { make:'Toyota',  model:'Land Cruiser 200',      year:2018, km:110000, price:22000000, type:'suv',    condition:'occasion', fuel:'diesel',  color:'Blanc', location:'Dori', sellerId:user.id,
      description:'Légendaire 4x4, entretien chez concessionnaire. Rapport inspection disponible.', verified:true },
  ];

  for (const v of vehicles) {
    await prisma.vehicle.create({ data: v });
  }
  console.log(`✅ ${vehicles.length} véhicules créés`);

  // ── Services ──
  const services = [
    { name:'Salon de coiffure',   category:'beaute',  providerName:'Fatou Coiffure',    location:'Ouagadougou' },
    { name:'Artisan menuisier',   category:'artisan', providerName:'Moussa Menuiserie', location:'Bobo-Dioulasso' },
    { name:'Mécanicien auto',     category:'auto',    providerName:'Garage Centrale BF',location:'Ouagadougou' },
    { name:'Traiteur événement',  category:'food',    providerName:'Saveurs du Sahel',  location:'Ouagadougou' },
    { name:'Informaticien',       category:'tech',    providerName:'Tech Solutions BF', location:'Ouagadougou' },
    { name:'Traducteur Moore/Fr', category:'lang',    providerName:'Kobi Traductions',  location:'Ouagadougou' },
  ];

  for (const s of services) {
    await prisma.service.create({ data: s });
  }
  console.log(`✅ ${services.length} services créés`);

  // ── Notifications de test ──
  const notifs = [
    { userId:user.id, title:'Livraison en route !',  body:'Moussa K. prend en charge votre colis.', type:'livraison', read:false },
    { userId:user.id, title:'3 contacts sur votre annonce Toyota', body:'Des acheteurs sont intéressés par votre Hilux.', type:'auto', read:false },
    { userId:user.id, title:'Offre flash expire dans 2h', body:'Casque réducteur -40%', type:'promo', read:false },
  ];

  for (const n of notifs) {
    await prisma.notification.create({ data: n });
  }
  console.log(`✅ ${notifs.length} notifications créées`);

  console.log('\n🎉 Seed terminé ! Connectez-vous avec :');
  console.log('   Email  : ibrahima@senekura.bf');
  console.log('   Mot de passe : test1234');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
