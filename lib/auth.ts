import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, isValidToken } from "@/lib/auth-token";

export async function assertAuth() {
  const jar = await cookies();
  if (!(await isValidToken(jar.get(AUTH_COOKIE)?.value))) redirect("/login");
}