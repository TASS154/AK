/**
 * Helpers compartilhados pelos templates de e-mail.
 * Tudo inline-style porque clientes de e-mail (Gmail, Outlook) ignoram CSS externo.
 */

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
  }[c]));
}

export function formatBRL(n) {
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
      .format(Number(n) || 0);
  } catch {
    return 'R$ ' + (Number(n) || 0).toFixed(2).replace('.', ',');
  }
}

export function siteUrl() {
  return (process.env.SITE_URL || 'https://akreis-prime.vercel.app').replace(/\/$/, '');
}

export function baseHtml({ title, bodyHtml }) {
  const year = new Date().getFullYear();
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${esc(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#0a0a0a;font-family:Arial,Helvetica,sans-serif;color:#e8e8e8">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"
           style="background:#0a0a0a;padding:32px 16px">
      <tr><td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"
               width="600" style="max-width:600px;background:#141414;
               border:1px solid #2a2a2a;border-radius:8px;overflow:hidden">
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #2a2a2a">
              <div style="font-size:18px;font-weight:800;color:#d4af37;letter-spacing:.5px">
                AK Reis Prime
              </div>
              <div style="font-size:12px;color:#9a9a9a;margin-top:2px">
                Curadoria premium · ${esc(title)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;font-size:14px;line-height:1.7;color:#e8e8e8">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #2a2a2a;
                       font-size:12px;color:#7d7d7d;text-align:center">
              © ${year} AK Reis Prime · <a href="${siteUrl()}" style="color:#d4af37;text-decoration:none">${siteUrl().replace(/^https?:\/\//,'')}</a><br>
              Você está recebendo este e-mail porque interagiu com a AK Reis Prime.
            </td>
          </tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

export function baseText(content) {
  return `AK Reis Prime\n\n${content}\n\n— Equipe AK Reis Prime`;
}
