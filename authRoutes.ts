import { Router } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../db";
import { signToken } from "../auth";
import { audit } from "../audit";

const r = Router();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// التسجيل العام بيعمل لاعب بس. الأدوار الأعلى بيحددها الأدمن
r.post("/register", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (name.length < 2 || name.length > 60 || !EMAIL.test(email) || password.length < 8 || password.length > 100)
    return res.status(400).json({ error: "بيانات ناقصة أو كلمة السر قصيرة" });
  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      "INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'team') RETURNING id,name,email,role",
      [name, email, hash]
    );
    await audit(rows[0].id, "user.register");
    res.status(201).json({ user: rows[0], token: signToken(rows[0]) });
  } catch {
    res.status(409).json({ error: "الإيميل مستخدم قبل كده" });
  }
});

r.post("/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const { rows } = await pool.query("SELECT * FROM users WHERE email=$1", [email]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash)))
    return res.status(401).json({ error: "الإيميل أو كلمة السر غلط" });
  await audit(u.id, "user.login");
  res.json({
    user: { id: u.id, name: u.name, email: u.email, role: u.role },
    token: signToken({ id: u.id, role: u.role }),
  });
});

export default r;