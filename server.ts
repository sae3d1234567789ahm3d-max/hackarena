import "express-async-errors"; // لازم أول سطر: عشان أخطاء async ما توقّعش السيرفر
import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import { pool } from "./db";
import authRoutes from "./routes/authRoutes";
import userRoutes from "./routes/userRoutes";
import teamRoutes from "./routes/teamRoutes";
import tournamentRoutes from "./routes/tournamentRoutes";
import problemRoutes from "./routes/problemRoutes";
import submissionRoutes from "./routes/submissionRoutes";
import leaderboardRoutes from "./routes/leaderboardRoutes";
import auditRoutes from "./routes/auditRoutes";
import { recoverPending } from "./services/sandboxService";

if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
  console.error("ناقص JWT_SECRET أو DATABASE_URL في ملف .env");
  process.exit(1);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: "200kb" }));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/tournaments", tournamentRoutes);
app.use("/api/problems", problemRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/audit", auditRoutes);

// فحص الصحة: بيتأكد إن الداتابيز شغّالة كمان
app.get("/api/health", async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ ok: true, db: true });
});

// أي خطأ غير متوقع: نسجّله ونرجّع رد نظيف بدل ما السيرفر يقع
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "حصل خطأ" });
});

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => {
  console.log(`HackArena API on :${port}`);
  recoverPending().catch((e) => console.error("recoverPending:", e));
});