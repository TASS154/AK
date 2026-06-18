/**
 * Singleton do Mercado Pago SDK + helpers.
 *
 * Documentação:
 *   https://www.mercadopago.com.br/developers/pt/docs/sdks-library/server-side/node
 *
 * Usa o pacote oficial `mercadopago` v2.
 */

import { MercadoPagoConfig, Payment } from 'mercadopago';
import crypto from 'node:crypto';
import { HttpError } from './auth.js';

function mpClient() {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new HttpError(500, 'MP_ACCESS_TOKEN não configurado.', 'NO_MP_TOKEN');
  return new MercadoPagoConfig({
    accessToken: token,
    options: { timeout: 12_000 },
  });
}

export const mpPayment = () => new Payment(mpClient());

/**
 * Valida a assinatura do webhook do Mercado Pago.
 *
 * Documentação: https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
 *
 * Header recebido:
 *   x-signature: ts=1700000000,v1=<hex>
 *   x-request-id: <uuid>
 *
 * Manifest assinado (HMAC-SHA256 com a chave do webhook):
 *   id:<dataId>;request-id:<requestId>;ts:<timestamp>;
 */
export function verifyWebhookSignature(req, dataId) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) {
    console.warn('[mp.webhook] MP_WEBHOOK_SECRET ausente — validação PULADA.');
    return true;
  }
  const sigHeader = req.headers['x-signature'] || '';
  const reqIdHeader = req.headers['x-request-id'] || '';
  if (!sigHeader || !dataId) return false;

  const parts = Object.fromEntries(
    String(sigHeader).split(',').map((p) => {
      const [k, v] = p.trim().split('=');
      return [k, v];
    })
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${reqIdHeader};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(v1, 'hex'));
  } catch { return false; }
}
