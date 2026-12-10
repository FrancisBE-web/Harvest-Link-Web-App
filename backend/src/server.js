import "dotenv/config";
import app from "./app.js";
import { checkDeadlines } from "./jobs/batchDeadline.job.js";

// Run every hour
setInterval(checkDeadlines, 60 * 60 * 1000);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`HarvestLink server running on port ${PORT}`);
});