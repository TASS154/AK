/**
 * Template: confirmação de pedido criado (aguardando pagamento).
 */

import { baseHtml, baseText, esc, siteUrl, formatBRL } from './shared.js';

export function orderCreated(order) {
  const id = order.id || order.orderId || '—';
  const subject = `Pedido recebido — #${id}`;
  const items = (order.items || []).map((it) =>
    `<tr>
       <td style="padding:8px;border-bottom:1px solid #2a2a2a">${it.qty}× ${esc(it.name)}</td>
       <td style="padding:8px;border-bottom:1px solid #2a2a2a;text-align:right">${formatBRL(it.lineTotal)}</td>
     </tr>`
  ).join('');

  const itemsText = (order.items || []).map((it) =>
    `  ${it.qty}× ${it.name} — ${formatBRL(it.lineTotal)}`).join('\n');

  const isPix = order.method === 'pix';
  const cta = isPix
    ? `<p style="margin:0">Acesse <a href="${siteUrl()}/minha-conta.html" style="color:#d4af37">Minha conta</a>
       para acompanhar o status. O Pix expira em 15 minutos.</p>`
    : `<p style="margin:0">Você verá a confirmação assim que a operadora autorizar a cobrança.</p>`;

  const html = baseHtml({
    title: `Pedido #${id}`,
    bodyHtml: `
      <p style="margin:0 0 16px">Olá, <strong>${esc(order.buyer?.name || '')}</strong>!</p>
      <p style="margin:0 0 16px">
        Recebemos seu pedido <strong>#${esc(id)}</strong> e ele aguarda pagamento via
        <strong>${isPix ? 'Pix' : 'cartão'}</strong>.
      </p>
      <table cellpadding="0" cellspacing="0" border="0" width="100%"
             style="border:1px solid #2a2a2a;border-radius:6px;overflow:hidden;
                    background:#0e0e0e;margin:16px 0">
        <thead>
          <tr style="background:#1a1a1a">
            <th style="text-align:left;padding:10px;color:#d4af37;font-size:12px">Item</th>
            <th style="text-align:right;padding:10px;color:#d4af37;font-size:12px">Total</th>
          </tr>
        </thead>
        <tbody>
          ${items}
          <tr>
            <td style="padding:8px;color:#9a9a9a">Subtotal</td>
            <td style="padding:8px;text-align:right">${formatBRL(order.subtotal)}</td>
          </tr>
          <tr>
            <td style="padding:8px;color:#9a9a9a">Frete</td>
            <td style="padding:8px;text-align:right">${formatBRL(order.shippingFee || 0)}</td>
          </tr>
          <tr>
            <td style="padding:10px;background:#1a1a1a;font-weight:700">Total</td>
            <td style="padding:10px;background:#1a1a1a;text-align:right;font-weight:700;color:#d4af37">
              ${formatBRL(order.total)}
            </td>
          </tr>
        </tbody>
      </table>
      ${cta}
    `,
  });

  const text = baseText(
    `Olá, ${order.buyer?.name || ''}!\n\n` +
    `Recebemos seu pedido #${id}.\n\n` +
    `Itens:\n${itemsText}\n\n` +
    `Subtotal: ${formatBRL(order.subtotal)}\n` +
    `Frete:    ${formatBRL(order.shippingFee || 0)}\n` +
    `Total:    ${formatBRL(order.total)}\n\n` +
    `Acompanhe: ${siteUrl()}/minha-conta.html`
  );
  return { subject, html, text };
}
