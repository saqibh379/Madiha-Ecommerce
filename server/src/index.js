import mongoose from "mongoose";
import { env } from "./config/env.js";
import { connectDatabase } from "./config/db.js";
import { ensureSeeded } from "./seed/seedDatabase.js";
import { createApp } from "./app.js";

let server;

async function start() {
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    throw new Error("JWT_SECRET must be set to a random string of at least 16 characters in server/.env.");
  }

  await connectDatabase(env.mongoUri);
  const seeded = await ensureSeeded(env);
  console.log("MongoDB connected. Seed state:", JSON.stringify(seeded));

  const app = createApp();
  server = app.listen(env.port, () => {
    console.log(`Madiha API listening on http://localhost:${env.port}/api`);
  });
}

async function shutdown() {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect().catch(() => {});
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start().catch((error) => {
  console.error("Failed to start Madiha API:", error.message);
  process.exit(1);
});
