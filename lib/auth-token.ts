export const AUTH_COOKIE = "gp_session";

const enc = new TextEncoder();

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    throw new Error("ตั้งค่า AUTH_SECRET (อย่างน้อย 16 ตัวอักษร) ใน environment");
  }
  return s;
}

async function hmacHex(key: string, message: string): Promise<string> {
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function sessionToken() {
  return hmacHex(secret(), "game-planner-session");
}

export async function isValidToken(token: string | undefined) {
  return !!token && safeEqual(token, await sessionToken());
}

export async function passwordMatches(input: string) {
  const password = process.env.APP_PASSWORD ?? "";
  if (!password) return false;
  const [a, b] = await Promise.all([hmacHex(secret(), input), hmacHex(secret(), password)]);
  return safeEqual(a, b);
}