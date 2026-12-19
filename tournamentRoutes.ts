import { Router } from "express";
import { pool } from "../db";
import { requireAuth, requireRole, AuthUser } from "../auth";
import { audit } from "../audit";
import { numericParams } from "../utils";

const r = Router();
r.use(requireAuth);
numericParams(r, "id", "teamId");

const FORBIDDEN = "مش مسموح لك بالعملية دي";
const MISSING = "بيانات ناقصة أو كلمة السر قصيرة";
const clamp = (v: any, def: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : def;
};

// المدرب يدير بطولاته هو بس، والأدمن يدير الكل
async function canManage(u: AuthUser, tid: string) {
  if (u.role === "admin") return true;
  return (await pool.query("SELECT 1 FROM tournaments WHERE id=$1 AND coach_id=$2", [tid, u.id])).rowCount! > 0;
}

// كل البطولات
r.get("/", async (_req, res) => {
  res.json((await pool.query("SELECT * FROM tournaments ORDER BY id DESC")).rows);
});

// إنشاء بطولة (التسجيل مفتوح مباشرة)
r.post("/", requireRole("coach", "admin"), async (req, res) => {
  const title = String(req.body.title || "").trim();
  if (!title || title.length > 120) return res.status(400).json({ error: MISSING });
  const { rows } = await pool.query(
    `INSERT INTO tournaments (title, coach_id, duration_min, freeze_min, penalty_min, status)
     VALUES ($1,$2,$3,$4,$5,'registration') RETURNING *`,
    [title, req.user!.id,
     clamp(req.body.duration_min, 120, 10, 600),
     clamp(req.body.freeze_min, 15, 0, 120),
     clamp(req.body.penalty_min, 20, 0, 120)]
  );
  await audit(req.user!.id, "tournament.create", { id: rows[0].id });
  res.status(201).json(rows[0]);
});

// بطولة واحدة
r.get("/:id", async (req, res) => {
  const { rows } = await pool.query(
    "SELECT id,title,coach_id,status,starts_at,duration_min,freeze_min,penalty_min FROM tournaments WHERE id=$1",
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "البطولة مش موجودة" });
  res.json(rows[0]);
});

// الفرق وطلبات الانضمام (للمدرب والمحكّم والأدمن)
r.get("/:id/teams", requireRole("coach", "admin", "judge"), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT t.id, t.name, tt.approved FROM tournament_teams tt JOIN teams t ON t.id=tt.team_id
     WHERE tt.tournament_id=$1 ORDER BY tt.approved, t.name`, [req.params.id]);
  res.json(rows);
});

// حالة فريقي في البطولة (للاعب)
r.get("/:id/my", requireRole("team"), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT tt.approved, t.id AS team_id FROM tournament_teams tt JOIN teams t ON t.id=tt.team_id
     WHERE tt.tournament_id=$1 AND t.owner_id=$2`, [req.params.id, req.user!.id]);
  res.json(rows[0] ? { joined: true, approved: rows[0].approved, team_id: rows[0].team_id } : { joined: false });
});

// طلب انضمام (التسجيل لازم يكون مفتوح)
r.post("/:id/join", requireRole("team"), async (req, res) => {
  const team_id = req.body.team_id;
  if (!(await pool.query("SELECT 1 FROM teams WHERE id=$1 AND owner_id=$2", [team_id, req.user!.id])).rowCount)
    return res.status(403).json({ error: "الفريق ده مش بتاعك" });
  const t = await pool.query("SELECT status FROM tournaments WHERE id=$1", [req.params.id]);
  if (!t.rowCount) return res.status(404).json({ error: "البطولة مش موجودة" });
  if (t.rows[0].status !== "registration") return res.status(409).json({ error: "الإعدادات مجمّدة" });
  await pool.query(
    "INSERT INTO tournament_teams (tournament_id, team_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
    [req.params.id, team_id]);
  await audit(req.user!.id, "tournament.join_request", { tournament: req.params.id, team_id });
  res.status(202).json({ ok: true });
});

// اعتماد فريق (المدرب صاحب البطولة أو الأدمن)
r.post("/:id/approve/:teamId", requireRole("coach", "admin"), async (req, res) => {
  if (!(await canManage(req.user!, req.params.id))) return res.status(403).json({ error: FORBIDDEN });
  await pool.query(
    "UPDATE tournament_teams SET approved=true WHERE tournament_id=$1 AND team_id=$2",
    [req.params.id, req.params.teamId]);
  await audit(req.user!.id, "tournament.approve_team", { tournament: req.params.id, team: req.params.teamId });
  res.json({ ok: true });
});

