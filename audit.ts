import { pool } from "./db";

// بيسجّل أي حدث: مين عمله (أو null للنظام)، إيه هو، وتفاصيله
export async function audit(actorId: number | null, action: string, details: object = {}) {
  await pool.query(
    "INSERT INTO audit_logs (actor_id, action, details) VALUES ($1,$2,$3)",
    [actorId, action, JSON.stringify(details)]
  );
}