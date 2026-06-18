/**
 * POST /api/admin/updateOrder
 *
 * Atualiza o status de um pedido. Exige claim `admin: true`.
 *
 * Body:
 *   { orderId, status, note? }
 *
 * Status válidos: PAID, SHIPPED, DELIVERED, CANCELED, REJECTED, REFUNDED
 * (PENDING_PAYMENT só é setado pelo fluxo de criação — não permitido aqui).
 */

import { z } from 'zod';
import { requireAdmin } from '../_lib/auth.js';
import { parseBody, sendOk, methodGuard, withErrors } from '../_lib/http.js';
import { adminDb, FieldValue } from '../_lib/admin.js';
import { sendOrderPaidEmail } from '../_lib/mailer.js';

const VALID = ['PAID','SHIPPED','DELIVERED','CANCELED','REJECTED','REFUNDED'];

const Schema = z.object({
  orderId: z.string().min(5).max(80),
  status:  z.enum(VALID),
  note:    z.string().max(500).optional(),
});

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'POST')) return;
  const admin = await requireAdmin(req);
  const body  = await parseBody(req);
  const data  = Schema.parse(body);

  const ref = adminDb.collection('orders').doc(data.orderId);
  const snap = await ref.get();
  if (!snap.exists) { res.status(404).json({ ok:false, code:'NOT_FOUND', error:'Pedido não encontrado.' }); return; }
  const order = snap.data();

  if (order.status === data.status) return sendOk(res, { unchanged: true, orderId: data.orderId });

  const update = {
    status: data.status,
    history: FieldValue.arrayUnion({
      at: new Date().toISOString(),
      event: data.status,
      by: `admin:${admin.email || admin.uid}`,
      note: data.note || null,
    }),
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (data.status === 'PAID' && !order.payment?.paidAt) {
    update.payment = { ...(order.payment || {}), paidAt: new Date().toISOString() };
  }
  await ref.update(update);

  if (data.status === 'PAID' && order.status !== 'PAID') {
    sendOrderPaidEmail({ ...order, id: data.orderId, status: 'PAID' })
      .catch((e) => console.warn('[admin.updateOrder] mailer falhou:', e?.message));
  }

  return sendOk(res, { orderId: data.orderId, status: data.status });
});
