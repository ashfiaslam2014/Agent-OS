import { NextResponse } from "next/server";
import { getAuthConfig } from "@/lib/auth";

export async function GET() {
  const config = await getAuthConfig();
  return NextResponse.json({ needsSetup: config === null });
}
