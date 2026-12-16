// Daily limits on AI requests, shared by analyze-meal and workout-video.
//
// Before each AI request the function calls use_ai_credit() in the database
// as the signed-in user (see supabase/migrations/0006_ai_limits.sql). That
// counts the request and refuses once the account, or Pulse as a whole, has
// used up the day. If the check itself can't run, the request is refused, so
// a broken check never means unlimited spending.

export type Credit =
  | { allowed: true }
  | { allowed: false; reason: "signed_out" | "user_limit" | "total_limit" | "unavailable"; limit: number | null };

const refused = (reason: Exclude<Credit, { allowed: true }>["reason"], limit: number | null = null): Credit => ({
  allowed: false,
  reason,
  limit,
});

export async function useAiCredit(req: Request): Promise<Credit> {
  const authorization = req.headers.get("Authorization");
  if (!authorization) return refused("signed_out");

  const url = Deno.env.get("SUPABASE_URL");
  // supabase-js sends the project's publishable key with every call
  const apikey = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!url || !apikey) {
    console.error("AI limit check: missing SUPABASE_URL or apikey");
    return refused("unavailable");
  }

  let res: Response;
  try {
    res = await fetch(`${url}/rest/v1/rpc/use_ai_credit`, {
      method: "POST",
      headers: { apikey, Authorization: authorization, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.error("AI limit check failed", err);
    return refused("unavailable");
  }
  if (res.status === 401 || res.status === 403) return refused("signed_out");
  if (!res.ok) {
    // 404 here usually means 0006_ai_limits.sql hasn't been run yet
    console.error("AI limit check error", res.status, await res.text());
    return refused("unavailable");
  }

  let result: { allowed?: unknown; reason?: unknown; limit?: unknown };
  try {
    result = await res.json();
  } catch {
    return refused("unavailable");
  }
  if (result?.allowed === true) return { allowed: true };
  const limit = typeof result?.limit === "number" ? result.limit : null;
  if (result?.reason === "user_limit" || result?.reason === "total_limit" || result?.reason === "signed_out") {
    return refused(result.reason, limit);
  }
  return refused("unavailable");
}

/** The response for a refused request: a code the app explains in the user's language. */
export function creditRefusal(credit: Exclude<Credit, { allowed: true }>, headers: Record<string, string>): Response {
  const [status, code, error] =
    credit.reason === "user_limit"
      ? [429, "daily_limit", "You've used today's AI estimates. They reset tomorrow."]
      : credit.reason === "total_limit"
        ? [429, "busy_today", "Pulse has used up today's AI estimates. Try again tomorrow."]
        : credit.reason === "signed_out"
          ? [401, "signed_out", "Sign in to use AI estimates."]
          : [503, "limit_check", "AI estimates are unavailable right now. Try again in a moment."];
  return new Response(JSON.stringify({ code, error, limit: credit.limit }), {
    status: status as number,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
