// Site Worker: Vercel-equivalent host redirects -> /api/* handlers (api.js) -> static assets.
import api from './api.js';
import { json } from './lib.js';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const rule = (env.REDIRECTS || {})[url.hostname];
    if (rule) {
      url.hostname = rule[0];
      return Response.redirect(url.toString(), rule[1] || 308);
    }
    if (url.pathname.startsWith('/api/')) {
      const route = Object.keys(api).find((p) => (p.endsWith('*') ? url.pathname.startsWith(p.slice(0, -1)) : url.pathname === p));
      if (route) {
        try {
          return await api[route](request, env, ctx);
        } catch (err) {
          console.error(route, err && err.stack ? err.stack : err);
          return json({ error: 'Server error' }, 500);
        }
      }
    }
    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!out.headers.has(k)) out.headers.set(k, v);
    if (url.protocol === 'https:' && !out.headers.has('Strict-Transport-Security')) out.headers.set('Strict-Transport-Security', 'max-age=31536000');
    return out;
  },
};
