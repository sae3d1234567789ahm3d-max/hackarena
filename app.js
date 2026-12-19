/* ====================================
   الملف: app.js — الدوال المشتركة لكل الصفحات (النسخة النهائية)
   فيه: اللغتين، الاتصال بالباك، الجلسة، حماية الصفحات، الشريط العلوي،
        ومكوّن "الحلبة" (renderLanes) المستخدم في الترتيب
==================================== */
const API = "http://localhost:4000/api";
let LANG = localStorage.getItem("lang") === "en" ? "en" : "ar";
const PAL = ["--hot", "--mint", "--gold", "--sky", "--lilac"]; // ألوان بالونات المسائل
const $ = (id) => document.getElementById(id);

/* ---------- قاموس النصوص ---------- */
const I18N = {
  ar: {
    // الشريط العلوي
    nav_home: "الرئيسية", nav_tournaments: "البطولات", nav_leaderboard: "الترتيب", nav_dashboard: "لوحتي",
    nav_create: "إنشاء بطولة", nav_judge: "التحكيم", nav_audit: "السجل", nav_users: "المستخدمون",
    nav_login: "دخول", nav_logout_short: "خروج", lang_other: "English",
    // الرئيسية
    site_title: "HackArena | حلبة البرمجة التنافسية", hero_badge: "مباشر · لوحة الترتيب بتتحدّث لحظياً",
    hero_h1: "حلبة البرمجة التنافسية للجامعة",
    hero_p: "منصة جامعية كاملة لإدارة بطولات البرمجة التنافسية: بيئة تشغيل آمنة، ترتيب لحظي، وسجل شفاف لكل حدث.",
    start_now: "ابدأ الآن", browse: "استعرض البطولات", demo_caption: "مثال: كل بالونة = مسألة محلولة",
    flow1_t: "المدرب يجهّز", flow1_p: "بطولة ومسائل واختبارات وحل مرجعي.",
    flow2_t: "الفرق تنضم", flow2_p: "طلب انضمام، ثم اعتماد وتجميد الإعدادات.",
    flow3_t: "السباق يبدأ", flow3_p: "كل إرسال يتشغّل في Sandbox معزول.",
    flow4_t: "النتيجة لحظياً", flow4_p: "ترتيب ICPC وسجل تدقيق لكل حدث.",
    // الدخول
    t_login: "دخول | HackArena", login_title: "تسجيل الدخول", register_title: "إنشاء حساب",
    lbl_name: "الاسم", lbl_email: "الإيميل", lbl_password: "كلمة السر", login_btn: "دخول", register_btn: "تسجيل",
    no_account: "معنديش حساب؟ سجّل", have_account: "عندي حساب؟ ادخل",
    // لوحتي
    t_dash: "لوحتي | HackArena", hello: "أهلاً {name} 👋 ({role})",
    role_team: "لاعب", role_coach: "مدرب", role_judge: "محكّم", role_admin: "أدمن",
    create_team_t: "أنشئ فريقك الأول", team_name_ph: "اسم الفريق", create_team_btn: "إنشاء الفريق",
    your_team: "🛡️ فريقك", manage_users: "إدارة المستخدمين", audit_log: "سجل التدقيق",
    new_tournament: "+ بطولة جديدة", judge_screen: "شاشة التحكيم",
    tournaments: "البطولات", enter_room: "دخول الغرفة", manage: "إدارة", join_req: "طلب انضمام",
    none_yet: "مفيش بطولات لسه.", team_created: "تم إنشاء الفريق", join_sent: "اتبعت الطلب للمدرب",
    // حالات ونتائج
    st_draft: "مسودة", st_registration: "التسجيل مفتوح", st_frozen: "مجمّدة", st_running: "شغّالة 🔴", st_finished: "انتهت",
    v_pending: "قيد التصحيح", v_accepted: "مقبول", v_wrong_answer: "إجابة خاطئة", v_time_limit: "تجاوز الوقت",
    v_runtime_error: "خطأ تشغيل", v_compile_error: "خطأ ترجمة",
    net_err: "تعذّر الاتصال بالسيرفر", generic_err: "حصل خطأ", relogin: "سجّل دخول من جديد",
    // عناوين الصفحات
    t_tours: "البطولات | HackArena", t_lb: "الترتيب | HackArena", t_room: "غرفة البطولة | HackArena",
    t_create: "بطولة جديدة | HackArena", t_manage: "إدارة البطولة | HackArena", t_problem: "المسألة | HackArena",
    t_upload: "رفع مسألة | HackArena", t_subs: "إرسالاتي | HackArena", t_judge: "التحكيم | HackArena",
    t_audit: "سجل التدقيق | HackArena", t_users: "المستخدمون | HackArena",
    // الترتيب والغرفة
    lb_choose: "اختر البطولة", lb_frozen: "❄️ اللوحة مجمّدة في آخر دقائق", lb_empty: "لسه مفيش فرق معتمدة.",
    tab_problems: "المسائل", tab_standings: "الترتيب", tab_mine: "إرسالاتي",
    not_joined: "فريقك لسه ما طلبش الانضمام للبطولة دي. اطلب من لوحتك.", wait_approval: "طلبك وصل للمدرب وبانتظار الاعتماد ⏳",
    no_problems: "مفيش مسائل لسه.", col_problem: "المسألة", col_lang: "اللغة", col_verdict: "النتيجة",
    col_when: "الوقت", col_detail: "تفاصيل", col_team: "الفريق", col_status: "الحالة",
    col_actor: "المنفّذ", col_action: "الحدث", col_details: "التفاصيل", col_name: "الاسم", col_email: "الإيميل", col_role: "الدور",
    ms: "مللي ثانية", mb: "ميجا", solved_lbl: "محلولة",
    // إنشاء وإدارة
    create_h: "بطولة جديدة", lbl_title: "اسم البطولة", lbl_duration: "المدة (دقيقة)",
    lbl_freeze: "تجميد الترتيب قبل النهاية (دقيقة)", lbl_penalty: "غرامة المحاولة الخاطئة (دقيقة)",
    create_btn: "إنشاء البطولة", teams_h: "الفرق وطلبات الانضمام", approved: "معتمد", pending_l: "في الانتظار",
    approve: "اعتماد", round_ctrl: "التحكم في الجولة", problems_h: "المسائل", add_problem: "+ رفع مسألة",
    act_registration: "فتح التسجيل", act_frozen: "تجميد الإعدادات", act_running: "بدء الجولة", act_finished: "إنهاء البطولة",
    status_changed: "تم تغيير الحالة", team_approved: "تم اعتماد الفريق", confirm_finish: "متأكد إنك عايز تنهي البطولة؟", no_teams: "لسه مفيش طلبات.",
    // المسألة والرفع
    lbl_language: "اللغة", submit_code: "إرسال الحل", sending: "جاري الإرسال...", code_ph: "اكتب حلك هنا",
    time_limit: "حد الوقت", memory_limit: "حد الذاكرة", step_queue: "في الطابور", step_compile: "الترجمة",
    step_run: "تشغيل الاختبارات", step_result: "النتيجة", sent_ok: "اتبعت الحل",
    sample_in: "مدخلات المثال", sample_out: "مخرجات المثال", need_team: "لازم تنشئ فريق الأول من لوحتك.",
    staff_view: "عرض للقراءة فقط: الإرسال للفرق بس", back_room: "← رجوع للغرفة",
    up_h: "رفع مسألة", lbl_code: "الرمز (A, B, C...)", lbl_pname: "عنوان المسألة", lbl_statement: "نص المسألة",
    lbl_tl: "حد الوقت (مللي ثانية)", lbl_ml: "حد الذاكرة (ميجا)", lbl_tests: "الاختبارات (JSON)",
    tests_hint: 'مثال: [{"input":"2 3\\n","output":"6"}]', lbl_ref: "الحل المرجعي (اختياري)", upload_btn: "رفع المسألة", uploaded: "تم رفع المسألة",
    tests_bad: "الاختبارات لازم تكون JSON صحيح: مصفوفة عناصرها فيها input و output",
    // الإشراف والمستخدمين
    live_feed: "الإرسالات الحية", alerts_h: "التنبيهات الأمنية", subs_h: "الإرسالات", pick_tour: "اختر البطولة",
    no_alerts: "مفيش تنبيهات 👌", no_data: "مفيش بيانات لسه.", filter_ph: "فلترة بالحدث (مثال: submission)",
    change_role: "تغيير الدور", role_changed: "تم تغيير الدور",
  },
  en: {
    nav_home: "Home", nav_tournaments: "Tournaments", nav_leaderboard: "Leaderboard", nav_dashboard: "Dashboard",
    nav_create: "Create Tournament", nav_judge: "Judging", nav_audit: "Audit Log", nav_users: "Users",
    nav_login: "Login", nav_logout_short: "Logout", lang_other: "عربي",
    site_title: "HackArena | The Competitive Programming Arena", hero_badge: "Live · standings update in real time",
    hero_h1: "The University Competitive Programming Arena",
    hero_p: "A complete university platform for running competitive programming tournaments: a secure execution sandbox, live standings, and a transparent log of every event.",
    start_now: "Get Started", browse: "Browse Tournaments", demo_caption: "Example: each balloon is a solved problem",
    flow1_t: "Coach prepares", flow1_p: "Tournament, problems, tests and a reference solution.",
    flow2_t: "Teams join", flow2_p: "Join request, approval, then settings freeze.",
    flow3_t: "The race starts", flow3_p: "Every submission runs in an isolated sandbox.",
    flow4_t: "Live results", flow4_p: "ICPC standings and an audit log for every event.",
    t_login: "Login | HackArena", login_title: "Sign In", register_title: "Create Account",
    lbl_name: "Name", lbl_email: "Email", lbl_password: "Password", login_btn: "Sign In", register_btn: "Sign Up",
    no_account: "No account? Sign up", have_account: "Have an account? Sign in",
    t_dash: "Dashboard | HackArena", hello: "Welcome {name} 👋 ({role})",
    role_team: "Player", role_coach: "Coach", role_judge: "Judge", role_admin: "Admin",
    create_team_t: "Create your first team", team_name_ph: "Team name", create_team_btn: "Create Team",
    your_team: "🛡️ Your team", manage_users: "Manage Users", audit_log: "Audit Log",
    new_tournament: "+ New Tournament", judge_screen: "Judging Screen",
    tournaments: "Tournaments", enter_room: "Enter Room", manage: "Manage", join_req: "Request to Join",
    none_yet: "No tournaments yet.", team_created: "Team created", join_sent: "Request sent to the coach",
    st_draft: "Draft", st_registration: "Registration open", st_frozen: "Frozen", st_running: "Live 🔴", st_finished: "Finished",
    v_pending: "Judging", v_accepted: "Accepted", v_wrong_answer: "Wrong Answer", v_time_limit: "Time Limit",
    v_runtime_error: "Runtime Error", v_compile_error: "Compile Error",
    net_err: "Could not reach the server", generic_err: "Something went wrong", relogin: "Please sign in again",
    t_tours: "Tournaments | HackArena", t_lb: "Leaderboard | HackArena", t_room: "Tournament Room | HackArena",
    t_create: "New Tournament | HackArena", t_manage: "Manage Tournament | HackArena", t_problem: "Problem | HackArena",
    t_upload: "Upload Problem | HackArena", t_subs: "My Submissions | HackArena", t_judge: "Judging | HackArena",
    t_audit: "Audit Log | HackArena", t_users: "Users | HackArena",
    lb_choose: "Choose a tournament", lb_frozen: "❄️ Standings are frozen for the final minutes", lb_empty: "No approved teams yet.",
    tab_problems: "Problems", tab_standings: "Standings", tab_mine: "My Submissions",
    not_joined: "Your team has not requested to join this tournament yet. Do it from your dashboard.", wait_approval: "Your request reached the coach and awaits approval ⏳",
    no_problems: "No problems yet.", col_problem: "Problem", col_lang: "Language", col_verdict: "Verdict",
    col_when: "Time", col_detail: "Details", col_team: "Team", col_status: "Status",
    col_actor: "Actor", col_action: "Event", col_details: "Details", col_name: "Name", col_email: "Email", col_role: "Role",
    ms: "ms", mb: "MB", solved_lbl: "solved",
    create_h: "New Tournament", lbl_title: "Tournament name", lbl_duration: "Duration (minutes)",
    lbl_freeze: "Freeze standings before the end (minutes)", lbl_penalty: "Penalty per wrong attempt (minutes)",
    create_btn: "Create Tournament", teams_h: "Teams & join requests", approved: "Approved", pending_l: "Pending",
    approve: "Approve", round_ctrl: "Round control", problems_h: "Problems", add_problem: "+ Upload problem",
    act_registration: "Open registration", act_frozen: "Freeze settings", act_running: "Start round", act_finished: "Finish tournament",
    status_changed: "Status updated", team_approved: "Team approved", confirm_finish: "Are you sure you want to finish the tournament?", no_teams: "No requests yet.",
    lbl_language: "Language", submit_code: "Submit solution", sending: "Sending...", code_ph: "Write your solution here",
    time_limit: "Time limit", memory_limit: "Memory limit", step_queue: "Queued", step_compile: "Compiling",
    step_run: "Running tests", step_result: "Result", sent_ok: "Solution submitted",
    sample_in: "Sample input", sample_out: "Sample output", need_team: "Create a team from your dashboard first.",
    staff_view: "Read-only view: only teams can submit", back_room: "← Back to room",
    up_h: "Upload a problem", lbl_code: "Code (A, B, C...)", lbl_pname: "Problem title", lbl_statement: "Statement",
    lbl_tl: "Time limit (ms)", lbl_ml: "Memory limit (MB)", lbl_tests: "Tests (JSON)",
    tests_hint: 'Example: [{"input":"2 3\\n","output":"6"}]', lbl_ref: "Reference solution (optional)", upload_btn: "Upload problem", uploaded: "Problem uploaded",
    tests_bad: "Tests must be valid JSON: an array of objects with input and output",
    live_feed: "Live submissions", alerts_h: "Security alerts", subs_h: "Submissions", pick_tour: "Choose a tournament",
    no_alerts: "No alerts 👌", no_data: "No data yet.", filter_ph: "Filter by event (e.g. submission)",
    change_role: "Change role", role_changed: "Role updated",
  },
};

