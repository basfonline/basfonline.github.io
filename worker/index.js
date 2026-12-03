// Believers Assembly of South Florida: the website's small server-side piece.
//
// Cloudflare serves every page, picture and video straight from the dist/ folder.
// This code only runs for /api/contact, when someone presses "Send message" on
// the Contact page. It emails the message to the church inbox (TO_ADDRESS in
// wrangler.jsonc) with the visitor's address as the reply-to, so you can just
// press Reply in Gmail.

const MAX = { name: 100, email: 200, topic: 80, message: 5000 };
const TOPICS = ['Planning a visit', 'Questions about the gospel', 'Prayer request', 'Ladies’ Prayer Zoom link', 'Youth meetings', 'Something else'];

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const oneLine = v => v.replace(/[\r\n]+/g, ' ');

export async function handleContact(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Send the form with POST.' }, 405);

  let data;
  try { data = await request.json(); } catch { return json({ ok: false, error: 'The form data could not be read. Refresh the page and try again.' }, 400); }

  // Spam traps: a hidden field people never see, and forms sent faster than a person could type.
  if (clean(data.company, 200)) return json({ ok: true });
  if (Number.isFinite(Number(data.t)) && Date.now() - Number(data.t) < 3000) return json({ ok: true });

  const name = oneLine(clean(data.name, MAX.name));
  const email = oneLine(clean(data.email, MAX.email));
  const topic = TOPICS.includes(data.topic) ? data.topic : 'Something else';
  const message = clean(data.message, MAX.message);

  if (!name || !email || !message) return json({ ok: false, error: 'Add your name, your email and a message, then send again.' }, 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: 'That email address doesn’t look right. Check it and send again.' }, 400);

  const text = [
    `New message from the website contact form`,
    ``,
    `Name:  ${name}`,
    `Email: ${email}`,
    `About: ${topic}`,
    ``,
    message,
    ``,
    `---`,
    `Reply to this email to answer ${name} directly.`,
  ].join('\n');

  if (!env.EMAIL) return json({ ok: false, error: 'mail-not-set-up' }, 503);

  try {
    await env.EMAIL.send({
      to: env.TO_ADDRESS,
      from: { email: env.FROM_ADDRESS, name: 'Believers Assembly website' },
      replyTo: { email, name },
      subject: `${topic}: ${name} (website)`,
      text,
    });
  } catch (err) {
    console.error('Contact form email failed', err && (err.code || ''), err && err.message);
    return json({ ok: false, error: 'mail-failed' }, 502);
  }
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') return handleContact(request, env);
    return env.ASSETS.fetch(request);
  },
};
