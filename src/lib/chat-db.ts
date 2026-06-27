import Database from "better-sqlite3";
import { promises as fs } from "fs";
import * as path from "path";

const DB_PATH = "/opt/data/agent-hub/chat-history.db";

export interface ChatSession {
  id: string;
  agent_name: string;
  title: string;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  agent_name: string;
  session_id: string;
  role: string;
  content: string;
  created_at: string;
}

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (db) return db;
  const dir = path.dirname(DB_PATH);
  try {
    fs.mkdir(dir, { recursive: true });
  } catch {
    // directory might already exist
  }
  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      agent_name TEXT NOT NULL,
      title TEXT NOT NULL,
      source TEXT DEFAULT 'web',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_name TEXT NOT NULL,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
    CREATE INDEX IF NOT EXISTS idx_messages_agent ON messages(agent_name);
    CREATE INDEX IF NOT EXISTS idx_sessions_agent ON sessions(agent_name);
  `);
  return db;
}

export function createSession(agentName: string, title: string, source: string): string {
  const id = crypto.randomUUID();
  getDb().prepare(
    "INSERT INTO sessions (id, agent_name, title, source) VALUES (?, ?, ?, ?)"
  ).run(id, agentName, title, source);
  return id;
}

export function getSessions(agentName: string): ChatSession[] {
  return getDb().prepare(
    "SELECT * FROM sessions WHERE agent_name = ? ORDER BY datetime(updated_at) DESC"
  ).all(agentName) as ChatSession[];
}

export function getSessionMessages(sessionId: string): ChatMessage[] {
  return getDb().prepare(
    "SELECT * FROM messages WHERE session_id = ? ORDER BY datetime(created_at) ASC"
  ).all(sessionId) as ChatMessage[];
}

export function addMessage(agentName: string, sessionId: string, role: string, content: string): void {
  getDb().prepare(
    "INSERT INTO messages (agent_name, session_id, role, content) VALUES (?, ?, ?, ?)"
  ).run(agentName, sessionId, role, content);
  getDb().prepare(
    "UPDATE sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(sessionId);
}

export function updateSessionTitle(sessionId: string, title: string): void {
  getDb().prepare(
    "UPDATE sessions SET title = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(title, sessionId);
}

export function importTelegramSession(
  agentName: string,
  sessionId: string,
  title: string,
  messages: { role: string; content: string; timestamp: number }[]
): void {
  const d = getDb();
  const insertSession = d.prepare(
    "INSERT OR IGNORE INTO sessions (id, agent_name, title, source) VALUES (?, ?, ?, 'telegram')"
  );
  const insertMessage = d.prepare(
    "INSERT INTO messages (agent_name, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)"
  );

  const tx = d.transaction(() => {
    insertSession.run(sessionId, agentName, title);
    for (const msg of messages) {
      insertMessage.run(agentName, sessionId, msg.role, msg.content, new Date(msg.timestamp * 1000).toISOString());
    }
  });
  tx();
}
