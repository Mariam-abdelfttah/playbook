require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const protectedExampleRoutes = require('./routes/protected-example');
const venuesRoutes = require('./routes/venues');
const bookingsRoutes = require('./routes/bookings');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: (process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5500,http://localhost:5500').split(',').map(o => o.trim()),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10kb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 500, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/api/health', (_req, res) => res.json({ success: true, service: 'PlayBook API', status: 'running' }));
app.get('/', (_req, res) => {
  res.type('html').send(
    '<h2>PlayBook API is running</h2>' +
    '<p>This is the backend. Open the website with VS Code Live Server (frontend folder).</p>' +
    '<p>Try: <a href="/api/health">/api/health</a> or <a href="/api/venues">/api/venues</a></p>');
});
app.use('/api/auth', authRoutes);
app.use('/api/protected', protectedExampleRoutes);
app.use('/api/venues', venuesRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found.' }));
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON body.' });
  }
  console.error(err);
  res.status(500).json({ success: false, message: 'Internal server error.' });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`PlayBook API listening on http://localhost:${PORT}`));
}

module.exports = app;