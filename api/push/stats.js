import { handleStats } from "./_lib/pushServer.js";

export default function handler(req, res) {
  return handleStats(req, res);
}
