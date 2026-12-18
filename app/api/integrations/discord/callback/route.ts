import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { AUTH_COOKIE, isValidToken } from "@/lib/auth-token";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const appToken = request.cookies.get(AUTH_COOKIE)?.value;
  if (!(await isValidToken(appToken))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const expectedState = request.cookies.get("gp_discord_oauth_state")?.value;

  const clearState = (response: NextResponse) => {
    response.cookies.delete("gp_discord_oauth_state");
    return response;
  };

  if (params.has("error") || !code || !state || !expectedState || state !== expectedState) {
    return clearState(NextResponse.redirect(new URL("/settings?discord=oauth_error", request.url)));
  }

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri = process.env.DISCORD_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    return clearState(NextResponse.redirect(new URL("/settings?discord=config_error", request.url)));
  }

  try {
    const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) throw new Error("Discord token exchange failed");

    const tokenData = (await tokenResponse.json()) as { access_token?: string };
    if (!tokenData.access_token) throw new Error("Discord access token missing");

    const userResponse = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: "no-store",
    });
    if (!userResponse.ok) throw new Error("Discord identity lookup failed");

    const discordUser = (await userResponse.json()) as { id?: string; username?: string; global_name?: string | null };
    if (!discordUser.id || !discordUser.username) throw new Error("Discord identity is incomplete");

    const { error } = await supabase.from("discord_connections").upsert({
      discord_user_id: discordUser.id,
      discord_username: discordUser.global_name || discordUser.username,
      guild_id: process.env.DISCORD_GUILD_ID || null,
      linked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "discord_user_id" });

    if (error) throw error;
    return clearState(NextResponse.redirect(new URL("/settings?discord=connected", request.url)));
  } catch (error) {
    console.error("[DISCORD_OAUTH_CALLBACK_FAILED]", error);
    return clearState(NextResponse.redirect(new URL("/settings?discord=oauth_error", request.url)));
  }
}
