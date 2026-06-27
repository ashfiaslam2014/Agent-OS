import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import { promises as fs } from "fs";
import path from "path";

const PROFILES_DIR = "/opt/data/profiles";

export async function POST(req: NextRequest): Promise<Response> {
  const body = await req.json();
  const { name, soul, pokemonType } = body;

  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "Agent name is required" }, { status: 400 });
  }

  // Validate name (alphanumeric + dash)
  if (!/^[a-z0-9-]+$/i.test(name)) {
    return NextResponse.json({ error: "Name must be alphanumeric (dashes allowed)" }, { status: 400 });
  }

  const profileDir = path.join(PROFILES_DIR, name);

  // Check if already exists
  try {
    await fs.access(profileDir);
    return NextResponse.json({ error: `Profile '${name}' already exists` }, { status: 409 });
  } catch {}

  return new Promise<Response>((resolve) => {
    // Create profile via docker exec
    const child = spawn("docker", [
      "exec",
      "hermes",
      "hermes",
      "profile",
      "create",
      name,
    ], {
      env: { ...process.env },
      cwd: "/opt/data",
    });

    let stderr = "";
    let stdout = "";

    child.stdout.on("data", (data: Buffer) => {
      stdout += data.toString();
    });

    child.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
    });

    child.on("close", async (code) => {
      if (code !== 0) {
        resolve(NextResponse.json({ error: `Profile creation failed: ${stderr || stdout}` }, { status: 500 }));
        return;
      }

      // Write SOUL.md if provided
      if (soul && typeof soul === "string") {
        try {
          await fs.writeFile(path.join(profileDir, "SOUL.md"), soul, "utf-8");
        } catch (e: any) {
          resolve(NextResponse.json({ error: `Profile created but SOUL.md write failed: ${e.message}` }, { status: 500 }));
          return;
        }
      }

      resolve(NextResponse.json({ success: true, name, message: `Profile '${name}' created successfully` }));
    });

    child.on("error", (err) => {
      resolve(NextResponse.json({ error: err.message }, { status: 500 }));
    });
  });
}
