import app, { ensureDbReady } from '../server/index.js';

export default async function handler(req, res) {
  try {
    if (!process.env.DATABASE_URL) {
      return res.status(500).json({ error: 'DATABASE_URL is not configured in Vercel Environment Variables.' });
    }
    await ensureDbReady();
    return app(req, res);
  } catch (err) {
    console.error('Vercel API error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
