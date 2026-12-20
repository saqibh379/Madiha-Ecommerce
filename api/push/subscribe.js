import { handleSubscribe } from "./_lib/pushServer.js";

export default function handler(req, res) {
  return handleSubscribe(req, res);
}
