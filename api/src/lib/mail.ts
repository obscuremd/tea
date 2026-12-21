import nodemailer from 'nodemailer';
import { config } from '../config';
import { renderEmail, type EmailContent } from './email-template';
import { HttpError } from './errors';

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

/** Shows an email in the API's terminal, so codes still work locally when nothing can be sent. */
const printToTerminal = (mail: SentMail, why: string) =>
  console.log(`\n✉️  (${why}) to ${mail.to}: ${mail.subject}\n${mail.text}\n`);

/** Short reason for a failed send, e.g. Gmail turning down SMTP_USER / SMTP_PASS. */
export const mailError = (err: unknown) => {
  const e = err as { code?: string; response?: string; message?: string };
  if (e?.code === 'EAUTH') return 'the email server turned down SMTP_USER / SMTP_PASS';
  return (e?.response ?? e?.message ?? String(err)).split('\n')[0]!;
};

export async function sendMail(mail: SentMail & { html?: string }) {
  if (config.isTest || !transport) {
    outbox.push({ to: mail.to, subject: mail.subject, text: mail.text });
    if (!config.isTest) printToTerminal(mail, 'SMTP not set up');
    return;
  }
  try {
    await transport.sendMail({ from: config.mail.from, ...mail });
  } catch (err) {
    if (config.isProduction) {
      console.error(`Email to ${mail.to} failed: ${mailError(err)}`);
      throw new HttpError(
        503,
        "We couldn't send the email just now. Please try again in a minute.",
        'mail_failed'
      );
    }
    // while developing, a broken email login shouldn't stop you signing in
    printToTerminal(mail, `not sent: ${mailError(err)}`);
  }
}

/** Logs in to the email server without sending anything; null when it works, else the reason. */
export async function checkMail(): Promise<string | null> {
  if (!transport) return null;
  try {
    await transport.verify();
    return null;
  } catch (err) {
    return mailError(err);
  }
}

/** The words of each code email; the look comes from email-template.ts. */
const CODE_EMAILS = {
  verify: {
    subject: 'Your Tea sign-up code',
    eyebrow: 'Confirm your email',
    title: 'Welcome\nto Tea.',
    intro: 'Pull up a chair. Enter this code in Tea to finish signing up.',
    footnote: 'Didn’t sign up for Tea? You can ignore this email.',
  },
  login: {
    subject: 'Your Tea sign-in code',
    eyebrow: 'Sign in',
    title: 'Welcome\nback.',
    intro: 'Here is your sign-in code. It works once.',
    footnote: 'Wasn’t you? You can ignore this email. Nobody gets in without the code.',
  },
  reset: {
    subject: 'Reset your Tea password',
    eyebrow: 'Password reset',
    title: 'Let’s get you\nback in.',
    intro: 'Enter this code in Tea, then choose a new password.',
    footnote: 'Didn’t ask to reset it? You can ignore this email. Your password stays the same.',
  },
} as const;

export type CodePurpose = keyof typeof CODE_EMAILS;

/** Subject and content of a code email (also used by `npm run email:preview`). */
export function codeEmailContent(code: string, purpose: CodePurpose) {
  const { subject, ...words } = CODE_EMAILS[purpose];
  return {
    subject,
    content: {
      ...words,
      preheader: `Your code is ${code}. It expires in 10 minutes.`,
      code,
      codeNote: 'It expires in 10 minutes.',
    } satisfies EmailContent,
  };
}

export function codeEmail(to: string, code: string, purpose: CodePurpose) {
  const { subject, content } = codeEmailContent(code, purpose);
  return sendMail({ to, subject, ...renderEmail(content, { logoUrl: config.mail.logoUrl }) });
}
