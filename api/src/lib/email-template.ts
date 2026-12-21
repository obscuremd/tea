/**
 * Tea's email layout, in the website's "Rosé Noir" style: the indigo-night background, a card, the Tea
 * wordmark, a small uppercase eyebrow, a soft Fraunces title, Figtree text and rose as the one accent.
 *
 * Email apps are not browsers, so this is built the old-fashioned way on purpose: tables, inline styles
 * and solid colours. Apple Mail and iOS Mail load the real fonts; Gmail and Outlook fall back to Georgia
 * and Helvetica, which keep the same feel. Preview every email with `npm run email:preview`.
 *
 * The logo is a normal web image (EMAIL_LOGO_URL), never an attachment: attached images show up in many
 * inboxes as a file to download. Without a logo URL the header is the "tea" wordmark alone.
 */

/** Colours from web/src/styles.css */
const C = {
  night: '#0E0E15', // background
  card: '#171823',
  raised: '#222333', // secondary
  hairline: '#2A2B3C', // border
  ivory: '#F4F0EB', // foreground
  muted: '#8C8FAE', // muted-foreground
  faint: '#5F6280',
  rose: '#D64975',
  roseSoft: '#EE7FA0',
  indigo: '#4A53A9',
};
const SERIF = "'Fraunces', Georgia, 'Times New Roman', serif";
const SANS =
  "'Figtree', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
/** the soft, wonky Fraunces the website uses (only Apple Mail honours it) */
const SOFT = "font-variation-settings:'SOFT' 100,'WONK' 1;";
const FONTS =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght,SOFT,WONK@9..144,400,100,1&family=Figtree:wght@400;500;600&display=swap';

export type EmailContent = {
  /** the grey line inbox lists show next to the subject */
  preheader: string;
  /** small uppercase line above the title, e.g. "Sign in" */
  eyebrow: string;
  /** big serif title; \n starts a new line, as on the website ("Welcome\nback.") */
  title: string;
  intro: string;
  /** a one-time code, shown large and spaced out; one tap or click selects all of it */
  code?: string;
  /** small line under the code, e.g. when it expires */
  codeNote?: string;
  /** closing line under a hairline, e.g. "Didn't ask for this? Ignore it." */
  footnote: string;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Returns the HTML and plain-text versions of one email. */
export function renderEmail(c: EmailContent, { logoUrl }: { logoUrl?: string | null } = {}) {
  const title = c.title.split('\n').map(esc).join('<br>');
  const code = c.code
    ? `<tr><td style="padding-top:28px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td align="center" bgcolor="${C.raised}" class="code" style="background:${C.raised};border-radius:18px;padding:22px 8px 22px 20px;font-family:${SANS};font-size:36px;line-height:40px;font-weight:600;letter-spacing:12px;color:${C.ivory}"><span style="-webkit-user-select:all;user-select:all">${esc(c.code)}</span></td></tr>
        </table>
      </td></tr>
      ${c.codeNote ? `<tr><td align="center" style="padding-top:14px;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted}">${esc(c.codeNote)}</td></tr>` : ''}`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(c.title.replace(/\n/g, ' '))}</title>
<link rel="stylesheet" href="${FONTS}">
<style>
  :root { color-scheme: dark; supported-color-schemes: dark; }
  body { margin: 0; padding: 0; background: ${C.night}; -webkit-text-size-adjust: 100%; }
  a { color: ${C.roseSoft}; }
  @media (max-width: 520px) {
    .card { padding: 32px 24px !important; }
    .title { font-size: 34px !important; line-height: 38px !important; }
    .code { font-size: 30px !important; letter-spacing: 8px !important; padding-left: 16px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.night}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(c.preheader)}${'&nbsp;&zwnj;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.night}" style="background:${C.night}">
  <tr><td align="center" style="padding:40px 16px 48px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px">

      <tr><td style="padding:0 4px 28px">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          ${logoUrl ? `<td style="vertical-align:middle;padding-right:10px"><img src="${esc(logoUrl)}" width="44" height="22" alt="" style="display:block;border:0"></td>` : ''}
          <td style="vertical-align:middle;font-family:${SERIF};${SOFT}font-size:28px;line-height:30px;letter-spacing:0.3px;color:${C.ivory}">tea</td>
        </tr></table>
      </td></tr>

      <tr><td class="card" bgcolor="${C.card}" style="background:${C.card};border:1px solid #1F2030;border-radius:24px;padding:40px 36px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="font-family:${SANS};font-size:11px;line-height:16px;font-weight:500;letter-spacing:1.8px;text-transform:uppercase;color:${C.muted}">${esc(c.eyebrow)}</td></tr>
          <tr><td class="title" style="padding-top:12px;font-family:${SERIF};${SOFT}font-size:40px;line-height:44px;font-weight:400;color:${C.ivory}">${title}</td></tr>
          <tr><td style="padding-top:14px;font-family:${SANS};font-size:16px;line-height:24px;color:${C.muted}">${esc(c.intro)}</td></tr>
          ${code}
          <tr><td style="padding-top:32px">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr><td height="1" bgcolor="${C.hairline}" style="background:${C.hairline};font-size:0;line-height:0">&nbsp;</td></tr>
            </table>
          </td></tr>
          <tr><td style="padding-top:20px;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted}">${esc(c.footnote)}</td></tr>
        </table>
      </td></tr>

      <tr><td align="center" style="padding:28px 8px 0">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td width="48" height="3" bgcolor="${C.rose}" style="background:${C.rose};background-image:linear-gradient(90deg,${C.rose},${C.indigo});border-radius:3px;font-size:0;line-height:0">&nbsp;</td>
        </tr></table>
      </td></tr>
      <tr><td align="center" style="padding:16px 8px 0;font-family:${SERIF};${SOFT}font-size:17px;line-height:24px;color:${C.ivory}">What&rsquo;s the <span style="color:${C.roseSoft}">tea</span>?</td></tr>
      <tr><td align="center" style="padding:6px 8px 0;font-family:${SANS};font-size:12px;line-height:18px;color:${C.faint}">Your people, your interests, in one quiet place.</td></tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [
    c.eyebrow.toUpperCase(),
    '',
    c.title.replace(/\n/g, ' '),
    '',
    c.intro,
    ...(c.code ? ['', `    ${c.code}`, ...(c.codeNote ? ['', c.codeNote] : [])] : []),
    '',
    c.footnote,
    '',
    'Tea',
  ].join('\n');

  return { html, text };
}
