import { sanitizeBody } from "../utils/security.js";

export function sanitizeMiddleware(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeBody(req.body);
  }
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeBody(req.query);
  }
  next();
}