// تغيير الحالة. وقت البدء بيتسجّل أول مرة تبدأ فيها الجولة
const ORDER: Record<string, number> = { draft: 0, registration: 1, frozen: 2, running: 3, finished: 4 };
r.post("/:id/status", requireRole("coach", "admin"), async (req, res) => {
  const { status } = req.body;
  if (!(status in ORDER) || status === "draft") return res.status(400).json({ error: "حالة غير صحيحة" });
  if (!(await canManage(req.user!, req.params.id))) return res.status(403).json({ error: FORBIDDEN });

  const cur = (await pool.query("SELECT status FROM tournaments WHERE id=$1", [req.params.id])).rows[0];
  if (!cur) return res.status(404).json({ error: "البطولة مش موجودة" });
  // بعد بدء الجولة ما ينفعش نرجع لورا
  if (ORDER[cur.status] >= 3 && ORDER[status] < ORDER[cur.status]) return res.status(409).json({ error: "الإعدادات مجمّدة" });
  // لازم مسألة واحدة على الأقل قبل البدء
  if (status === "running" && cur.status !== "running") {
    const n = await pool.query("SELECT count(*)::int AS n FROM problems WHERE tournament_id=$1", [req.params.id]);
    if (!n.rows[0].n) return res.status(409).json({ error: MISSING });
  }
  await pool.query(
    `UPDATE tournaments SET status=$1::tournament_status,
       starts_at = CASE WHEN $2::text='running' THEN COALESCE(starts_at, now()) ELSE starts_at END
     WHERE id=$3`,
    [status, status, req.params.id]);
  await audit(req.user!.id, "tournament.status", { id: req.params.id, status });
  res.json({ ok: true });
});

// رفع مسألة (قبل التجميد فقط)
r.post("/:id/problems", requireRole("coach", "admin"), async (req, res) => {
  if (!(await canManage(req.user!, req.params.id))) return res.status(403).json({ error: FORBIDDEN });
  const t = await pool.query("SELECT status FROM tournaments WHERE id=$1", [req.params.id]);
  if (!t.rowCount) return res.status(404).json({ error: "البطولة مش موجودة" });
  if (!["draft", "registration"].includes(t.rows[0].status)) return res.status(409).json({ error: "الإعدادات مجمّدة" });

  const { code, title, statement, tests, reference_solution } = req.body;
  const okTests = Array.isArray(tests) && tests.length > 0 && tests.length <= 100 &&
    tests.every((x: any) => typeof x?.input === "string" && typeof x?.output === "string");
  if (!/^[A-Z]$/.test(code || "") || !title || !statement || !okTests) return res.status(400).json({ error: MISSING });

  try {
    const { rows } = await pool.query(
      `INSERT INTO problems (tournament_id,code,title,statement,time_limit_ms,memory_limit_mb,tests,reference_solution)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,code,title`,
      [req.params.id, code, String(title).slice(0, 120), String(statement).slice(0, 20000),
       clamp(req.body.time_limit_ms, 1000, 100, 10000), clamp(req.body.memory_limit_mb, 256, 16, 1024),
       JSON.stringify(tests), reference_solution ?? null]);
    await audit(req.user!.id, "problem.create", { id: rows[0].id });
    res.status(201).json(rows[0]);
  } catch {
    res.status(409).json({ error: MISSING }); // رمز مكرر في نفس البطولة
  }
});

// المسائل: المدرب والأدمن يشوفوا كل حاجة. الباقي من غير الاختبارات والحل المرجعي
r.get("/:id/problems", async (req, res) => {
  const t = await pool.query("SELECT status FROM tournaments WHERE id=$1", [req.params.id]);
  if (!t.rowCount) return res.status(404).json({ error: "البطولة مش موجودة" });
  const u = req.user!;
  if (u.role === "team") {
    const ok = await pool.query(
      `SELECT 1 FROM tournament_teams tt JOIN teams t ON t.id=tt.team_id
       WHERE tt.tournament_id=$1 AND t.owner_id=$2 AND tt.approved`, [req.params.id, u.id]);
    if (!ok.rowCount) return res.status(403).json({ error: FORBIDDEN });
    if (!["running", "finished"].includes(t.rows[0].status)) return res.status(403).json({ error: "الجولة لسه ما بدأتش" });
  }
  const cols = ["coach", "admin"].includes(u.role) ? "*" : "id, code, title, statement, time_limit_ms, memory_limit_mb";
  res.json((await pool.query(`SELECT ${cols} FROM problems WHERE tournament_id=$1 ORDER BY code`, [req.params.id])).rows);
});

export default r;