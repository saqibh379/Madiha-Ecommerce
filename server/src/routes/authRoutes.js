import { Router } from "express";
import { constantTimePasswordMatch, signAdminToken } from "../utils/security.js";
import { createLoginRateLimiter } from "../middleware/auth.js";

export function createAuthRouter({ config, requireAdmin }) {
  const router = Router();
  const limitLogin = createLoginRateLimiter({ trustProxy: config.trustProxy });

  router.post("/login", limitLogin, (req, res, next) => {
    try {
      if (!config.jwtSecret || config.jwtSecret.length < 16) {
        return res.status(503).json({
          message: "Server auth requires JWT_SECRET (at least 16 characters) in Vercel Environment Variables.",
        });
      }
      const password = req.body?.password;
      if (!constantTimePasswordMatch(password, config.adminPassword)) {
        return res.status(401).json({ message: "That password does not open the desk." });
      }
      const token = signAdminToken(config.jwtSecret, config.jwtExpiresIn);
      return res.json({ token, expiresIn: config.jwtExpiresIn });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/me", requireAdmin, (_req, res) => {
    res.json({ ok: true, role: "admin" });
  });

  return router;
}
