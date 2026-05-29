// ================================================
// SÈNÈKURA PRO — Routes Véhicules (Auto-Kura)
// ================================================
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Prix de base par marque (FCFA) pour l'estimation IA
const BASE_PRICES = {
  toyota:8000000, mercedes:16000000, nissan:9000000, hyundai:10000000,
  renault:7000000, peugeot:7500000,  bmw:18000000,  honda:6000000,
  mitsubishi:8500000, 'land-rover':20000000,
};

// GET /api/vehicles — Catalogue avec filtres
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { type, condition, search, maxPrice, sort = 'createdAt', page = 1, limit = 20 } = req.query;
    const where = { sold: false };

    if (type && type !== 'tout') {
      if (type === 'neuf' || type === 'occasion') where.condition = type;
      else where.type = type;
    }
    if (condition) where.condition = condition;
    if (maxPrice)  where.price = { lte: parseInt(maxPrice) };
    if (search) {
      where.OR = [
        { make:     { contains: search, mode: 'insensitive' } },
        { model:    { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderBy = {
      'price-asc':  { price: 'asc' },
      'price-desc': { price: 'desc' },
      'year':       { year: 'desc' },
      'km':         { km: 'asc' },
    }[sort] || { createdAt: 'desc' };

    const [vehicles, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        orderBy,
        skip:  (parseInt(page) - 1) * parseInt(limit),
        take:  parseInt(limit),
        include: { seller: { select: { name:true, phone:true, level:true } } },
      }),
      prisma.vehicle.count({ where }),
    ]);

    res.json({ vehicles, total, page: parseInt(page) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération des véhicules.' });
  }
});

// GET /api/vehicles/estimate — Estimation IA du prix
router.get('/estimate', async (req, res) => {
  try {
    const { make, year, km = 0, type = 'sedan', condition = 'occasion' } = req.query;
    if (!make || !year) return res.status(400).json({ error: 'Marque et année requis.' });

    let base = BASE_PRICES[make.toLowerCase()] || 8000000;
    const age = new Date().getFullYear() - parseInt(year);

    base *= Math.max(0.3, 1 - age * 0.08);
    base *= Math.max(0.5, 1 - parseInt(km) * 0.000003);
    if (['suv','pickup'].includes(type)) base *= 1.25;
    if (type === 'minibus')             base *= 1.10;
    if (condition === 'neuf')           base *= 1.15;

    const mid  = Math.round(base / 50000) * 50000;
    const low  = Math.round(mid * 0.88 / 50000) * 50000;
    const high = Math.round(mid * 1.12 / 50000) * 50000;

    res.json({ low, mid, high, currency: 'FCFA', source: 'Sènèkura Intelligence ML' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur d\'estimation.' });
  }
});

// GET /api/vehicles/:id — Détail véhicule
router.get('/:id', async (req, res) => {
  try {
    const vehicle = await prisma.vehicle.update({
      where: { id: req.params.id },
      data:  { views: { increment: 1 } },
      include: { seller: { select: { name:true, phone:true, email:true, level:true, verified:true } } },
    });
    res.json({ vehicle });
  } catch (err) {
    res.status(404).json({ error: 'Véhicule introuvable.' });
  }
});

// POST /api/vehicles — Publier une annonce
router.post('/', protect, async (req, res) => {
  try {
    const { make, model, year, km, price, type, condition, fuel, color, transmission, options, description, location, images } = req.body;
    const vehicle = await prisma.vehicle.create({
      data: {
        make, model, year: parseInt(year), km: parseInt(km) || 0,
        price: parseInt(price), type, condition, fuel,
        color, transmission, options: options || [],
        description, location, images: images || [],
        sellerId: req.user.id,
      },
    });
    res.status(201).json({ vehicle, message: 'Annonce publiée ! Elle sera visible dans 10 minutes.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la publication.' });
  }
});

// PUT /api/vehicles/:id — Modifier une annonce
router.put('/:id', protect, async (req, res) => {
  try {
    const vehicle = await prisma.vehicle.findUnique({ where: { id: req.params.id } });
    if (!vehicle || vehicle.sellerId !== req.user.id) {
      return res.status(403).json({ error: 'Non autorisé.' });
    }
    const updated = await prisma.vehicle.update({ where: { id: req.params.id }, data: req.body });
    res.json({ vehicle: updated });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

// POST /api/vehicles/:id/contact — Incrémenter les contacts
router.post('/:id/contact', protect, async (req, res) => {
  try {
    await prisma.vehicle.update({
      where: { id: req.params.id },
      data:  { contacts: { increment: 1 } },
    });
    res.json({ message: 'Contact enregistré.' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur.' });
  }
});

module.exports = router;
