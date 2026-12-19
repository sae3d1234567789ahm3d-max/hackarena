
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { pool } from "./db";

export type Role = "admin" | "coach" | "judge" | "team";
export interface AuthUser { id: number; role: Role }

declare global {
  namespace Express { interface Request { user?: AuthUser } }
}

export const signToken = (u: AuthUser) =>
  jwt.sign({ id: u.id }, process.env.JWT_SECRET!, { expiresIn: "8h" });

// مين انت؟ بنقرأ التوكن، وبعدين الدور من الداتابيز (عشان تغيير الدور يتطبق فوراً)
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return res.status(401).json({ error: "غير مسجّل دخول" });

  let payload: any;
  try { payload = jwt.verify(h.slice(7), process.env.JWT_SECRET!); }
  catch { return res.status(401).json({ error: "توكن غير صالح" }); }

  const { rows } = await pool.query("SELECT id, role FROM users WHERE id=$1", [payload.id]);
  if (!rows[0]) return res.status(401).json({ error: "توكن غير صالح" });

  req.user = { id: rows[0].id, role: rows[0].role };
  next();
}

// مسموح لك؟ بيقبل الأدوار المحددة بس
export const requireRole = (...roles: Role[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role))
      return res.status(403).json({ error: "مش مسموح لك بالعملية دي" });
    next();
  };
