/**
 * POST /api/chargeCard
 *
 * Cobra cartão de crédito via Mercado Pago usando token tokenizado no
 * BROWSER (SDK MP.js). O número do cartão NUNCA chega ao nosso servidor.
 *
 * Body esperado:
 *   {
 *     items, buyer, shipping,        // mesma estrutura de createPix
 *     card: {
 *       token,                       // gerado pelo MP.js no browser
 *       paymentMethodId,             // "visa", "master", ...
 *       issuerId,                    // opcional, vindo do MP.js
 *       installments,                // 1..12
 *       holderName,
 *       holderDocument               // CPF do titular
 *     }
 *   }
 */

import { z } from 'zod';
import { requireUser } from './_lib/auth.js';
import { parseBody, sendOk, methodGuard, withErrors } from './_lib/http.js';
import { rebuildItems, createOrderDoc } from './_lib/orders.js';
import { adminDb, FieldValue } from './_lib/admin.js';
import { mpPayment } from './_lib/mp.js';
import { sendOrderCreatedEmail, sendOrderPaidEmail } from './_lib/mailer.js';

const Schema = z.object({
  items: z.array(z.object({
    id:  z.string().min(1),
    qty: z.number().int().positive().max(99),
  })).min(1).max(20),
  buyer: z.object({
    name:  z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    cpf:   z.string().trim().min(11).max(14),
    phone: z.string().trim().max(20).optional().default(''),
  }),
  shipping: z.object({
    cep:          z.string().min(8).max(9),
    street:       z.string().min(2).max(200),
    number:       z.string().min(1).max(20),
    complement:   z.string().max(100).optional().default(''),
    neighborhood: z.string().min(2).max(100),
    city:         z.string().min(2).max(100),
    uf:           z.string().length(2),
  }),
  card: z.object({
    token:           z.string().min(8),
    paymentMethodId: z.string().min(2),
    issuerId:        z.string().or(z.number()).optional(),
    installments:    z.number().int().min(1).max(12).default(1),
    holderName:      z.string().min(2).max(120),
    holderDocument:  z.string().min(11).max(14),
  }),
});

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'POST')) return;

  const user = await requireUser(req);
  const body = await parseBody(req);
  const data = Schema.parse(body);

  const { items, subtotal } = await rebuildItems(data.items);
  const { orderId, total } = await createOrderDoc({
    uid: user.uid,
    buyer: data.buyer, shipping: data.shipping,
    items, subtotal,
    method: 'card',
  });

  const payment = mpPayment();
  const mpResp = await payment.create({
    body: {
      transaction_amount: total,
      token:              data.card.token,
      description:        `AK Reis Prime — Pedido ${orderId}`,
      installments:       data.card.installments,
      payment_method_id:  data.card.paymentMethodId,
      issuer_id:          data.card.issuerId ? String(data.card.issuerId) : undefined,
      external_reference: orderId,
      notification_url:   process.env.SITE_URL
        ? `${process.env.SITE_URL.replace(/\/$/, '')}/api/webhook` : undefined,
      payer: {
        email: data.buyer.email,
        identification: {
          type: 'CPF',
          number: data.card.holderDocument.replace(/\D/g, ''),
        },
      },
    },
  });

  const paid     = mpResp.status === 'approved';
  const newOrderStatus = paid ? 'PAID' : (mpResp.status === 'rejected' ? 'REJECTED' : 'PENDING_PAYMENT');

  await adminDb.collection('orders').doc(orderId).update({
    status: newOrderStatus,
    payment: {
      provider:     'mercadopago',
      paymentId:    String(mpResp.id),
      status:       mpResp.status,
      statusDetail: mpResp.status_detail || null,
      method:       'card',
      paymentMethodId: data.card.paymentMethodId,
      installments: data.card.installments,
      paidAt:       paid ? new Date().toISOString() : null,
    },
    history: FieldValue.arrayUnion({
      at: new Date().toISOString(),
      event: paid ? 'PAID' : (mpResp.status === 'rejected' ? 'REJECTED' : 'PROCESSING'),
      by: 'system',
    }),
    updatedAt: FieldValue.serverTimestamp(),
  });

  // E-mails (fire-and-forget). Se "approved", já vai paid (não esperaremos webhook).
  const orderForEmail = {
    id: orderId, items, subtotal, shippingFee: total - subtotal, total,
    buyer: data.buyer, method: 'card',
  };
  sendOrderCreatedEmail(orderForEmail)
    .catch((e) => console.warn('[chargeCard] mailer created falhou:', e?.message));
  if (paid) {
    sendOrderPaidEmail(orderForEmail)
      .catch((e) => console.warn('[chargeCard] mailer paid falhou:', e?.message));
  }

  return sendOk(res, {
    orderId, total,
    status: newOrderStatus,
    statusDetail: mpResp.status_detail || null,
  });
});
