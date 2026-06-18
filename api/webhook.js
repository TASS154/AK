/**
 * POST /api/webhook
 *
 * Endpoint público chamado pelo Mercado Pago quando um pagamento muda
 * de status. Documentação:
 *   https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
 *
 * Eventos relevantes: `payment` (notification.type === 'payment').
 * Para outros tipos (merchant_order, etc.) respondemos 200 e ignoramos.
 *
 * O Mercado Pago envia a notificação repetidamente até receber 200, por
 * isso a operação precisa ser IDEMPOTENTE.
 */

import { sendOk, methodGuard, withErrors } from './_lib/http.js';
import { adminDb, FieldValue } from './_lib/admin.js';
import { mpPayment, verifyWebhookSignature } from './_lib/mp.js';
import { sendOrderPaidEmail } from './_lib/mailer.js';

async function fetchPayment(paymentId) {
  const payment = mpPayment();
  return payment.get({ id: paymentId });
}

function mapStatus(mpStatus) {
  switch (mpStatus) {
    case 'approved':      return 'PAID';
    case 'rejected':      return 'REJECTED';
    case 'cancelled':     return 'CANCELED';
    case 'refunded':      return 'REFUNDED';
    case 'charged_back':  return 'CHARGEBACK';
    case 'pending':
    case 'in_process':
    case 'authorized':
    default:              return 'PENDING_PAYMENT';
  }
}

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, ['POST', 'GET'])) return;

  // O MP também faz pings GET no setup — apenas confirmamos com 200.
  if (req.method === 'GET') return sendOk(res, { pong: true });

  const body = (typeof req.body === 'object' && req.body) || {};
  const query = req.query || {};
  const type  = body.type || query.type || body.topic || query.topic;
  const dataId = body?.data?.id || query['data.id'] || query.id;

  if (!type || (type !== 'payment')) {
    // Outros tipos (merchant_order, plan, subscription) — ignorar com OK.
    return sendOk(res, { ignored: type || 'unknown' });
  }

  if (!dataId) return sendOk(res, { ignored: 'no_data_id' });

  const sigOk = verifyWebhookSignature(req, String(dataId));
  if (!sigOk) {
    console.warn('[webhook] assinatura inválida — ignorando', { dataId });
    res.status(401).json({ ok: false, code: 'BAD_SIGNATURE' });
    return;
  }

  let mpResp;
  try { mpResp = await fetchPayment(String(dataId)); }
  catch (err) {
    console.error('[webhook] falha ao buscar payment', err);
    return sendOk(res, { ignored: 'not_found' });
  }

  const orderId = mpResp.external_reference;
  if (!orderId) return sendOk(res, { ignored: 'no_external_ref' });

  const orderRef = adminDb.collection('orders').doc(orderId);
  const snap = await orderRef.get();
  if (!snap.exists) return sendOk(res, { ignored: 'order_not_found', orderId });

  const order = snap.data();
  const newStatus = mapStatus(mpResp.status);
  if (order.status === newStatus) {
    // idempotência: nada a fazer
    return sendOk(res, { unchanged: true, orderId, status: newStatus });
  }

  // Sinaliza para a próxima fase (Fase 4) que precisa disparar e-mail.
  const willEmail = newStatus === 'PAID' && order.status !== 'PAID';

  await orderRef.update({
    status: newStatus,
    payment: {
      ...(order.payment || {}),
      provider:     'mercadopago',
      paymentId:    String(mpResp.id),
      status:       mpResp.status,
      statusDetail: mpResp.status_detail || null,
      paidAt:       mpResp.status === 'approved' ? new Date().toISOString() : (order.payment?.paidAt || null),
    },
    history: FieldValue.arrayUnion({
      at: new Date().toISOString(),
      event: newStatus,
      by: 'webhook',
    }),
    updatedAt: FieldValue.serverTimestamp(),
  });

  if (willEmail) {
    sendOrderPaidEmail({ ...order, id: orderId, status: newStatus })
      .catch((e) => console.warn('[webhook] mailer falhou:', e?.message));
  }

  return sendOk(res, { orderId, status: newStatus });
});
