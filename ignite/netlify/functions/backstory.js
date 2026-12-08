// Netlify Function: backstory
// POST /api/backstory  (redirected to /.netlify/functions/backstory by netlify.toml)
// Body: { task, category, primary, secondary, palette }
// Returns: { backstory: "<2–3 sentences>" }
// The Anthropic API key is read from the ANTHROPIC_API_KEY environment variable
// set in the Netlify dashboard — it stays server-side and never reaches the browser.

const clip = (v, n) => String(v == null ? '' : v).slice(0, n);

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: cors(), body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Use POST.' });
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return json(503, { error: 'Backstory is not configured yet (missing API key).' });
  }

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'Bad JSON.' }); }

  const task = clip(body.task, 300);
  const category = clip(body.category, 40);
  const primary = clip(body.primary, 40);
  const secondary = clip(body.secondary, 40);
  const palette = clip(body.palette, 80);
  if (!task) return json(400, { error: 'Missing task.' });

  const isEnv = /environment|concept|interior|habitat|vista|scene|room|world|planet|street|landscape/i
    .test(category + ' ' + task);
  const kind = isEnv ? 'place' : 'character';

  const system =
    `You are a concise, evocative creative-writing assistant for visual artists. ` +
    `Given an art brief, write a backstory of exactly 2 to 3 sentences for the ${kind} the artist is about to create. ` +
    `Weave the two inspiration words in naturally — evoke them, don't list them. ` +
    `Be vivid and specific: hint at mood, history, and personality so the writing sparks the artwork. ` +
    `Do not mention colors, palettes, the art task itself, or the words "backstory" or "inspiration". ` +
    `Output only the prose, no preamble.`;

  const user =
    `Art task: ${task}\n` +
    `Primary word: ${primary}\n` +
    `Secondary word: ${secondary}` +
    (palette ? `\nOverall mood: ${palette}` : '') +
    `\n\nWrite the ${kind}'s backstory (2 to 3 sentences).`;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5',
        max_tokens: 220,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      console.error('anthropic error', r.status, detail.slice(0, 300));
      return json(502, { error: 'Could not generate right now. Try again.' });
    }
    const data = await r.json();
    const text = (data.content || [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();
    if (!text) return json(502, { error: 'No text returned.' });
    return json(200, { backstory: text });
  } catch (e) {
    console.error('backstory error', e && e.message);
    return json(502, { error: 'Could not generate right now. Try again.' });
  }
};

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}
function json(statusCode, obj) {
  return { statusCode, headers: { 'Content-Type': 'application/json', ...cors() }, body: JSON.stringify(obj) };
}
