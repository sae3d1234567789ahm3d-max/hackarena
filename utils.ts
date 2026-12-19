import { Router } from "express";

// أي بارامتر في الرابط لازم يكون رقم، وإلا نرجّع "غير موجود" بدل ما قاعدة البيانات تعمل خطأ
export function numericParams(r: Router, ...names: string[]) {
  for (const n of names) {
    r.param(n, (_req, res, next, v) =>
      /^\d+$/.test(v) ? next() : res.status(404).json({ error: "البطولة مش موجودة" })
    );
  }
}