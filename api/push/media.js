import { handlePushMedia } from "./_lib/pushServer.js";

export default function handler(req, res) {
  return handlePushMedia(req, res);
}
