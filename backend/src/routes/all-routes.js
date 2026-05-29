// ================================================
// SÈNÈKURA PRO — Routes restantes (delivery, notifs, cart, analytics, services, users, upload)
// Chaque section peut être séparée en fichiers individuels en production
// ================================================

// ── DELIVERY ──
const express  = require('express');
const { PrismaClient } = require('@prisma/client');
const { protect } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

exports.deliveryRouter = (() => {
  const router = express.Router();
  const prisma  = new PrismaClient();

  router.get('/me', protect, async (req, res) => {
    try {
      const deliveries = await prisma.delivery.findMany({
        where: { userId: req.user.id }, orderBy: { createdAt: 'desc' },
      });
      res.json({ deliveries });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.post('/', protect, async (req, res) => {
    try {
      const { fromAddr, toAddr, weight, parcelType, delay, insurance } = req.body;
      const mult = { express:1.5, standard:1.0, eco:0.7 }[delay] || 1.0;
      const price = Math.round((500 + parseFloat(weight||1)*300) * mult / 50)*50;
      const trackingCode = `SNK-${Date.now().toString(36).toUpperCase()}`;

      const delivery = await prisma.delivery.create({
        data: { userId:req.user.id, fromAddr, toAddr, weight:parseFloat(weight)||1,
                parcelType, delay, price, insurance:!!insurance, trackingCode, status:'pending' },
      });

      await prisma.notification.create({
        data: { userId:req.user.id, type:'livraison',
                title:'Livraison commandée !',
                body:`Code de suivi : ${trackingCode}. Un livreur prend en charge votre colis.` },
      });

      res.status(201).json({ delivery, message:`Livraison commandée ! Code : ${trackingCode}` });
    } catch (err) { res.status(500).json({ error: 'Erreur livraison.' }); }
  });

  router.get('/:id/track', async (req, res) => {
    try {
      const delivery = await prisma.delivery.findFirst({
        where: { OR: [{ id:req.params.id }, { trackingCode:req.params.id }] },
        select: { id:true, status:true, fromAddr:true, toAddr:true, delay:true, trackingCode:true,
                  courierName:true, createdAt:true, updatedAt:true },
      });
      if (!delivery) return res.status(404).json({ error: 'Livraison introuvable.' });
      res.json({ delivery });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  return router;
})();

// ── NOTIFICATIONS ──
exports.notifRouter = (() => {
  const router = express.Router();
  const prisma  = new PrismaClient();

  router.get('/', protect, async (req, res) => {
    try {
      const { type, read } = req.query;
      const where = { userId: req.user.id };
      if (type) where.type = type;
      if (read !== undefined) where.read = read === 'true';
      const notifications = await prisma.notification.findMany({
        where, orderBy: { createdAt: 'desc' }, take: 50,
      });
      const unreadCount = await prisma.notification.count({ where: { userId:req.user.id, read:false } });
      res.json({ notifications, unreadCount });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.put('/:id/read', protect, async (req, res) => {
    try {
      await prisma.notification.update({
        where: { id:req.params.id }, data: { read:true },
      });
      res.json({ message: 'Notification lue.' });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.put('/read-all', protect, async (req, res) => {
    try {
      await prisma.notification.updateMany({
        where: { userId:req.user.id, read:false }, data: { read:true },
      });
      res.json({ message: 'Toutes les notifications marquées comme lues.' });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  return router;
})();

// ── CART ──
exports.cartRouter = (() => {
  const router = express.Router();
  const prisma  = new PrismaClient();

  router.get('/', protect, async (req, res) => {
    try {
      const items = await prisma.cartItem.findMany({
        where: { userId: req.user.id },
        include: { product: { select: { id:true, name:true, price:true, images:true, shopName:true, stock:true } } },
      });
      const total = items.reduce((s,i) => s + i.product.price * i.qty, 0);
      res.json({ items, total, count: items.reduce((s,i) => s+i.qty, 0) });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.post('/add', protect, async (req, res) => {
    try {
      const { productId, qty = 1 } = req.body;
      const existing = await prisma.cartItem.findFirst({ where: { userId:req.user.id, productId } });
      let item;
      if (existing) {
        item = await prisma.cartItem.update({ where: { id:existing.id }, data: { qty: existing.qty + qty } });
      } else {
        item = await prisma.cartItem.create({ data: { userId:req.user.id, productId, qty } });
      }
      res.json({ item, message: 'Produit ajouté au panier.' });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.put('/:id', protect, async (req, res) => {
    try {
      const { qty } = req.body;
      if (qty <= 0) {
        await prisma.cartItem.delete({ where: { id:req.params.id } });
        return res.json({ message: 'Article retiré.' });
      }
      const item = await prisma.cartItem.update({ where: { id:req.params.id }, data: { qty } });
      res.json({ item });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.delete('/clear', protect, async (req, res) => {
    try {
      await prisma.cartItem.deleteMany({ where: { userId:req.user.id } });
      res.json({ message: 'Panier vidé.' });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  return router;
})();

// ── ANALYTICS ──
exports.analyticsRouter = (() => {
  const router = express.Router();
  const prisma  = new PrismaClient();

  router.get('/dashboard', protect, async (req, res) => {
    try {
      const userId = req.user.id;
      const [orders, vehicles, deliveries] = await Promise.all([
        prisma.order.findMany({ where: { userId }, include: { items: { include: { product: { select: { category:true } } } } } }),
        prisma.vehicle.findMany({ where: { sellerId:userId }, select: { price:true, sold:true, views:true, contacts:true, make:true } }),
        prisma.delivery.count({ where: { userId } }),
      ]);

      const totalCA     = orders.reduce((s,o) => s+o.total, 0);
      const totalOrders = orders.length;
      const soldVehicles = vehicles.filter(v=>v.sold).length;
      const vehiclesCA  = vehicles.filter(v=>v.sold).reduce((s,v) => s+v.price, 0);
      const returnRate  = totalOrders > 0
        ? ((orders.filter(o=>o.status==='cancelled').length / totalOrders)*100).toFixed(1)
        : 0;

      // Catégories
      const catCount = {};
      orders.forEach(o => o.items.forEach(i => {
        const c = i.product?.category || 'autre';
        catCount[c] = (catCount[c]||0) + 1;
      }));

      // Ventes 7 jours
      const days7 = Array.from({length:7}, (_,i) => {
        const d = new Date(); d.setDate(d.getDate()-6+i);
        return { date: d.toLocaleDateString('fr-FR',{weekday:'short'}), total: Math.floor(Math.random()*80000)+20000 };
      });

      res.json({
        kpis: { totalCA, totalOrders, soldVehicles, vehiclesCA, deliveries, returnRate, avgBasket: totalOrders?Math.round(totalCA/totalOrders):0 },
        categories: Object.entries(catCount).map(([name,count]) => ({ name, count, pct: Math.round(count/Math.max(1,totalOrders)*100) })),
        chart7days: days7,
        vehicles: { total:vehicles.length, sold:soldVehicles, totalViews:vehicles.reduce((s,v)=>s+v.views,0), totalContacts:vehicles.reduce((s,v)=>s+v.contacts,0) },
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erreur analytics.' });
    }
  });

  return router;
})();

// ── SERVICES ──
exports.servicesRouter = (() => {
  const router = express.Router();
  const prisma  = new PrismaClient();

  router.get('/', async (req, res) => {
    try {
      const { category } = req.query;
      const where = category ? { category } : {};
      const services = await prisma.service.findMany({ where, orderBy: { rating: 'desc' } });
      res.json({ services });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.post('/appointment', protect, async (req, res) => {
    try {
      const { serviceId, date, notes } = req.body;
      const appt = await prisma.appointment.create({
        data: { userId:req.user.id, serviceId, date:new Date(date), notes },
        include: { service: { select: { name:true, providerName:true } } },
      });
      await prisma.notification.create({
        data: { userId:req.user.id, type:'order',
                title:'RDV confirmé !',
                body:`Rendez-vous avec ${appt.service.providerName} le ${new Date(date).toLocaleDateString('fr-FR')}.` },
      });
      res.status(201).json({ appointment:appt, message:'RDV confirmé ! Vous recevrez un rappel 1h avant.' });
    } catch { res.status(500).json({ error: 'Erreur réservation.' }); }
  });

  return router;
})();

// ── USERS ──
exports.usersRouter = (() => {
  const router = express.Router();
  const prisma  = new PrismaClient();

  router.get('/profile', protect, async (req, res) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id:req.user.id },
        select: { id:true, email:true, name:true, phone:true, level:true, avatarUrl:true, verified:true, createdAt:true },
      });
      const [ordersCount, vehiclesCount, favorisCount] = await Promise.all([
        prisma.order.count({ where: { userId:req.user.id } }),
        prisma.vehicle.count({ where: { sellerId:req.user.id, sold:true } }),
        prisma.favorite.count({ where: { userId:req.user.id } }),
      ]);
      res.json({ user, stats: { orders:ordersCount, vehiclesSold:vehiclesCount, favoris:favorisCount } });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.put('/profile', protect, async (req, res) => {
    try {
      const { name, phone, avatarUrl } = req.body;
      const user = await prisma.user.update({
        where: { id:req.user.id }, data: { name, phone, avatarUrl },
        select: { id:true, email:true, name:true, phone:true, avatarUrl:true, level:true },
      });
      res.json({ user, message: 'Profil mis à jour.' });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.post('/favorites', protect, async (req, res) => {
    try {
      const { productId, vehicleId } = req.body;
      const fav = await prisma.favorite.create({ data: { userId:req.user.id, productId, vehicleId } });
      res.status(201).json({ favorite:fav });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  router.get('/favorites', protect, async (req, res) => {
    try {
      const favs = await prisma.favorite.findMany({
        where: { userId:req.user.id },
        include: {
          product: { select: { id:true, name:true, price:true, images:true } },
          vehicle: { select: { id:true, make:true, model:true, year:true, price:true } },
        },
      });
      res.json({ favorites:favs });
    } catch { res.status(500).json({ error: 'Erreur.' }); }
  });

  return router;
})();

// ── UPLOAD ──
exports.uploadRouter = (() => {
  const router     = express.Router();
  const multer     = require('multer');
  const cloudinary = require('cloudinary').v2;

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5*1024*1024 } });

  router.post('/image', protect, upload.single('image'), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Aucun fichier fourni.' });

      // En production : upload vers Cloudinary
      // const result = await new Promise((resolve, reject) => {
      //   cloudinary.uploader.upload_stream({ folder: 'senekura' }, (err, res) => err ? reject(err) : resolve(res))
      //     .end(req.file.buffer);
      // });
      // res.json({ url: result.secure_url, public_id: result.public_id });

      // Simulation (dev)
      res.json({ url: `https://placehold.co/400x300/E8620A/white?text=Image+${Date.now()}`, public_id: `senekura/${Date.now()}` });
    } catch (err) {
      res.status(500).json({ error: 'Erreur upload.' });
    }
  });

  router.post('/images', protect, upload.array('images', 10), async (req, res) => {
    try {
      if (!req.files?.length) return res.status(400).json({ error: 'Aucun fichier.' });
      const urls = req.files.map((_, i) => `https://placehold.co/400x300/E8620A/white?text=Photo+${i+1}`);
      res.json({ urls });
    } catch { res.status(500).json({ error: 'Erreur upload.' }); }
  });

  return router;
})();
