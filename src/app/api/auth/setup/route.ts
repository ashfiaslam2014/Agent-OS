import { NextResponse, type NextRequest } from "next/server";
import { hashPassword, saveAuthConfig, getAuthConfig, createSessionToken, verifyPassword, COOKIE_NAME, SESSION_MAX_AGE } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, password } = body;

    if (!username || typeof username !== "string") {
      return NextResponse.json({ error: "Username is required" }, { status: 400 });
    }
    if (!password || typeof password !== "string") {
      return NextResponse.json({ error: "Password is required" }, { status: 400 });
    }

    const existing = await getAuthConfig();
    if (existing) {
      return NextResponse.json({ error: "Superuser already exists" }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    await saveAuthConfig(username, passwordHash);

    const token = createSessionToken(username);
    const response = NextResponse.json({ success: true });
    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_MAX_AGE,
      path: "/",
    });

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Setup failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
