import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE, isValidToken } from "@/lib/auth-token";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/login") return NextResponse.next();
  if (await isValidToken(request.cookies.get(AUTH_COOKIE)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

// ข้ามไฟล์สาธารณะ: manifest ต้องโหลดได้โดยไม่มีคุกกี้ ไม่งั้นติดตั้งแอปไม่ได้
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/|api/cron/|api/integrations/discord/activity|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)",
  ],
};