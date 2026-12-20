import dns from "node:dns";
import mongoose from "mongoose";
import { env } from "./env.js";

const FALLBACK_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];

function isLoopbackOnlyDns(servers) {
  if (!Array.isArray(servers) || servers.length === 0) return true;
  return servers.every((server) => server === "127.0.0.1" || server === "::1");
}

function applyFallbackDns() {
  try {
    dns.setServers(FALLBACK_DNS_SERVERS);
  } catch {
    // Ignore if callback dns resolver cannot be reconfigured
  }
  try {
    dns.promises.setServers(FALLBACK_DNS_SERVERS);
  } catch {
    // Ignore if promises dns resolver cannot be reconfigured
  }
}

export async function connectDatabase(uri = env.mongoUri) {
  if (!uri || !uri.trim()) {
    throw new Error("MONGODB_URI is missing in server/.env.");
  }
  if (uri.includes("<db_password>") || uri.includes("<password>")) {
    throw new Error(
      "Replace <db_password> in server/.env with your MongoDB Atlas password, then start the server again.",
    );
  }

  if (uri.startsWith("mongodb+srv://") && isLoopbackOnlyDns(dns.getServers())) {
    applyFallbackDns();
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  } catch (error) {
    if (error?.code === "ECONNREFUSED" && error?.syscall === "querySrv") {
      applyFallbackDns();
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    } else {
      throw error;
    }
  }

  return mongoose.connection;
}
