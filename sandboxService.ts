/* ====================================
   تصحيح الإرسالات فعلياً داخل حاويات Docker معزولة
   - طابور: إرسال واحد في كل مرة (عشان Docker ما يتزحمش)
   - كل اختبار في حاوية جديدة: بدون إنترنت، حدود ذاكرة وعمليات، ملفات للقراءة فقط
   - لازم Docker Desktop شغّال والصور منزّلة: gcc:13 و python:3.12-slim
==================================== */
import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { pool } from "../db";
import { audit } from "../audit";

type Res = { code: number | null; out: string; err: string; timedOut: boolean };

// اللغات المدعومة
const LANG = {
  cpp: { image: "gcc:13", file: "main.cpp", compile: ["g++", "-O2", "-std=c++17", "-o", "main", "main.cpp"], run: ["./main"] },
  python: { image: "python:3.12-slim", file: "main.py", compile: null, run: ["python", "main.py"] },
} as const;

// على لينكس بنشغّل الحاوية بنفس مستخدم السيرفر عشان نقدر نمسح الملفات المؤقتة
const userArgs = process.getuid && process.getgid ? ["--user", `${process.getuid()}:${process.getgid()}`] : [];
const mount = (dir: string, ro: boolean) => ["--mount", `type=bind,source=${dir},target=/work${ro ? ",readonly" : ""}`];

// تشغيل أمر docker مع مدخلات ومهلة. لو المهلة خلصت بنقتل الحاوية نفسها بالاسم
function runDocker(args: string[], input: string, timeoutMs: number, name?: string): Promise<Res> {
  return new Promise((resolve) => {
    const p = spawn("docker", args);
    let out = "", err = "", timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      if (name) spawn("docker", ["rm", "-f", name]);
      p.kill("SIGKILL");
    }, timeoutMs);
    p.stdout.on("data", (d) => { if (out.length < 200_000) out += d; }); // حد أقصى للمخرجات
    p.stderr.on("data", (d) => { if (err.length < 20_000) err += d; });
    p.stdin.on("error", () => {});
    p.on("error", (e) => { clearTimeout(timer); resolve({ code: -1, out, err: String(e), timedOut: false }); });
    p.on("close", (code) => { clearTimeout(timer); resolve({ code, out, err, timedOut }); });
    p.stdin.end(input);
  });
}

// مشاكل البنية (مش غلط في كود الفريق): Docker مقفول أو الصور مش منزّلة
function infraCheck(r: Res) {
  if (r.code === -1 || /Cannot connect to the Docker daemon|error during connect|failed to connect to the docker API|pipe\/docker/i.test(r.err))
    throw new Error("DOCKER_DOWN");
  if (/No such image|Unable to find image/i.test(r.err)) throw new Error("IMAGE_MISSING");
}

// مقارنة المخرجات: بنتجاهل المسافات في آخر كل سطر والأسطر الفاضية في الآخر
const norm = (s: string) => s.replace(/\r/g, "").split("\n").map((l) => l.trimEnd()).join("\n").trim();

export async function judgeSubmission(id: number) {
  const { rows } = await pool.query(
    `SELECT s.*, p.tests, p.time_limit_ms, p.memory_limit_mb
     FROM submissions s JOIN problems p ON p.id = s.problem_id WHERE s.id=$1`, [id]);
  const s = rows[0];
  if (!s || s.verdict !== "pending") return;

  const lang = LANG[s.language as keyof typeof LANG];
  if (!lang) {
    await pool.query("UPDATE submissions SET verdict='runtime_error', detail=$1 WHERE id=$2", ["لغة غير مدعومة", id]);
    return;
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ha-"));
  let verdict = "accepted";
  let detail = "";

  try {
    await fs.writeFile(path.join(dir, lang.file), s.code);

    if (lang.compile) {
      const c = await runDocker(
        ["run", "--rm", "--pull", "never", "--network", "none",
         "--memory", "512m", "--memory-swap", "512m", "--pids-limit", "128",
         ...userArgs, ...mount(dir, false), "-w", "/work", lang.image, ...lang.compile], "", 30_000);
      infraCheck(c);
      if (c.code !== 0) { verdict = "compile_error"; detail = c.err.slice(0, 500); }
    }

    // 2) تشغيل كل اختبار في حاوية جديدة
    if (verdict === "accepted") {
      const tests: { input: string; output: string }[] = s.tests;
      for (let i = 0; i < tests.length; i++) {
        const name = `ha-run-${id}-${i}-${Date.now()}`;
        const mem = `${s.memory_limit_mb}m`;
        const r = await runDocker(
          ["run", "--rm", "-i", "--pull", "never", "--name", name, "--network", "none",
           "--memory", mem, "--memory-swap", mem, "--pids-limit", "64", "--cpus", "1",
           "--read-only", "--tmpfs", "/tmp:rw,noexec,size=16m",
           "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
           ...userArgs, ...mount(dir, true), "-w", "/work", lang.image, ...lang.run],
          tests[i].input, s.time_limit_ms + 2000, name); // +2 ثانية لتشغيل Docker نفسه
        infraCheck(r);

        if (r.timedOut) { verdict = "time_limit"; detail = `اختبار ${i + 1}`; break; }
        // 137 = الحاوية اتقتلت لتجاوز الذاكرة أو الموارد: خطأ تشغيل + تنبيه أمني للمحكّم
        if (r.code === 137) {
          verdict = "runtime_error"; detail = `اختبار ${i + 1}: تجاوز الذاكرة`;
          await audit(null, "security.resource_abuse", { submission: id, test: i + 1 });
          break;
        }
        if (r.code !== 0) { verdict = "runtime_error"; detail = `اختبار ${i + 1}: ${r.err.slice(0, 200)}`; break; }
        if (norm(r.out) !== norm(tests[i].output)) { verdict = "wrong_answer"; detail = `فشل في اختبار ${i + 1}`; break; }
      }
    }
  } catch (e: any) {
    verdict = "runtime_error";
    detail = e.message === "DOCKER_DOWN" ? "Docker مش شغّال على السيرفر"
           : e.message === "IMAGE_MISSING" ? "صور Docker مش منزّلة (gcc:13 / python:3.12-slim)"
           : "خطأ داخلي في المحكّم";
    await audit(null, "system.judge_error", { submission: id, detail });
    console.error(e);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }); // ننضّف الملفات المؤقتة دايماً
  }

  await pool.query("UPDATE submissions SET verdict=$1, detail=$2 WHERE id=$3", [verdict, detail, id]);
  await audit(null, "submission.judged", { id, verdict });
}

// الطابور: إرسال واحد في كل مرة. submissionRoutes بينادي الدالة دي بعد حفظ الإرسال
let chain: Promise<void> = Promise.resolve();
export function enqueueJudge(id: number) {
  chain = chain.then(() => judgeSubmission(id)).catch((e) => console.error(e));
}

// لو السيرفر اتقفل والإرسالات فضلت pending، نصحّحها تاني أول ما يشتغل
export async function recoverPending() {
  const { rows } = await pool.query("SELECT id FROM submissions WHERE verdict='pending' ORDER BY id");
  rows.forEach((r) => enqueueJudge(r.id));
  if (rows.length) console.log(`re-judging ${rows.length} pending submission(s)`);
}