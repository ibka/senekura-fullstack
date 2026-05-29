// ================================================
// SÈNÈKURA PRO — Routes Commandes
// ================================================
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { protect } = require('../middleware/auth');
const router = express.Router();
const prisma = new PrismaClient();

// GET /api/orders/me — Mes commandes
router.get('/me', protect, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const where = { userId: req.user.id };
    if (status && status !== 'tout') where.status = status;
    const orders = await prisma.order.findMany({
      where, orderBy: { createdAt: 'desc' },
      skip: (parseInt(page)-1)*parseInt(limit), take: parseInt(limit),
      include: { items: { include: { product: { select: { name:true, images:true } } } } },
    });
    res.json({ orders });
  } catch (err) { res.status(500).json({ error: 'Erreur.' }); }
});

// POST /api/orders — Créer une commande
router.post('/', protect, async (req, res) => {
  try {
    const { items, address, paymentMethod, promoCode } = req.body;
    if (!items || !items.length) return res.status(400).json({ error: 'Panier vide.' });

    const productIds = items.map(i => i.productId);
    const products = await prisma.product.findMany({ where: { id: { in: productIds } } });

    let subtotal = 0;
    const orderItems = items.map(item => {
      const prod = products.find(p => p.id === item.productId);
      if (!prod) throw new Error(`Produit ${item.productId} introuvable.`);
      const lineTotal = prod.price * item.qty;
      subtotal += lineTotal;
      return { productId: item.productId, qty: item.qty, price: prod.price };
    });

    const deliveryFee = 1500;
    let discount = 0;
    if (promoCode === 'SENEKURA10') discount = Math.round(subtotal * 0.10);
    if (promoCode === 'AUTOKURA')   discount = Math.round(subtotal * 0.05);
    const total = subtotal + deliveryFee - discount;

    const order = await prisma.order.create({
      data: {
        userId: req.user.id, status: 'pending',
        subtotal, deliveryFee, discount, total,
        address, paymentMethod,
        items: { create: orderItems },
      },
      include: { items: true },
    });

    // Notification
    await prisma.notification.create({
      data: {
        userId: req.user.id, type: 'order',
        title: 'Commande confirmée',
        body: `Votre commande de ${total.toLocaleString('fr-FR')} FCFA est en cours de traitement.`,
      },
    });

    res.status(201).json({ order, message: 'Commande créée avec succès !' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Erreur lors de la commande.' });
  }
});

// PUT /api/orders/:id/status — Mise à jour statut
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await prisma.order.update({ where: { id: req.params.id }, data: { status } });
    // Notifier via Socket.IO
    const io = req.app.get('io');
    if (io) io.to(`order-${order.id}`).emit('order-update', { status });
    res.json({ order });
  } catch (err) { res.status(500).json({ error: 'Erreur.' }); }
});

module.exports = router;
