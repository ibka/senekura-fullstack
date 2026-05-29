// ================================================
// SÈNÈKURA PRO — Routes d'authentification
// POST /api/auth/register
// POST /api/auth/login
// POST /api/auth/refresh
// POST /api/auth/logout
// GET  /api/auth/me
// ================================================
const express  = require('express');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { protect } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

const generateTokens = (userId) => {
  const access = jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
  const refresh = jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  });
  return { access, refresh };
};

// ── POST /api/auth/register ──
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('name').trim().isLength({ min: 2 }),
  body('password').isLength({ min: 6 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  try {
    const { email, name, phone, password } = req.body;
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return res.status(409).json({ error: 'Cet email est déjà utilisé.' });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { email, name, phone, passwordHash },
      select: { id:true, email:true, name:true, phone:true, level:true },
    });

    const { access, refresh } = generateTokens(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { refreshToken: refresh } });

    res.status(201).json({ user, token: access, refreshToken: refresh });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la création du compte.' });
  }
});

// ── POST /api/auth/login ──
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
    }

    const { access, refresh } = generateTokens(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { refreshToken: refresh } });

    const { passwordHash, refreshToken, ...userSafe } = user;
    res.json({ user: userSafe, token: access, refreshToken: refresh });
  } catch (err) {
    res.status(500).json({ error: 'Erreur de connexion.' });
  }
});

// ── POST /api/auth/refresh ──
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'Refresh token manquant.' });

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: decoded.id } });

    if (!user || user.refreshToken !== refreshToken) {
      return res.status(401).json({ error: 'Refresh token invalide.' });
    }

    const { access, refresh } = generateTokens(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { refreshToken: refresh } });

    res.json({ token: access, refreshToken: refresh });
  } catch (err) {
    res.status(401).json({ error: 'Refresh token expiré. Reconnectez-vous.' });
  }
});

// ── GET /api/auth/me ──
router.get('/me', protect, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id:true, email:true, name:true, phone:true, level:true, avatarUrl:true, verified:true, createdAt:true },
  });
  res.json({ user });
});

// ── POST /api/auth/logout ──
router.post('/logout', protect, async (req, res) => {
  await prisma.user.update({ where: { id: req.user.id }, data: { refreshToken: null } });
  res.json({ message: 'I ka kɛnɛ ! Déconnexion réussie.' });
});

module.exports = router;
