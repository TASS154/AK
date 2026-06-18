/**
 * POST /api/createPix
 *
 * Cria um pedido (status: PENDING_PAYMENT) e gera uma cobrança Pix
 * no Mercado Pago. Retorna o QR Code (base64 + texto copia-e-cola)
 * e o `orderId` que o cliente usa para acompanhar o status via
 * onSnapshot do Firestore (`orders/{orderId}`).
 *
 * Body esperado:
 *   {
 *     items:    [{ id, qty }],
 *     buyer:    { name, email, cpf, phone },
 *     shipping: { cep, street, number, complement, neighborhood, city, uf }
 *   }
 *
 * Headers:
 *   Authorization: Bearer <idToken>      (Firebase Auth ID token)
 */

import { z } from 'zod';
import { requireUser } from './_lib/auth.js';
import { parseBody, sendOk, methodGuard, withErrors } from './_lib/http.js';
import { rebuildItems, createOrderDoc } from './_lib/orders.js';
import { adminDb, FieldValue } from './_lib/admin.js';
import { mpPayment } from './_lib/mp.js';
import { sendOrderCreatedEmail } from './_lib/mailer.js';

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
});

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'POST')) return;

  const user = await requireUser(req);
  const body = await parseBody(req);
  const data = Schema.parse(body);

  const { items, subtotal } = await rebuildItems(data.items);
  const { orderId, total } = await createOrderDoc({
    uid:      user.uid,
    buyer:    data.buyer,
    shipping: data.shipping,
    items,
    subtotal,
    method:   'pix',
  });

  const payment = mpPayment();
  const mpResp = await payment.create({
    body: {
      transaction_amount: total,
      description: `AK Reis Prime — Pedido ${orderId}`,
      payment_method_id: 'pix',
      external_reference: orderId,
      notification_url: process.env.SITE_URL
        ? `${process.env.SITE_URL.replace(/\/$/, '')}/api/webhook`
        : undefined,
      payer: {
        email:      data.buyer.email,
        first_name: data.buyer.name.split(' ')[0] || data.buyer.name,
        last_name:  data.buyer.name.split(' ').slice(1).join(' ') || '',
        identification: {
          type:   'CPF',
          number: data.buyer.cpf.replace(/\D/g, ''),
        },
      },
    },
  });

  const ti = mpResp?.point_of_interaction?.transaction_data || {};
  const update = {
    payment: {
      provider:        'mercadopago',
      paymentId:       String(mpResp.id),
      status:          mpResp.status,                   // pending | approved | rejected
      statusDetail:    mpResp.status_detail || null,
      method:          'pix',
      qrCodeText:      ti.qr_code || null,
      qrCodeBase64:    ti.qr_code_base64 || null,
      ticketUrl:       ti.ticket_url || null,
      expiresAt:       mpResp.date_of_expiration || null,
    },
    updatedAt: FieldValue.serverTimestamp(),
  };
  await adminDb.collection('orders').doc(orderId).update(update);

  // E-mail "pedido criado" (fire-and-forget — não bloqueia resposta)
  sendOrderCreatedEmail({
    id: orderId, items, subtotal, shippingFee: total - subtotal, total,
    buyer: data.buyer, method: 'pix',
  }).catch((e) => console.warn('[createPix] mailer falhou:', e?.message));

  return sendOk(res, {
    orderId,
    total,
    qr_code_text:   ti.qr_code,
    qr_code_base64: ti.qr_code_base64,
    ticket_url:     ti.ticket_url,
    expires_at:     mpResp.date_of_expiration,
  });
});
