import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../auth";
import { numericParams } from "../utils";

const r = Router();
r.use(requireAuth);
numericParams(r, "id");

// مسألة واحدة + أول اختبار كمثال (من غير باقي الاختبارات أو الحل المرجعي)
r.get("/:id", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.id, p.tournament_id, p.code, p.title, p.statement, p.time_limit_ms, p.memory_limit_mb, p.tests, t.status
     FROM problems p JOIN tournaments t ON t.id=p.tournament_id WHERE p.id=$1`, [req.params.id]);
  const p = rows[0];
  if (!p) return res.status(404).json({ error: "البطولة مش موجودة" });

  if (req.user!.role === "team") {
    const ok = await pool.query(
      `SELECT 1 FROM tournament_teams tt JOIN teams t ON t.id=tt.team_id
       WHERE tt.tournament_id=$1 AND t.owner_id=$2 AND tt.approved`, [p.tournament_id, req.user!.id]);
    if (!ok.rowCount) return res.status(403).json({ error: "مش مسموح لك بالعملية دي" });
    if (!["running", "finished"].includes(p.status)) return res.status(403).json({ error: "الجولة لسه ما بدأتش" });
  }
  const { tests, status, ...pub } = p;
  res.json({ ...pub, sample: tests[0] ?? null });
});

export default r;