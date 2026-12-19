import { Router } from "express";
import { pool } from "../db";
import { requireAuth, requireRole } from "../auth";
import { audit } from "../audit";
import { numericParams } from "../utils";

const r = Router();
r.use(requireAuth, requireRole("admin"));
numericParams(r, "id");

r.get("/", async (_req, res) => {
  const { rows } = await pool.query("SELECT id,name,email,role,created_at FROM users ORDER BY id");
  res.json(rows);
});

// تغيير دور مستخدم (الأدمن ما يغيّرش دور نفسه عشان ما يقفلش المنصة على نفسه)
r.patch("/:id/role", async (req, res) => {
  const { role } = req.body;
  if (!["admin", "coach", "judge", "team"].includes(role)) return res.status(400).json({ error: "دور غير صحيح" });
  if (+req.params.id === req.user!.id) return res.status(403).json({ error: "مش مسموح لك بالعملية دي" });
  await pool.query("UPDATE users SET role=$1 WHERE id=$2", [role, req.params.id]);
  await audit(req.user!.id, "user.role_change", { id: req.params.id, role });
  res.json({ ok: true });
});

export default r;