// رسائل الباك (بالعربي) تتترجم للإنجليزي في الواجهة
const ERR_EN = {
  "غير مسجّل دخول": "Not signed in", "توكن غير صالح": "Invalid token",
  "مش مسموح لك بالعملية دي": "You are not allowed to do this",
  "بيانات ناقصة أو كلمة السر قصيرة": "Missing or invalid data (password: min 8 characters)",
  "الإيميل مستخدم قبل كده": "This email is already registered", "الإيميل أو كلمة السر غلط": "Wrong email or password",
  "الفريق ده مش بتاعك": "This team is not yours", "حالة غير صحيحة": "Invalid status", "الإعدادات مجمّدة": "Settings are frozen",
  "البطولة مش موجودة": "Not found", "الجولة لسه ما بدأتش": "The round has not started yet",
  "لغة أو كود غير صالح": "Invalid language or code", "مش مسموح بالإرسال دلوقتي": "Submissions are not allowed right now",
  "اسم الفريق قصير": "Team name is too short", "عندك فريق بالفعل": "You already have a team",
  "اسم الفريق مستخدم": "Team name is already taken", "دور غير صحيح": "Invalid role",
  "استنى لما إرسالاتك الحالية تخلص": "Wait for your current submissions to finish",
  "حصل خطأ": "Something went wrong",
};
const tr = (m) => (LANG === "en" && ERR_EN[m]) || m;

