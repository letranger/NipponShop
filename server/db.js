// SQLite 連線:開檔、設定 pragma、首次自動建表。
import Database from 'better-sqlite3';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || join(__dirname, '..', 'data', 'nipponshop.db');

// 確保 data 目錄存在
mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');   // 較佳的併發讀寫
db.pragma('foreign_keys = ON');    // 開啟外鍵約束

// 套用結構(IF NOT EXISTS,可重複執行)
db.exec(readFileSync(join(__dirname, 'schema.sql'), 'utf8'));

export default db;
