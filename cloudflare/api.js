// Port of api/contact.js (Vercel + nodemailer/Hostinger SMTP) -> Worker + Cloudflare Email Sending.
// Same fields, same recipient (CONTACT_EMAIL), reply-to = visitor. Fix: all fields are now HTML-escaped.
import { json, esc, line, isEmail, readBody, sameSite, limited, sendMail } from './lib.js';

export default {
  '/api/contact': async (request, env) => {
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    if (!sameSite(request)) return json({ error: 'Forbidden' }, 403);
    if (await limited(env, 'LIMIT_FORM', request)) return json({ error: 'Too many requests. Please try again in a minute.' }, 429);
    const { firstName, lastName, email, phone, company, service, capacity, message } = await readBody(request);
    if (!firstName || !lastName || !email || !company || !message) return json({ error: 'Please fill in all required fields.' }, 400);
    if (!isEmail(email)) return json({ error: 'Please enter a valid email address.' }, 400);
    const r = (k, v, bold) => `<tr><td style="padding: 8px 0; color: #64748b; font-size: 13px; width: 140px;">${k}</td><td style="padding: 8px 0;${bold ? ' font-weight: 600;' : ''}">${v}</td></tr>`;
    const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
      <div style="background: #10b981; padding: 24px 32px; border-radius: 12px 12px 0 0;"><h1 style="color: white; margin: 0; font-size: 20px;">New Inquiry — Synergy Greentech</h1></div>
      <div style="padding: 32px; background: #ffffff; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <table style="width: 100%; border-collapse: collapse;">
          ${r('Name', `${esc(firstName, 100)} ${esc(lastName, 100)}`, true)}
          ${r('Email', `<a href="mailto:${esc(email, 254)}" style="color: #10b981;">${esc(email, 254)}</a>`)}
          ${phone ? r('Phone', esc(phone, 40)) : ''}
          ${r('Company', esc(company, 200), true)}
          ${r('Service', esc(service, 200))}
          ${capacity ? r('Est. capacity', esc(capacity, 100)) : ''}
        </table>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="color: #64748b; font-size: 13px; margin-bottom: 4px;">Message</p>
        <p style="white-space: pre-wrap; line-height: 1.6;">${esc(message, 5000)}</p>
      </div>
    </div>`;
    try {
      await sendMail(env, {
        from: { name: 'Synergy Greentech Website', email: 'noreply@synergygreentech.in' },
        to: String(env.CONTACT_EMAIL || '').trim(),
        replyTo: line(email, 254),
        subject: `New inquiry from ${line(firstName, 60)} ${line(lastName, 60)} — ${line(company, 80)}`,
        html,
      });
      return json({ success: true });
    } catch (err) {
      console.error('Email send failed:', err && (err.code || err.message));
      return json({ error: 'Failed to send your message. Please try again or email us directly.' }, 500);
    }
  },
};
