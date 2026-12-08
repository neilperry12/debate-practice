const corsHeaders = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: corsHeaders, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers: corsHeaders, body: JSON.stringify({ error: 'Method not allowed' }) };
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return { statusCode: 503, headers: corsHeaders, body: JSON.stringify({ error: 'Authentication is not configured on the server.' }) };
  const authHeader = event.headers.authorization || event.headers.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return { statusCode: 401, headers: corsHeaders, body: JSON.stringify({ error: 'Sign in to use AI judging.' }) };
  const authCheck = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
  if (!authCheck.ok) return { statusCode: 401, headers: corsHeaders, body: JSON.stringify({ error: 'Your session expired. Sign in again.' }) };
  if (!process.env.ANTHROPIC_API_KEY) return { statusCode: 503, headers: corsHeaders, body: JSON.stringify({ error: 'AI judging is not configured yet. Add ANTHROPIC_API_KEY in Netlify environment variables.' }) };

  try {
    const body = JSON.parse(event.body || '{}');
    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    if (!prompt || prompt.length > 60000) return { statusCode: 400, headers: corsHeaders, body: JSON.stringify({ error: 'Missing or excessively long judging prompt.' }) };

    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5-20250929',
        max_tokens: 1800,
        system: 'You are a strict but fair competitive debate adjudicator. Follow the requested output format exactly. Return valid JSON only, without markdown fences.',
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      const message = data && data.error && data.error.message ? data.error.message : 'The AI provider returned an error.';
      return { statusCode: upstream.status >= 500 ? 502 : 400, headers: corsHeaders, body: JSON.stringify({ error: message }) };
    }
    const raw = (data.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n').trim();
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    let result;
    try { result = JSON.parse(cleaned); }
    catch { return { statusCode: 502, headers: corsHeaders, body: JSON.stringify({ error: 'The AI returned an unreadable scorecard. Please try again.' }) }; }

    const dimensions = ['matter', 'manner', 'method', 'role'];
    for (const key of dimensions) {
      const value = Number(result[key]);
      if (!Number.isFinite(value) || value < 1 || value > 10) return { statusCode: 502, headers: corsHeaders, body: JSON.stringify({ error: 'The AI returned an invalid scorecard. Please try again.' }) };
      result[key] = value;
    }
    return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ result }) };
  } catch (error) {
    return { statusCode: 500, headers: corsHeaders, body: JSON.stringify({ error: 'Unexpected judging error. Please try again.' }) };
  }
};
