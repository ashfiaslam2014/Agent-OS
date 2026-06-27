import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import { createSession, addMessage } from "@/lib/chat-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  const body = await req.json();
  const message = body?.message;
  const existingSessionId = body?.session_id as string | undefined;

  if (!message || typeof message !== "string") {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let fullOutput = "";
      let buffer = "";
      let inResponseBox = false;
      let responseStarted = false;
      let chatSessionId = existingSessionId || null;

      const sendContent = (content: string) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
      };

      sendContent("");

      const child = spawn("docker", [
        "exec",
        "hermes",
        "hermes",
        "chat",
        "-q",
        message,
        "-p",
        name,
      ], {
        env: { ...process.env },
        cwd: "/opt/data",
      });

      const processLine = (line: string) => {
        if (!responseStarted && !line.trim()) return;

        if (line.includes("╭─")) {
          inResponseBox = true;
          responseStarted = true;
          return;
        }

        if (line.includes("╰──")) {
          inResponseBox = false;
          return;
        }

        if (inResponseBox) {
          const content = line.replace(/^\s{4}/, "").replace(/\r$/, "");
          if (content.trim()) {
            sendContent(content + "\n");
          }
        }
      };

      child.stdout.on("data", (data: Buffer) => {
        const text = data.toString();
        buffer += text;
        fullOutput += text;

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          processLine(line);
        }
      });

      child.stderr.on("data", (data: Buffer) => {
        console.error(`[hermes stderr] ${data.toString()}`);
      });

      child.on("close", (code) => {
        if (buffer.trim()) {
          processLine(buffer);
        }

        // Extract the actual response text from fullOutput
        let responseText = "";
        const outputLines = fullOutput.split("\n");
        let inBox = false;
        for (const line of outputLines) {
          if (line.includes("╭─")) {
            inBox = true;
            continue;
          }
          if (line.includes("╰──")) {
            inBox = false;
            continue;
          }
          if (inBox) {
            const content = line.replace(/^\s{4}/, "").replace(/\r$/, "");
            if (content.trim()) {
              responseText += content + "\n";
            }
          }
        }

        // Save to chat history DB
        try {
          if (!chatSessionId) {
            const title = message.length > 50 ? message.substring(0, 50) + "..." : message;
            chatSessionId = createSession(name, title, "web");
          }
          addMessage(name, chatSessionId, "user", message);
          addMessage(name, chatSessionId, "assistant", responseText.trim() || fullOutput.trim());
        } catch (e) {
          console.error("[chat-db] Failed to save messages:", e);
        }

        if (code !== 0 && !fullOutput) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: `Process exited with code ${code}` })}\n\n`)
          );
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ sessionId: chatSessionId, done: true })}\n\n`)
        );
        controller.close();
      });

      child.on("error", (err) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ error: err.message })}\n\n`)
        );
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
