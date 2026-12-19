import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../auth";
import { numericParams } from "../utils";

const r = Router();
r.use(requireAuth);
numericParams(r, "tid");

// ترتيب ICPC: عدد المسائل ثم الغرامة، مع تفاصيل كل مسألة لكل فريق (لرسم البالونات)
// غرامة المسألة = دقيقة الحل + (عدد المحاولات الخاطئة قبلها × غرامة المحاولة)
// بعد وقت التجميد: الفرق ما تشوفش التحديثات، والمدرب والمحكّم يشوفوا كل حاجة
r.get("/:tid", async (req, res) => {
  const tid = req.params.tid;
  const tq = await pool.query(
    "SELECT id,title,status,starts_at,duration_min,freeze_min,penalty_min FROM tournaments WHERE id=$1", [tid]);
  if (!tq.rowCount) return res.status(404).json({ error: "البطولة مش موجودة" });
  const T = tq.rows[0];

  const staff = ["coach", "admin", "judge"].includes(req.user!.role);
  const start = T.starts_at ? new Date(T.starts_at).getTime() : null;
  const freezeAt = start ? start + (T.duration_min - T.freeze_min) * 60000 : Infinity;
  const frozen = !staff && T.status !== "finished" && Date.now() >= freezeAt;
  const cutoff = frozen ? new Date(freezeAt) : null;

  const [probs, teams, subs] = await Promise.all([
    pool.query("SELECT id, code FROM problems WHERE tournament_id=$1 ORDER BY code", [tid]),
    pool.query(
      `SELECT t.id, t.name FROM tournament_teams tt JOIN teams t ON t.id=tt.team_id
       WHERE tt.tournament_id=$1 AND tt.approved ORDER BY t.name`, [tid]),
    pool.query(
      `SELECT team_id, problem_id, verdict, created_at FROM submissions
       WHERE tournament_id=$1 AND ($2::timestamptz IS NULL OR created_at <= $2) ORDER BY created_at, id`,
      [tid, cutoff]),
  ]);

  const board = new Map<number, any>();
  for (const t of teams.rows) board.set(t.id, { team_id: t.id, name: t.name, solved: 0, penalty: 0, problems: {} });

  for (const s of subs.rows) {
    const e = board.get(s.team_id);
    if (!e) continue; // فريق غير معتمد
    const p = (e.problems[s.problem_id] ??= { solved: false, wrong: 0, pending: false, minute: 0 });
    if (p.solved) continue;
    p.pending = s.verdict === "pending";
    if (s.verdict === "accepted") {
      p.solved = true;
      p.pending = false;
      p.minute = start ? Math.max(0, Math.floor((new Date(s.created_at).getTime() - start) / 60000)) : 0;
      e.solved++;
      e.penalty += p.minute + p.wrong * T.penalty_min;
    } else if (s.verdict !== "pending" && s.verdict !== "compile_error") {
      p.wrong++; // خطأ الترجمة ما بيتحسبش محاولة خاطئة (زي ICPC)
    }
  }

  const standings = [...board.values()].sort(
    (a, b) => b.solved - a.solved || a.penalty - b.penalty || a.name.localeCompare(b.name));

  res.json({
    tournament: { id: T.id, title: T.title, status: T.status, duration_min: T.duration_min },
    frozen,
    elapsed_min: start ? Math.min(T.duration_min, Math.floor((Date.now() - start) / 60000)) : 0,
    problems: probs.rows,
    standings,
  });
});

export default r;