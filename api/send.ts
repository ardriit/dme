import type { VercelRequest, VercelResponse } from '@vercel/node';
import nodemailer from 'nodemailer';

// Emails you her answers when she confirms the date.
// Needs GMAIL_USER and GMAIL_APP_PASSWORD (a Google app password) set in
// Vercel's environment variables; MAIL_TO is optional (defaults to GMAIL_USER).

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max) : '';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    console.error('send: GMAIL_USER or GMAIL_APP_PASSWORD is not set');
    return res.status(500).json({ ok: false, error: 'Email is not configured' });
  }

  const body = (typeof req.body === 'object' && req.body) || {};
  const name = clean(body.name, 40) || 'She';
  const date = clean(body.date, 20);
  const time = clean(body.time, 10);
  const food = clean(body.food, 60);
  const restaurant = clean(body.restaurant, 100);
  if (!date || !time || !food) {
    return res.status(400).json({ ok: false, error: 'Missing date, time or food' });
  }

  const text = [
    `${name} said YES!`,
    '',
    `Day: ${date}`,
    `Time: ${time}`,
    `Food: ${food}`,
    // Only when she typed one.
    ...(restaurant ? [`Restaurant: ${restaurant}`] : []),
  ].join('\n');

  try {
    const transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass },
    });
    await transport.sendMail({
      from: `"Date planner" <${user}>`,
      to: process.env.MAIL_TO || user,
      subject: `It's a date: ${date} at ${time}`,
      text,
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('send: SMTP failed', err);
    return res.status(502).json({ ok: false, error: 'Could not send email' });
  }
}
