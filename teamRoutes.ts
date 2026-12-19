
import { Router } from "express";
import { pool } from "../db";
import { requireAuth, requireRole } from "../auth";
import { audit } from "../audit";

const r = Router();
r.use(requireAuth, requireRole("team"));

r.get("/mine", async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM teams WHERE owner_id=$1", [req.user!.id]);
  res.json(rows);
});

// فريق واحد لكل لاعب
r.post("/", async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (name.length < 2 || name.length > 40) return res.status(400).json({ error: "اسم الفريق قصير" });
  if ((await pool.query("SELECT 1 FROM teams WHERE owner_id=$1", [req.user!.id])).rowCount)
    return res.status(409).json({ error: "عندك فريق بالفعل" });
  try {
    const { rows } = await pool.query("INSERT INTO teams (name, owner_id) VALUES ($1,$2) RETURNING *", [name, req.user!.id]);
    await audit(req.user!.id, "team.create", { id: rows[0].id });
    res.status(201).json(rows[0]);
  } catch {
    res.status(409).json({ error: "اسم الفريق مستخدم" });
  }
});

export default r;