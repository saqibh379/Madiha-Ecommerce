import { handleSend } from "./_lib/pushServer.js";

export default function handler(req, res) {
  return handleSend(req, res);
}
