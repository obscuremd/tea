import nodemailer from 'nodemailer';
import { config } from '../config';

export type SentMail = { to: string; subject: string; text: string };

/** Tests read sent mail from here instead of an inbox. */
export const outbox: SentMail[] = [];

const transport = config.mail.enabled
  ? nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: { user: config.mail.user, pass: config.mail.pass },
    })
  : null;

export async function sendMail(mail: SentMail & { html?: string }) {
  if (config.isTest || !transport) {
    outbox.push({ to: mail.to, subject: mail.subject, text: mail.text });
    if (!config.isTest) {
      // no SMTP configured: show the email in the API's terminal so local sign-up still works
      console.log(`\n✉️  (SMTP not set up) to ${mail.to}: ${mail.subject}\n${mail.text}\n`);
    }
    return;
  }
  await transport.sendMail({ from: config.mail.from, ...mail });
}

const SUBJECTS = {
  verify: 'Your Tea sign-up code',
  login: 'Your Tea sign-in code',
  reset: 'Reset your Tea password',
} as const;

export function codeEmail(to: string, code: string, purpose: keyof typeof SUBJECTS) {
  const lead =
    purpose === 'reset'
      ? 'Use this code to reset your password.'
      : purpose === 'login'
        ? 'Use this code to sign in.'
        : 'Welcome to Tea. Use this code to confirm your email.';
  const text = `${lead}\n\n${code}\n\nIt expires in 10 minutes. If you didn't ask for it, you can ignore this email.`;
  const html = `<!doctype html><html><body style="margin:0;background:#0f0f16;padding:32px 0;font-family:Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%"><tr><td align="center">
    <table role="presentation" width="420" style="background:#181925;border-radius:20px;padding:36px;color:#f2efea">
      <tr><td style="font-family:Georgia,serif;font-size:30px;letter-spacing:0.5px">tea</td></tr>
      <tr><td style="padding-top:20px;font-size:15px;line-height:22px;color:#b9b9cc">${lead}</td></tr>
      <tr><td style="padding:26px 0;font-size:34px;letter-spacing:10px;font-weight:600;color:#f2efea">${code}</td></tr>
      <tr><td style="height:2px;background:linear-gradient(90deg,#d64975,#4a53a9);border-radius:2px"></td></tr>
      <tr><td style="padding-top:20px;font-size:13px;line-height:20px;color:#8c8fae">It expires in 10 minutes. If you didn't ask for it, you can ignore this email.</td></tr>
    </table>
  </td></tr></table></body></html>`;
  return sendMail({ to, subject: SUBJECTS[purpose], text, html });
}
