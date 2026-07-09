import { processDueReminders } from './services/reminder-runner';

const INTERVAL_MS = 60_000; // Run every 60 seconds

async function tick() {
  try {
    const sent = await processDueReminders();
    if (sent > 0) {
      console.log(`[Scheduler] Sent ${sent} reminder(s)`);
    }
  } catch (err: any) {
    console.error('[Scheduler] Error:', err.message);
  }
}

console.log('[Scheduler] Starting reminder scheduler (interval: 60s)');
tick();
setInterval(tick, INTERVAL_MS);

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[Scheduler] Shutting down');
  process.exit(0);
});
process.on('SIGINT', () => {
  console.log('[Scheduler] Shutting down');
  process.exit(0);
});
