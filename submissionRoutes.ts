import { Router } from "express";
import { pool } from "../db";
import { requireAuth, requireRole } from "../auth";
import { audit } from "../audit";
import { enqueueJudge } from "../services/sandboxService";
import { numericParams } from "../utils";

const r = Router();
r.use(requireAuth);
numericParams(r, "id", "tid");

const LANGS = ["cpp", "python"];
const FORBIDDEN = "مش مسموح لك بالعملية دي";

// إرسال حل: ملكية الفريق + اعتماد + الجولة شغّالة ووقتها ما خلصش، ثم تصحيح في الخلفية
r.post("/", requireRole("team"), async (req, res) => {
  const { tournament_id, problem_id, team_id, language, code } = req.body;
  if (!LANGS.includes(language) || typeof code !== "string" || !code.trim() || code.length > 64_000)
    return res.status(400).json({ error: "لغة أو كود غير صالح" });
  if (!(await pool.query("SELECT 1 FROM teams WHERE id=$1 AND owner_id=$2", [team_id, req.user!.id])).rowCount)
    return res.status(403).json({ error: "الفريق ده مش بتاعك" });

  const ok = await pool.query(
    `SELECT 1 FROM tournaments t
     JOIN tournament_teams tt ON tt.tournament_id=t.id AND tt.team_id=$2 AND tt.approved
     JOIN problems p ON p.id=$3 AND p.tournament_id=t.id
     WHERE t.id=$1 AND t.status='running'
       AND now() <= t.starts_at + make_interval(mins => t.duration_min)`,
    [tournament_id, team_id, problem_id]);
  if (!ok.rowCount) return res.status(403).json({ error: "مش مسموح بالإرسال دلوقتي" });

  // حماية الجهاز: مش أكتر من 3 إرسالات قيد التصحيح لنفس الفريق
  const pend = await pool.query("SELECT count(*)::int AS n FROM submissions WHERE team_id=$1 AND verdict='pending'", [team_id]);
  if (pend.rows[0].n >= 3) return res.status(429).json({ error: "استنى لما إرسالاتك الحالية تخلص" });

  const { rows } = await pool.query(
    `INSERT INTO submissions (tournament_id,problem_id,team_id,language,code) VALUES ($1,$2,$3,$4,$5)
     RETURNING id, verdict, created_at`,
    [tournament_id, problem_id, team_id, language, code]);
  await audit(req.user!.id, "submission.create", { id: rows[0].id, problem_id });
  enqueueJudge(rows[0].id);
  res.status(202).json(rows[0]);
});

// إرسالاتي في بطولة
r.get("/mine/:tid", requireRole("team"), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.problem_id, p.code, s.language, s.verdict, s.detail, s.created_at
     FROM submissions s JOIN teams t ON t.id=s.team_id JOIN problems p ON p.id=s.problem_id
     WHERE s.tournament_id=$1 AND t.owner_id=$2 ORDER BY s.id DESC`, [req.params.tid, req.user!.id]);
  res.json(rows);
});

// كل الإرسالات (للإشراف، قراءة فقط)
r.get("/all/:tid", requireRole("judge", "coach", "admin"), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, t.name AS team, p.code, s.language, s.verdict, s.detail, s.created_at
     FROM submissions s JOIN teams t ON t.id=s.team_id JOIN problems p ON p.id=s.problem_id
     WHERE s.tournament_id=$1 ORDER BY s.id DESC LIMIT 200`, [req.params.tid]);
  res.json(rows);
});

// إرسال واحد (لمتابعة النتيجة): صاحبه أو الإشراف فقط
r.get("/:id", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.problem_id, s.verdict, s.detail, s.created_at, t.owner_id
     FROM submissions s JOIN teams t ON t.id=s.team_id WHERE s.id=$1`, [req.params.id]);
  const s = rows[0];
  if (!s) return res.status(404).json({ error: FORBIDDEN });
  if (req.user!.role === "team" && s.owner_id !== req.user!.id) return res.status(403).json({ error: FORBIDDEN });
  const { owner_id, ...pub } = s;
  res.json(pub);
});

export default r;