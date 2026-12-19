# HackArena

منصة جامعية لإدارة بطولات البرمجة التنافسية (ICPC).

## التشغيل
1. ركّب: Node.js و PostgreSQL و Docker Desktop.
2. أنشئ داتابيز اسمها hackarena وشغّل `backend/schema.sql` عليها.
3. انسخ `backend/.env.example` باسم `backend/.env` وعدّل كلمة السر و JWT_SECRET.
4. في مجلد backend:
   npm install
   npm run seed
   npm run dev
5. نزّل صور Docker للتصحيح:
   docker pull gcc:13
   docker pull python:3.12-slim
6. افتح frontend/login.html بـ Live Server.

حسابات التجربة (كلمة السر Demo@1234):
admin@demo.com / coach@demo.com / judge@demo.com