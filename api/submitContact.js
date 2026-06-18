/**
 * POST /api/submitContact
 *
 * Recebe mensagens do formulário público "Contato".
 * Validação reCAPTCHA é adicionada na Fase 6 — se RECAPTCHA_SECRET
 * estiver setada e o body trouxer `recaptchaToken`, o token é validado.
 */

import { z } from 'zod';
import { parseBody, sendOk, methodGuard, withErrors } from './_lib/http.js';
import { adminDb, FieldValue } from './_lib/admin.js';
import { verifyRecaptcha } from './_lib/recaptcha.js';

const Schema = z.object({
  nome:     z.string().trim().min(2).max(120),
  email:    z.string().trim().email().max(200),
  assunto:  z.string().trim().min(2).max(200),
  mensagem: z.string().trim().min(5).max(4000),
  recaptchaToken: z.string().optional(),
});

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'POST')) return;
  const body = await parseBody(req);
  const data = Schema.parse(body);

  await verifyRecaptcha(data.recaptchaToken, 'contact_form');

  const ref = await adminDb.collection('contacts').add({
    nome: data.nome,
    email: data.email.toLowerCase(),
    assunto: data.assunto,
    mensagem: data.mensagem,
    createdAt: FieldValue.serverTimestamp(),
    ip: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || null,
  });

  return sendOk(res, { id: ref.id });
});
