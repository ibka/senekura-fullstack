// ================================================
// SÈNÈKURA PRO — Routes Produits
// ================================================
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { protect } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// GET /api/products — Liste avec filtres, tri, pagination
router.get('/', async (req, res) => {
  try {
    const {
      category, search, minPrice, maxPrice,
      sort = 'createdAt', order = 'desc',
      flash, page = 1, limit = 20,
    } = req.query;

    const where = {};
    if (category && category !== 'tout') where.category = category;
    if (flash === 'true') where.isFlash = true;
    if (search) where.OR = [
      { name:     { contains: search, mode: 'insensitive' } },
      { shopName: { contains: search, mode: 'insensitive' } },
    ];
    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = parseInt(minPrice);
      if (maxPrice) where.price.lte = parseInt(maxPrice);
    }

    const orderBy = sort === 'discount'
      ? { discount: 'asc' }
      : { [sort]: order };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy,
        skip:  (parseInt(page) - 1) * parseInt(limit),
        take:  parseInt(limit),
      }),
      prisma.product.count({ where }),
    ]);

    res.json({ products, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de la récupération des produits.' });
  }
});

// GET /api/products/:id — Détail produit
router.get('/:id', async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { reviews: { include: { user: { select: { name:true } } } } },
    });
    if (!product) return res.status(404).json({ error: 'Produit introuvable.' });
    res.json({ product });
  } catch (err) {
    res.status(500).json({ error: 'Erreur.' });
  }
});

// POST /api/products — Créer un produit (vendeur)
router.post('/', protect, async (req, res) => {
  try {
    const { name, description, price, oldPrice, discount, category, shopName, stock, images } = req.body;
    const product = await prisma.product.create({
      data: { name, description, price: parseInt(price), oldPrice: oldPrice ? parseInt(oldPrice) : null,
              discount: discount ? parseInt(discount) : null, category, shopName, stock: parseInt(stock) || 0, images: images || [] },
    });
    res.status(201).json({ product });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de la création.' });
  }
});

// PUT /api/products/:id — Modifier
router.put('/:id', protect, async (req, res) => {
  try {
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data:  req.body,
    });
    res.json({ product });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

// DELETE /api/products/:id — Supprimer
router.delete('/:id', protect, async (req, res) => {
  try {
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ message: 'Produit supprimé.' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

module.exports = router;
