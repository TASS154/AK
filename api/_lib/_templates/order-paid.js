/**
 * Template: confirmação de pagamento aprovado.
 */

import { baseHtml, baseText, esc, siteUrl, formatBRL } from './shared.js';

export function orderPaid(order) {
  const id = order.id || order.orderId || '—';
  const subject = `Pagamento aprovado — Pedido #${id}`;
  const html = baseHtml({
    title: `Pagamento aprovado · #${id}`,
    bodyHtml: `
      <p style="margin:0 0 16px">Olá, <strong>${esc(order.buyer?.name || '')}</strong>!</p>
      <p style="margin:0 0 16px">
        Boas notícias: o pagamento do pedido <strong>#${esc(id)}</strong> foi
        <strong style="color:#10b981">aprovado</strong>.
      </p>
      <p style="margin:0 0 16px">
        Já estamos preparando seus itens. Você receberá outro e-mail quando o
        pedido for despachado, com o código de rastreio.
      </p>
      <p style="margin:0 0 24px">
        Valor total: <strong style="color:#d4af37">${formatBRL(order.total)}</strong>
      </p>
      <p style="margin:0">
        <a href="${siteUrl()}/minha-conta.html"
           style="display:inline-block;background:#d4af37;color:#0a0a0a;
                  padding:12px 22px;border-radius:6px;font-weight:700;
                  text-decoration:none">Ver detalhes em Minha Conta</a>
      </p>
    `,
  });
  const text = baseText(
    `Olá, ${order.buyer?.name || ''}!\n\n` +
    `O pagamento do pedido #${id} foi aprovado.\n` +
    `Total: ${formatBRL(order.total)}\n\n` +
    `Detalhes em: ${siteUrl()}/minha-conta.html`
  );
  return { subject, html, text };
}
