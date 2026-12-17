const express = require('express');
const { Pool } = require('pg');
const client = require('prom-client');
const crypto = require('crypto');

const app = express();
app.use(express.json());
app.use(express.static('public'));

// ---- Prometheus metrics ----
client.collectDefaultMetrics();
const created = new client.Counter({ name: 'links_created_total', help: 'Short links created' });
const redirects = new client.Counter({ name: 'redirects_total', help: 'Redirects served' });
const duration = new client.Histogram({
  name: 'http_request_duration_seconds', help: 'HTTP request duration',
  labelNames: ['method', 'status'], buckets: [0.01, 0.05, 0.1, 0.5, 1, 2]
});
app.use((req, res, next) => {
  const end = duration.startTimer();
  res.on('finish', () => end({ method: req.method, status: res.statusCode }));
  next();
});

// ---- Database ----
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://app:app@localhost:5432/urlshort'
});
async function initDb(retries = 20) {
  for (let i = 0; i < retries; i++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS links (
        code TEXT PRIMARY KEY, url TEXT NOT NULL,
        clicks INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ DEFAULT now())`);
      return;
    } catch (e) {
      console.log('DB not ready, retrying...');
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  throw new Error('DB unreachable');
}

// ---- Routes ----
app.get('/health', async (req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok' }); }
  catch { res.status(503).json({ status: 'db_down' }); }
});

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.post('/api/links', async (req, res) => {
  let parsed;
  try { parsed = new URL(req.body.url); } catch { return res.status(400).json({ error: 'Invalid URL' }); }
  if (!['http:', 'https:'].includes(parsed.protocol)) return res.status(400).json({ error: 'Only http/https allowed' });
  const code = crypto.randomBytes(4).toString('hex');
  await pool.query('INSERT INTO links (code, url) VALUES ($1, $2)', [code, parsed.href]);
  created.inc();
  res.status(201).json({ code, short: `${req.protocol}://${req.get('host')}/${code}` });
});

app.get('/api/links', async (req, res) => {
  const { rows } = await pool.query('SELECT code, url, clicks, created_at FROM links ORDER BY created_at DESC LIMIT 20');
  res.json(rows);
});

app.get('/:code', async (req, res) => {
  const { rows } = await pool.query('UPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING url', [req.params.code]);
  if (!rows.length) return res.status(404).send('Link not found');
  redirects.inc();
  res.redirect(rows[0].url);
});

const port = process.env.PORT || 3000;
initDb().then(() => app.listen(port, () => console.log(`Listening on ${port}`)));
