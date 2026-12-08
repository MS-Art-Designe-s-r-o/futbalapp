export interface RegistrationMessageEmailInput {
  parentName?: string;
  childName?: string;
  body: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** E-mail klubu rodičovi k registrácii — voľný text v klubovej šablóne; odpovede idú na info@fkknv.sk. */
export function buildRegistrationMessageEmail(input: RegistrationMessageEmailInput): string {
  const body = esc(input.body.trim())
    .split(/\r?\n\r?\n/)
    .map((p) => `<p style="margin:0 0 12px 0;">${p.replace(/\r?\n/g, '<br>')}</p>`)
    .join('');
  const child = input.childName?.trim()
    ? `<tr><td style="padding:0 32px 16px 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-left:4px solid #c8f567;background:#f4f7ec;padding:10px 14px;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1a1a1a;">Registrácia hráča: <b>${esc(input.childName.trim())}</b></td></tr></table></td></tr>`
    : '';
  return `<!doctype html>
<html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef0f3;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef0f3;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:8px;">
<tr><td style="background:#111418;padding:24px 32px;border-bottom:4px solid #ed1744;border-radius:8px 8px 0 0;font-family:Arial,Helvetica,sans-serif;">
<div style="font-size:12px;letter-spacing:2px;color:#c8f567;text-transform:uppercase;">Futbalový klub</div>
<div style="font-size:22px;font-weight:bold;color:#ffffff;padding-top:4px;">FK Košická Nová Ves</div></td></tr>
<tr><td style="padding:28px 32px 12px 32px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#1a1a1a;">${body}</td></tr>
${child}
<tr><td style="padding:0 32px 28px 32px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#444444;">
<p style="margin:0;">Na túto správu môžete jednoducho odpovedať, alebo nám písať na <a href="mailto:info@fkknv.sk" style="color:#ed1744;">info@fkknv.sk</a>.</p></td></tr>
<tr><td style="background:#111418;padding:16px 32px;border-radius:0 0 8px 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#9aa0a6;">FK Košická Nová Ves · fkknv.sk</td></tr>
</table></td></tr></table>
</body></html>`;
}
