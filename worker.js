const endpoint = "/.netlify/functions/judge";
const responseHeaders = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
}

async function judge(request, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: responseHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return json({ error: "Authentication is not configured on the server." }, 503);
  }

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return json({ error: "Sign in to use AI judging." }, 401);

  try {
    const authResponse = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`
      }
    });
    if (!authResponse.ok) return json({ error: "Your session expired. Sign in again." }, 401);
  } catch {
    return json({ error: "Could not verify your account. Please try again." }, 502);
  }

  if (!env.ANTHROPIC_API_KEY) {
    return json({ error: "AI judging is not configured yet. Add ANTHROPIC_API_KEY to the Worker secrets." }, 503);
  }

  try {
    const body = await request.json();
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    if (!prompt || prompt.length > 60000) {
      return json({ error: "Missing or excessively long judging prompt." }, 400);
    }

    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: env.ANTHROPIC_MODEL || "claude-sonnet-4-5-20250929",
        max_tokens: 1800,
        system: "You are a strict but fair competitive debate adjudicator. Follow the requested output format exactly. Return valid JSON only, without markdown fences.",
        messages: [{ role: "user", content: prompt }]
      })
    });

    let data;
    try {
      data = await upstream.json();
    } catch {
      return json({ error: "The AI provider returned an unreadable response. Please try again." }, 502);
    }
    if (!upstream.ok) {
      const message = data && data.error && data.error.message
        ? data.error.message
        : "The AI provider returned an error.";
      return json({ error: message }, upstream.status >= 500 ? 502 : 400);
    }

    const raw = (data.content || []).filter(item => item.type === "text").map(item => item.text).join("\n").trim();
    const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    let result;
    try {
      result = JSON.parse(cleaned);
    } catch {
      return json({ error: "The AI returned an unreadable scorecard. Please try again." }, 502);
    }

    for (const key of ["matter", "manner", "method", "role"]) {
      const value = Number(result[key]);
      if (!Number.isFinite(value) || value < 1 || value > 10) {
        return json({ error: "The AI returned an invalid scorecard. Please try again." }, 502);
      }
      result[key] = value;
    }
    return json({ result });
  } catch {
    return json({ error: "Unexpected judging error. Please try again." }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === endpoint) return judge(request, env);
    return env.ASSETS.fetch(request);
  }
};

