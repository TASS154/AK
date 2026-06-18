/**
 * Template: boas-vindas após cadastro.
 */

import { baseHtml, baseText, esc, siteUrl } from './shared.js';

export function welcome({ name }) {
  const subject = 'Bem-vindo à AK Reis Prime';
  const html = baseHtml({
    title: 'Bem-vindo',
    bodyHtml: `
      <p style="margin:0 0 16px">Olá, <strong>${esc(name)}</strong>!</p>
      <p style="margin:0 0 16px">
        Sua conta foi criada com sucesso na <strong>AK Reis Prime</strong> —
        curadoria premium em relógios, couro, fragrâncias e acessórios.
      </p>
      <p style="margin:0 0 24px">Aproveite para explorar o catálogo:</p>
      <p style="margin:0">
        <a href="${siteUrl()}/catalogo.html"
           style="display:inline-block;background:#d4af37;color:#0a0a0a;
                  padding:12px 22px;border-radius:6px;font-weight:700;
                  text-decoration:none">Ver catálogo</a>
      </p>
    `,
  });
  const text = baseText(
    `Olá, ${name}!\n\n` +
    `Sua conta foi criada com sucesso na AK Reis Prime.\n` +
    `Ver catálogo: ${siteUrl()}/catalogo.html\n`
  );
  return { subject, html, text };
}
