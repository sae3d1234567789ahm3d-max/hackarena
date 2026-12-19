import bcrypt from "bcryptjs";
import { pool } from "./db";

async function main() {
  const hash = await bcrypt.hash("Demo@1234", 10);

  // حسابات الإشراف (لو موجودة: بيرجّع الدور وكلمة السر للأصل)
  const users = [
    ["الأدمن", "admin@demo.com", "admin"],
    ["المدرب", "coach@demo.com", "coach"],
    ["المحكّم", "judge@demo.com", "judge"],
  ];
  for (const [name, email, role] of users) {
    await pool.query(
      `INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4)
       ON CONFLICT (email) DO UPDATE SET role=EXCLUDED.role, password_hash=EXCLUDED.password_hash`,
      [name, email, hash, role]);
  }
  const coach = (await pool.query("SELECT id FROM users WHERE email='coach@demo.com'")).rows[0];

  // بطولة تجريبية (مرة واحدة بس)
  const title = "بطولة HackArena التجريبية";
  let t = (await pool.query("SELECT id FROM tournaments WHERE title=$1", [title])).rows[0];
  if (!t) {
    t = (await pool.query(
      "INSERT INTO tournaments (title, coach_id, status, duration_min) VALUES ($1,$2,'registration',60) RETURNING id",
      [title, coach.id])).rows[0];
  }

  // المسألة A بتكشف غلطة int overflow. والمسألة B بسيطة
  const problems = [
    ["A", "ضرب كبير", "اقرأ عددين صحيحين a و b (1 ≤ a,b ≤ 10^9) واطبع حاصل ضربهما.",
      [{ input: "2 3\n", output: "6" }, { input: "1000000000 1000000000\n", output: "1000000000000000000" }],
      "#include <bits/stdc++.h>\nint main(){long long a,b;std::cin>>a>>b;std::cout<<a*b;}"],
    ["B", "زوجي أم فردي", "اقرأ عدداً صحيحاً n واطبع even لو زوجي، و odd لو فردي.",
      [{ input: "4\n", output: "even" }, { input: "7\n", output: "odd" }],
      "#include <bits/stdc++.h>\nint main(){long long n;std::cin>>n;std::cout<<(n%2?\"odd\":\"even\");}"],
  ];
  for (const [code, title2, statement, tests, ref] of problems) {
    await pool.query(
      `INSERT INTO problems (tournament_id,code,title,statement,time_limit_ms,memory_limit_mb,tests,reference_solution)
       VALUES ($1,$2,$3,$4,1000,256,$5,$6) ON CONFLICT (tournament_id, code) DO NOTHING`,
      [t.id, code, title2, statement, JSON.stringify(tests), ref]);
  }

  console.log("تم. حسابات: admin@demo.com / coach@demo.com / judge@demo.com. كلمة السر: Demo@1234");
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });