import { handleUnsubscribe } from "./_lib/pushServer.js";

export default function handler(req, res) {
  return handleUnsubscribe(req, res);
}
