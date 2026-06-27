import { NextResponse, type NextRequest } from "next/server";
import { promises as fs } from "fs";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Database = require("better-sqlite3");
import { importTelegramSession } from "@/lib/chat-db";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  const stateDbPath = `/opt/data/profiles/${name}/state.db`;

  try {
    await fs.access(stateDbPath);
  } catch {
    return NextResponse.json(
      { error: "No state.db found for this agent" },
      { status: 404 }
    );
  }

  try {
    // Use better-sqlite3 to read from the Hermes state DB
    const stateDb = new Database(stateDbPath, { readonly: true });

    const sessions = stateDb
      .prepare(
        "SELECT id, title, started_at, message_count FROM sessions WHERE message_count > 0 AND title IS NOT NULL ORDER BY started_at DESC"
      )
      .all() as { id: string; title: string; started_at: number; message_count: number }[];

    let imported = 0;

    for (const session of sessions) {
      const messages = stateDb
        .prepare(
          "SELECT role, content, timestamp FROM messages WHERE session_id = ? AND content IS NOT NULL ORDER BY timestamp ASC"
        )
        .all(session.id) as { role: string; content: string; timestamp: number }[];

      const filtered = messages.filter(
        (m) => (m.role === "user" || m.role === "assistant") && m.content
      );

      if (filtered.length === 0) continue;

      importTelegramSession(name, session.id, session.title, filtered);
      imported++;
    }

    stateDb.close();

    return NextResponse.json({ imported });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Import failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
