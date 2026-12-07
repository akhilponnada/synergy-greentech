// Shared helpers for site Workers.

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export const esc = (v, max = 2000) =>
  String(v ?? '').slice(0, max).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Single-line header-safe text (subject lines, names)
export const line = (v, max = 200) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

export const isEmail = (v) => /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,}$/i.test(String(v || ''));

// Requests must come from this site (browser forms / SPA fetches). Blocks cross-site abuse of proxies and forms.
export function sameSite(request) {
  const host = new URL(request.url).host;
  const origin = request.headers.get('origin') || request.headers.get('referer') || '';
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Workers Rate Limiting binding (configured per site in wrangler.jsonc as LIMIT_<NAME>).
export async function limited(env, binding, request, extra = '') {
  const rl = env[binding];
  if (!rl) return false;
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const { success } = await rl.limit({ key: ip + extra });
  return !success;
}

export async function readBody(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return await request.json();
  if (type.includes('form')) return Object.fromEntries(await request.formData());
  try { return await request.json(); } catch { return {}; }
}

// Cloudflare Email Sending (send_email binding "EMAIL", recipients locked in wrangler.jsonc).
export async function sendMail(env, { from, to, replyTo, subject, html, text }) {
  return env.EMAIL.send({ from, to, replyTo, subject, html, text });
}

// Reverse proxy that keeps an upstream API key server-side.
export async function proxy(request, env, { upstream, stripPrefix, setHeaders = {}, dropHeaders = [] }) {
  const url = new URL(request.url);
  const target = new URL(upstream + url.pathname.slice(stripPrefix.length) + url.search);
  const headers = new Headers(request.headers);
  for (const h of ['host', 'origin', 'referer', 'cookie', 'cf-connecting-ip', 'x-forwarded-for', 'x-real-ip', ...dropHeaders]) headers.delete(h);
  for (const [k, v] of Object.entries(setHeaders)) headers.set(k, v);
  const res = await fetch(target, { method: request.method, headers, body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body, redirect: 'manual' });
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'no-store');
  return out;
}
