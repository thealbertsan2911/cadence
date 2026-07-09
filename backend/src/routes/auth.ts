import { Router, Request, Response } from 'express';
import { getAuthUrl, getTokensFromCode } from '../services/google-calendar';
import { initialGoogleSync } from '../services/sync';
import pool from '../db/config';

const router = Router();

router.get('/google', (_req: Request, res: Response) => {
  const url = getAuthUrl();
  res.redirect(url);
});

router.get('/google/status', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query("SELECT value FROM settings WHERE key = 'google_tokens'");
    const connected = result.rows.length > 0 && result.rows[0].value !== null;
    res.json({ connected });
  } catch {
    res.json({ connected: false });
  }
});

router.get('/google/callback', async (req: Request, res: Response) => {
  const { code } = req.query;
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

  if (!code || typeof code !== 'string') {
    return res.redirect(`${frontendUrl}/settings?error=missing_code`);
  }

  try {
    const tokens = await getTokensFromCode(code);
    await pool.query(
      `INSERT INTO settings (key, value) VALUES ('google_tokens', $1)
       ON CONFLICT (key) DO UPDATE SET value = $1`,
      [JSON.stringify(tokens)]
    );

    // Initial sync in background
    initialGoogleSync(tokens).then(count => {
      console.log(`Initial Google Calendar sync: imported ${count} events`);
    }).catch(err => {
      console.error('Initial sync failed:', err.message);
    });

    res.redirect(`${frontendUrl}/settings?connected=google`);
  } catch (err: any) {
    console.error('Google OAuth error:', err);
    res.redirect(`${frontendUrl}/settings?error=google_auth_failed`);
  }
});

export default router;
