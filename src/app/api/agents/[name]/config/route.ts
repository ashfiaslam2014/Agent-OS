import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

const PROFILES_DIR = "/opt/data/profiles";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  const profileDir = path.join(PROFILES_DIR, name);

  try {
    let soul = "";
    let config = "";

    try {
      soul = await fs.readFile(path.join(profileDir, "SOUL.md"), "utf-8");
    } catch {
      soul = "# No SOUL.md found";
    }

    try {
      config = await fs.readFile(path.join(profileDir, "config.yaml"), "utf-8");
    } catch {
      config = "# No config.yaml found";
    }

    return NextResponse.json({ soul, config });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  const profileDir = path.join(PROFILES_DIR, name);
  const body = await req.json();

  try {
    if (body.soul !== undefined) {
      await fs.writeFile(path.join(profileDir, "SOUL.md"), body.soul, "utf-8");
    }
    if (body.config !== undefined) {
      await fs.writeFile(path.join(profileDir, "config.yaml"), body.config, "utf-8");
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
