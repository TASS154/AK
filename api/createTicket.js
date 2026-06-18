/**
 * POST /api/createTicket
 *
 * Abre um ticket de SAC. O ID é gerado no servidor (AK-XXXXXX) e o
 * documento é persistido em `tickets/{id}` via Admin SDK.
 */

import { z } from 'zod';
import { parseBody, sendOk, methodGuard, withErrors } from './_lib/http.js';
import { adminDb, FieldValue } from './_lib/admin.js';
import { verifyRecaptcha } from './_lib/recaptcha.js';

const Schema = z.object({
  email:     z.string().trim().email().max(200),
  categoria: z.string().trim().max(40).optional().default('outros'),
  pedido:    z.string().trim().max(80).optional().default(''),
  descricao: z.string().trim().min(5).max(4000),
  recaptchaToken: z.string().optional(),
});

function ticketId() {
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = 'AK-';
  for (let i = 0; i < 6; i++) s += alpha[Math.floor(Math.random() * alpha.length)];
  return s;
}

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'POST')) return;
  const body = await parseBody(req);
  const data = Schema.parse(body);

  await verifyRecaptcha(data.recaptchaToken, 'sac_create');

  const id = ticketId();
  const ticket = {
    id,
    status: 'ABERTO',
    email: data.email.toLowerCase(),
    categoria: data.categoria,
    pedido: data.pedido,
    descricao: data.descricao,
    respostas: [],
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  await adminDb.collection('tickets').doc(id).set(ticket);

  return sendOk(res, { ticket: { ...ticket, createdAt: null, updatedAt: null } });
});
