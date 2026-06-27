import { NextResponse, type NextRequest } from "next/server";
import { getSessionMessages } from "@/lib/chat-db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string; id: string }> }
) {
  const { id } = await params;
  try {
    const messages = getSessionMessages(id);
    return NextResponse.json(messages);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch messages";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
