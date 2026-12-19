import "dotenv/config";
import { Pool } from "pg";

// اتصال واحد مشترك (Pool) بقاعدة البيانات
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });