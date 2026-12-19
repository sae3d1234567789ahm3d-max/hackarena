import { Router } from "express";
import { pool } from "../db";
import { requireAuth, requireRole } from "../auth";

const r = Router();
r.use(requireAuth, requireRole("judge", "coach", "admin"));

// آخر 200 حدث. ممكن نفلتر ببادئة الحدث: /audit?prefix=security.
r.get("/", async (req, res) => {
  const prefix = req.query.prefix ? String(req.query.prefix).replace(/[\\%_]/g, "\\$&") : null;
  const { rows } = await pool.query(
    `SELECT a.id, a.action, a.details, a.created_at, u.name AS actor
     FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id
     WHERE ($1::text IS NULL OR a.action LIKE $1 || '%') ORDER BY a.id DESC LIMIT 200`,
    [prefix]);
  res.json(rows);
});

export default r;