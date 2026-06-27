import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import yaml from "js-yaml";
import { POKEMON_DATA, getSpriteUrl, getDisplayName, getType } from "@/lib/types";

const PROFILES_DIR = "/opt/data/profiles";

export async function GET() {
  try {
    const entries = await fs.readdir(PROFILES_DIR, { withFileTypes: true });
    const dirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);

    const agents = await Promise.all(
      dirs.map(async (name) => {
        const profileDir = path.join(PROFILES_DIR, name);
        let model = "unknown";
        let provider = "unknown";
        let soulExcerpt = "";
        let status = "offline";

        try {
          const configContent = await fs.readFile(path.join(profileDir, "config.yaml"), "utf-8");
          const config = yaml.load(configContent) as Record<string, any>;
          model = config?.model?.default || "unknown";
          provider = config?.model?.provider || "unknown";
        } catch {}

        try {
          const soul = await fs.readFile(path.join(profileDir, "SOUL.md"), "utf-8");
          soulExcerpt = soul.substring(0, 120) + (soul.length > 120 ? "..." : "");
        } catch {}

        // Check if gateway is running (gateway.lock file exists and has a pid)
        try {
          const lockContent = await fs.readFile(path.join(profileDir, "gateway.lock"), "utf-8");
          if (lockContent.trim()) status = "online";
        } catch {
          status = "offline";
        }

        return {
          name,
          displayName: getDisplayName(name),
          type: getType(name),
          model,
          provider,
          status,
          spriteUrl: getSpriteUrl(name),
          soulExcerpt,
        };
      })
    );

    return NextResponse.json(agents);
  } catch (error: any) {
    console.error("Error listing agents:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