// t("key", {name:"..."}) ← النص بلغة الصفحة الحالية
function t(key, vars = {}) {
  let s = I18N[LANG][key] ?? I18N.ar[key] ?? key;
  for (const k in vars) s = s.replace("{" + k + "}", vars[k]);
  return s;
}
function setLang(l) { localStorage.setItem("lang", l); location.reload(); }

// تطبيق اللغة: الاتجاه + كل العناصر اللي عليها data-i18n أو data-i18n-ph (والعنوان)
function applyLang() {
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
}
applyLang();

/* ---------- تسميات النتائج والحالات ---------- */
const statusLabel = (s) => t("st_" + s);
const verdictLabel = (v) => t("v_" + v);
const V_CLASS = { accepted: "AC", wrong_answer: "WA", time_limit: "TLE", runtime_error: "RE", compile_error: "CE", pending: "PD" };
const verdictChip = (v) => `<span class="v ${V_CLASS[v] || "PD"}">${verdictLabel(v)}</span>`;
const chipClass = { running: "live", registration: "reg", finished: "done" };

/* ---------- الجلسة ---------- */
function getUser() { try { return JSON.parse(localStorage.getItem("user")); } catch { return null; } }
function saveSession(user, token) { localStorage.setItem("user", JSON.stringify(user)); localStorage.setItem("token", token); }
function logout() { localStorage.removeItem("user"); localStorage.removeItem("token"); location.href = rootPath() + "login.html"; }
// الصفحات اللي جوه فولدر محتاجة ../
function rootPath() { return /\/(tournaments|problems|admin)\//.test(location.pathname) ? "../" : ""; }

/* ---------- الاتصال بالباك ---------- */
async function api(path, method = "GET", body) {
  const token = localStorage.getItem("token");
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error(t("net_err")); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { logout(); throw new Error(t("relogin")); }
  if (!res.ok) throw new Error(tr(data.error) || t("generic_err"));
  return data;
}

/* ---------- حماية الصفحات (الحماية الحقيقية في الباك) ---------- */
function guardPage(roles) {
  const u = getUser();
  if (!u || !localStorage.getItem("token")) { location.href = rootPath() + "login.html"; return null; }
  if (roles && !roles.includes(u.role)) { location.href = rootPath() + "dashboard.html"; return null; }
  return u;
}

/* ---------- الشريط العلوي حسب الدور واللغة ---------- */
function buildNav() {
  const u = getUser(), r = rootPath();
  const links = [["nav_home", "index.html"], ["nav_tournaments", "tournaments.html"], ["nav_leaderboard", "leaderboard.html"]];
  if (u) links.push(["nav_dashboard", "dashboard.html"]);
  if (u && ["coach", "admin"].includes(u.role)) links.push(["nav_create", "tournaments/create.html"]);
  if (u && ["judge", "coach", "admin"].includes(u.role)) links.push(["nav_judge", "admin/judge.html"], ["nav_audit", "admin/audit.html"]);
  if (u && u.role === "admin") links.push(["nav_users", "admin/users.html"]);

  // الصفحة الحالية تتلوّن (حتى لو الرابط "/" بدل "/index.html")
  const here = location.pathname.endsWith("/") ? location.pathname + "index.html" : location.pathname;
  const cur = (h) => (here.endsWith("/" + h) ? ' aria-current="page"' : "");

  const header = document.createElement("header");
  header.className = "top";
  header.innerHTML = `
    <div class="wrap bar">
      <a class="logo" href="${r}index.html"><span class="logo-b"></span>HackArena</a>
      <nav>${links.map(([k, h]) => `<a href="${r}${h}"${cur(h)}>${t(k)}</a>`).join("")}</nav>
      <div class="who">
        ${u ? `<span class="role-tag">${t("role_" + u.role)}</span><span>${esc(u.name)}</span>
               <button class="btn ghost sm" id="logoutBtn">${t("nav_logout_short")}</button>`
            : `<a class="btn sm" href="${r}login.html">${t("nav_login")}</a>`}
        <button class="btn ghost sm" id="langBtn">${t("lang_other")}</button>
      </div>
    </div>`;
  document.body.prepend(header);
  $("langBtn").onclick = () => setLang(LANG === "ar" ? "en" : "ar");
  if ($("logoutBtn")) $("logoutBtn").onclick = logout;
}

/* ---------- أدوات مساعدة ---------- */
// esc: يمنع حقن HTML (XSS) لأي نص جاي من المستخدم
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg, type = "ok") {
  let box = $("toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
  const el = document.createElement("div");
  el.className = "toast" + (type === "bad" ? " bad" : "");
  el.textContent = msg; box.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}
function qs(name) { return new URLSearchParams(location.search).get(name); }
function fmtClock(sec) {
  sec = Math.floor(sec);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(Math.floor(sec / 3600))}:${p(Math.floor((sec % 3600) / 60))}:${p(sec % 60)}`;
}
function fmtDate(d) { return new Date(d).toLocaleString(LANG === "ar" ? "ar-EG" : "en-GB"); }

/* ---------- مكوّن الحلبة: مسارات الترتيب ببالونات ICPC ----------
   data = رد /api/leaderboard/:id. كل فريق = مسار، وكل مسألة محلولة = بالونة على المسار.
   بنعيد استخدام نفس عنصر المسار، فالمسارات بتتحرك لما الترتيب يتغيّر. */
function renderLanes(el, data, myTeamId) {
  const list = data.standings;
  if (!list.length) { el.style.height = "auto"; el.innerHTML = `<p class="dim">${t("lb_empty")}</p>`; return; }
  if (el.querySelector("p")) el.innerHTML = "";
  el.style.height = list.length * 64 + "px";
  const dur = data.tournament.duration_min || 1;
  const nowP = Math.min(100, (data.elapsed_min / dur) * 100);
  const keep = new Set();

  list.forEach((s, i) => {
    keep.add(String(s.team_id));
    let lane = el.querySelector(`.lane[data-t="${s.team_id}"]`);
    if (!lane) { lane = document.createElement("div"); lane.className = "lane"; lane.dataset.t = s.team_id; el.appendChild(lane); }
    lane.style.top = i * 64 + "px"; lane.style.height = "56px";
    lane.classList.toggle("mine", s.team_id === myTeamId);

    let balloons = "", misses = "";
    data.problems.forEach((p, k) => {
      const d = s.problems[p.id]; if (!d) return;
      const c = `var(${PAL[k % PAL.length]})`;
      if (d.solved) {
        const pos = Math.min(96, Math.max(4, (d.minute / dur) * 100));
        balloons += `<span class="balloon" style="--p:${pos};--c:${c}" title="${esc(p.code)} · ${d.minute}'">${esc(p.code)}${d.wrong ? `<sup>${d.wrong}</sup>` : ""}</span>`;
      } else {
        if (d.pending) balloons += `<span class="balloon pend" style="--p:${Math.min(96, Math.max(4, nowP))};--c:${c}">${esc(p.code)}</span>`;
        if (d.wrong) misses += `<span>${esc(p.code)}×${d.wrong}</span>`;
      }
    });
    lane.innerHTML = `
      <div class="lane-rank">${i + 1}</div>
      <div class="lane-who"><b>${esc(s.name)}</b><small><span>${s.solved} ✔</span><span>${s.penalty}'</span></small></div>
      <div class="lane-track"><div class="rail"><span class="now" style="--p:${nowP}"></span>${balloons}</div></div>
      <div class="lane-miss">${misses}</div>`;
  });
  el.querySelectorAll(".lane").forEach((l) => { if (!keep.has(l.dataset.t)) l.remove(); });
}
// دليل ألوان المسائل تحت الحلبة
function legendHtml(problems) {
  return problems.map((p, k) => `<span><i style="background:var(${PAL[k % PAL.length]})"></i>${esc(p.code)}</span>`).join("");
}

document.addEventListener("DOMContentLoaded", () => { buildNav(); applyLang(); });

/* خطوط التصميم: Reem Kufi للعناوين، Readex Pro للنص، JetBrains Mono للكود */
(function () {
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Readex+Pro:wght@300;400;600&family=Reem+Kufi:wght@500;700&display=swap";
  document.head.appendChild(l);
})();
const API_URL = "http://localhost:5000"; // غيّر البورت حسب الباك اند

async function login(email, password) {
  const res = await fetch(`${API_URL}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return res.json();
}