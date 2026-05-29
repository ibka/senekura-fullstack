// ================================================
// SÈNÈKURA PRO — Routes Paiements
// Orange Money Burkina + Moov Flooz + Carte
// ================================================
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { protect } = require('../middleware/auth');
const router = express.Router();
const prisma = new PrismaClient();

// ── Utilitaire — générer une référence unique ──
const genRef = () => `SNK-${Date.now()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;

// ── POST /api/payments/orange-money ──
// Initier un paiement Orange Money Burkina
router.post('/orange-money', protect, async (req, res) => {
  try {
    const { orderId, amount, phone } = req.body;
    if (!orderId || !amount || !phone) {
      return res.status(400).json({ error: 'orderId, amount et phone requis.' });
    }

    const ref = genRef();

    // En production : appel API Orange Money
    // const omRes = await fetch(`${process.env.ORANGE_MONEY_URL}/webpayment`, {
    //   method: 'POST',
    //   headers: {
    //     'Authorization': `Bearer ${omAccessToken}`,
    //     'Content-Type': 'application/json',
    //   },
    //   body: JSON.stringify({
    //     merchant_key: process.env.ORANGE_MONEY_MERCHANT_KEY,
    //     currency: 'OUV',
    //     order_id: orderId,
    //     amount: amount,
    //     return_url: `${process.env.FRONTEND_URL}/payment/success`,
    //     cancel_url:  `${process.env.FRONTEND_URL}/payment/cancel`,
    //     notif_url:   `${process.env.BACKEND_URL}/api/payments/webhook`,
    //     lang: 'fr',
    //   }),
    // });

    // Simulation paiement (dev)
    await prisma.order.update({
      where: { id: orderId },
      data:  { paymentRef: ref, paymentStatus: 'pending' },
    });

    // Notification
    await prisma.notification.create({
      data: {
        userId: req.user.id, type: 'order',
        title: 'Paiement en attente',
        body: `Confirmez le paiement de ${Number(amount).toLocaleString('fr-FR')} FCFA sur votre téléphone Orange.`,
      },
    });

    res.json({
      success:   true,
      reference: ref,
      message:   `Un SMS de confirmation a été envoyé au ${phone}. Validez sur votre téléphone.`,
      paymentUrl: `https://api.orange.com/payment-confirm/${ref}`, // URL simulée
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'initiation du paiement Orange Money.' });
  }
});

// ── POST /api/payments/moov ──
// Initier un paiement Moov Flooz
router.post('/moov', protect, async (req, res) => {
  try {
    const { orderId, amount, phone } = req.body;
    if (!orderId || !amount || !phone) {
      return res.status(400).json({ error: 'orderId, amount et phone requis.' });
    }

    const ref = genRef();

    // En production : appel API Moov/Flooz
    // const moovRes = await fetch(`${process.env.MOOV_API_URL}/payment/initiate`, {
    //   method: 'POST',
    //   headers: { 'Authorization': `Bearer ${process.env.MOOV_API_KEY}`, 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ merchant_id: process.env.MOOV_MERCHANT_ID, amount, phone, reference: ref }),
    // });

    await prisma.order.update({
      where: { id: orderId },
      data:  { paymentRef: ref, paymentStatus: 'pending' },
    });

    res.json({
      success:   true,
      reference: ref,
      message:   `Entrez votre code secret Flooz pour confirmer ${Number(amount).toLocaleString('fr-FR')} FCFA.`,
    });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de l\'initiation du paiement Moov Flooz.' });
  }
});

// ── POST /api/payments/webhook ──
// Callback de confirmation paiement (Orange Money / Moov)
router.post('/webhook', async (req, res) => {
  try {
    const { reference, status, transaction_id } = req.body;
    if (!reference) return res.status(400).json({ error: 'Référence manquante.' });

    const order = await prisma.order.findFirst({ where: { paymentRef: reference } });
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

    const paid = status === 'SUCCESS' || status === 'PAID' || status === 'completed';
    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: paid ? 'paid' : 'failed',
        status:        paid ? 'processing' : 'cancelled',
      },
    });

    if (paid) {
      // Notifier le client
      await prisma.notification.create({
        data: {
          userId: order.userId, type: 'order',
          title: 'Paiement confirmé !',
          body: `Votre paiement de ${order.total.toLocaleString('fr-FR')} FCFA a bien été reçu.`,
          actionUrl: `/pages/orders.html`,
        },
      });
      // Notifier via Socket.IO
    }

    res.json({ received: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur webhook.' });
  }
});

// ── POST /api/payments/simulate ──
// Simuler un paiement réussi (développement uniquement)
router.post('/simulate', protect, async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Non disponible en production.' });
  }
  try {
    const { orderId } = req.body;
    const ref = genRef();
    const order = await prisma.order.update({
      where: { id: orderId },
      data:  { paymentRef: ref, paymentStatus: 'paid', status: 'processing' },
    });
    await prisma.notification.create({
      data: {
        userId: req.user.id, type: 'order',
        title: '✅ Paiement simulé confirmé',
        body: `Commande ${orderId.slice(0,8)}… traitée. Total : ${order.total.toLocaleString('fr-FR')} FCFA.`,
      },
    });
    res.json({ order, message: 'Paiement simulé avec succès (mode développement).' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur simulation.' });
  }
});

// ── GET /api/payments/status/:ref ──
// Vérifier le statut d'un paiement
router.get('/status/:ref', protect, async (req, res) => {
  try {
    const order = await prisma.order.findFirst({
      where: { paymentRef: req.params.ref, userId: req.user.id },
      select: { id:true, paymentStatus:true, status:true, total:true, createdAt:true },
    });
    if (!order) return res.status(404).json({ error: 'Paiement introuvable.' });
    res.json({ payment: order });
  } catch (err) {
    res.status(500).json({ error: 'Erreur.' });
  }
});

module.exports = router;
