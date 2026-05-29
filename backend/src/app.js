// ================================================
// SÈNÈKURA PRO — Point d'entrée API
// ================================================
require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const morgan       = require('morgan');
const compression  = require('compression');
const rateLimit    = require('express-rate-limit');
const { createServer } = require('http');
const { Server }   = require('socket.io');

const app    = express();
const server = createServer(app);

// ── Socket.IO (livraison temps réel) ──
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL, methods: ['GET','POST'] }
});
app.set('io', io);

io.on('connection', socket => {
  console.log('📡 Client connecté:', socket.id);
  socket.on('track-delivery', deliveryId => socket.join(`delivery-${deliveryId}`));
  socket.on('disconnect', () => console.log('📡 Client déconnecté:', socket.id));
});

// ── Middlewares globaux ──
app.use(helmet());
app.use(compression());
app.use(cors({
  origin:      process.env.FRONTEND_URL || 'http://localhost:3001',
  credentials: true,
  methods:     ['GET','POST','PUT','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ── Rate limiting ──
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max:      parseInt(process.env.RATE_LIMIT_MAX) || 100,
  message:  { error: 'Trop de requêtes, réessayez dans 15 minutes.' },
});
app.use('/api/', limiter);

// ── Routes ──
app.use('/api/auth',          require('./routes/auth'));
app.use('/api/users',         require('./routes/users'));
app.use('/api/products',      require('./routes/products'));
app.use('/api/vehicles',      require('./routes/vehicles'));
app.use('/api/orders',        require('./routes/orders'));
app.use('/api/cart',          require('./routes/cart'));
app.use('/api/delivery',      require('./routes/delivery'));
app.use('/api/services',      require('./routes/services'));
app.use('/api/payments',      require('./routes/payments'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/ai',            require('./routes/ai'));
app.use('/api/analytics',     require('./routes/analytics'));
app.use('/api/upload',        require('./routes/upload'));

// ── Health check ──
app.get('/health', (req, res) => {
  res.json({
    status:  'OK',
    service: 'Sènèkura Pro API',
    version: '1.0.0',
    time:    new Date().toISOString(),
  });
});

// ── 404 ──
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} introuvable` });
});

// ── Erreurs globales ──
app.use((err, req, res, next) => {
  console.error('❌ Erreur serveur:', err);
  const status = err.status || 500;
  res.status(status).json({
    error:   err.message || 'Erreur interne du serveur',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 Sènèkura API démarrée sur http://localhost:${PORT}`);
  console.log(`📊 Health check : http://localhost:${PORT}/health`);
  console.log(`🌍 Environnement : ${process.env.NODE_ENV || 'development'}\n`);
});

module.exports = { app, server };

// ── ML Pipelines (init après démarrage) ──
setTimeout(async () => {
  try {
    const { warmupPipelines } = require('./ml/pipelines/mlPipeline');
    const { startMonitoring }  = require('./ml/monitoring/mlopsMonitoring');
    await warmupPipelines();
    startMonitoring(60 * 60 * 1000); // monitoring toutes les heures
    console.log('✅ ML Pipelines & MLOps monitoring actifs');
  } catch (err) {
    console.warn('⚠️  ML init non-bloquant:', err.message);
  }
}, 3000);
