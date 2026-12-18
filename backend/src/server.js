import "dotenv/config";
import app from "./app.js";
import { checkDeadlines } from "./modules/jobs/batchDeadline.job.js";

const PORT = process.env.PORT || 5000;

// Run deadline check every hour, with error handling
setInterval(async () => {
  try {
    await checkDeadlines();
  } catch (e) {
    console.error('[JOB] checkDeadlines failed:', e.message);
  }
}, 60 * 60 * 1000);

// Also run once on startup (so you don't wait 1 hour to test)
checkDeadlines().catch((e) => console.error('[JOB] initial check failed:', e.message));

app.listen(PORT, () => {
  console.log(`HarvestLink server running on port ${PORT}`);
});
