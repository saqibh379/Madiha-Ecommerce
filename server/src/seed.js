import mongoose from "mongoose";
import { env } from "./config/env.js";
import { connectDatabase } from "./config/db.js";
import { ensureSeeded } from "./seed/seedDatabase.js";

try {
  await connectDatabase(env.mongoUri);
  const summary = await ensureSeeded(env);
  console.log("Database seed ready:", JSON.stringify(summary));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
