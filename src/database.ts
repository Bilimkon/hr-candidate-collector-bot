import { Database } from "bun:sqlite";
import { join } from "path";
import { mkdirSync, existsSync } from "fs";

// Ensure data directory exists
const dataDir = join(process.cwd(), "data");
if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
}

const db = new Database(join(dataDir, "candidates.db"));

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS candidates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id TEXT UNIQUE NOT NULL,
    telegram_username TEXT,
    position TEXT,
    full_name TEXT,
    phone TEXT,
    address TEXT,
    birth_date TEXT,
    education TEXT,
    work_experience TEXT,
    marital_status TEXT,
    family_voice_file_id TEXT,
    russian_level TEXT,
    english_level TEXT,
    intro_video_file_id TEXT,
    reference_consent TEXT,
    reference_contact TEXT,
    work_duration TEXT,
    overtime_willing TEXT,
    health_issues TEXT,
    why_late TEXT,
    why_steal TEXT,
    why_performance_diff TEXT,
    previous_salary TEXT,
    expected_salary TEXT,
    courses TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id TEXT UNIQUE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

export interface Candidate {
  id?: number;
  telegram_id: string;
  telegram_username?: string;
  position?: string;
  full_name?: string;
  phone?: string;
  address?: string;
  birth_date?: string;
  education?: string;
  work_experience?: string;
  marital_status?: string;
  family_voice_file_id?: string;
  russian_level?: string;
  english_level?: string;
  intro_video_file_id?: string;
  reference_consent?: string;
  reference_contact?: string;
  work_duration?: string;
  overtime_willing?: string;
  health_issues?: string;
  why_late?: string;
  why_steal?: string;
  why_performance_diff?: string;
  previous_salary?: string;
  expected_salary?: string;
  courses?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
}

// Database functions
export function createOrUpdateCandidate(candidate: Partial<Candidate>): void {
  const existing = db
    .query("SELECT * FROM candidates WHERE telegram_id = ?")
    .get(candidate.telegram_id) as Candidate | null;

  if (existing) {
    const fields = Object.keys(candidate)
      .filter((k) => k !== "telegram_id" && k !== "id")
      .map((k) => `${k} = $${k}`)
      .join(", ");

    if (fields) {
      const params: Record<string, unknown> = { $telegram_id: candidate.telegram_id };
      Object.entries(candidate).forEach(([key, value]) => {
        if (key !== "telegram_id" && key !== "id") {
          params[`$${key}`] = value;
        }
      });
      db.query(
        `UPDATE candidates SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE telegram_id = $telegram_id`
      ).run(params);
    }
  } else {
    const keys = Object.keys(candidate);
    const placeholders = keys.map((k) => `$${k}`).join(", ");
    const params: Record<string, unknown> = {};
    Object.entries(candidate).forEach(([key, value]) => {
      params[`$${key}`] = value;
    });
    db.query(
      `INSERT INTO candidates (${keys.join(", ")}) VALUES (${placeholders})`
    ).run(params);
  }
}

export function getCandidate(telegramId: string): Candidate | undefined {
  return db
    .query("SELECT * FROM candidates WHERE telegram_id = ?")
    .get(telegramId) as Candidate | undefined;
}

export function getAllCandidates(): Candidate[] {
  return db
    .query("SELECT * FROM candidates ORDER BY created_at DESC")
    .all() as Candidate[];
}

export function getCandidateById(id: number): Candidate | undefined {
  return db
    .query("SELECT * FROM candidates WHERE id = ?")
    .get(id) as Candidate | undefined;
}

export function updateCandidateStatus(id: number, status: string): void {
  db.query(
    "UPDATE candidates SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(status, id);
}

export function isAdmin(telegramId: string): boolean {
  const admin = db
    .query("SELECT * FROM admins WHERE telegram_id = ?")
    .get(telegramId);
  return !!admin;
}

export function addAdmin(telegramId: string): void {
  db.query(
    "INSERT OR IGNORE INTO admins (telegram_id) VALUES (?)"
  ).run(telegramId);
}

export function deleteCandidate(id: number): void {
  db.query("DELETE FROM candidates WHERE id = ?").run(id);
}

export default db;
