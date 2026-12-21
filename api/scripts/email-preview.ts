/**
 * Look at Tea's emails without sending any, or send yourself one to check the email settings work.
 *
 *   npm run email:preview                          # writes .email-previews/*.html: open them in a browser
 *   npm run email:preview -- --send=you@gmail.com  # also sends one test email with SMTP_* from .env
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderEmail } from '../src/lib/email-template';
import { checkMail, codeEmailContent, sendMail, type CodePurpose } from '../src/lib/mail';
import { config } from '../src/config';

const dir = fileURLToPath(new URL('../.email-previews/', import.meta.url));
mkdirSync(dir, { recursive: true });
const logoUrl = config.mail.logoUrl;

for (const purpose of ['verify', 'login', 'reset'] satisfies CodePurpose[]) {
  const { subject, content } = codeEmailContent('482913', purpose);
  const { html, text } = renderEmail(content, { logoUrl });
  writeFileSync(`${dir}${purpose}.html`, html);
  writeFileSync(`${dir}${purpose}.txt`, `Subject: ${subject}\n\n${text}\n`);
}
console.log(`Previews written to ${dir} (verify, login, reset: .html and the plain-text .txt)`);
if (!logoUrl)
  console.log(
    'No EMAIL_LOGO_URL set, so the emails show the "tea" wordmark without the logo (npm run email:logo).'
  );

const to = process.argv.find((a) => a.startsWith('--send='))?.split('=')[1];
if (to) {
  if (!config.mail.enabled) {
    console.log('Not sending: SMTP_HOST, SMTP_USER and SMTP_PASS are not all set in api/.env.');
    process.exit(1);
  }
  const problem = await checkMail();
  if (problem) {
    console.log(`Not sending: ${problem}.`);
    process.exit(1);
  }
  await sendMail({
    to,
    subject: 'Tea test email',
    ...renderEmail(
      {
        preheader: 'Tea can send email. Codes will arrive looking like this.',
        eyebrow: 'Test email',
        title: 'It works.',
        intro:
          'Tea can send email from this address. Sign-up, sign-in and password codes will look like this.',
        code: '123456',
        codeNote: 'A sample code. It doesn’t sign anyone in.',
        footnote: 'Sent by npm run email:preview.',
      },
      { logoUrl }
    ),
  });
  console.log(`Test email sent to ${to}. If it isn't in the inbox, look in Spam.`);
}
