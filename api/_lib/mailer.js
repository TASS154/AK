/**
 * Wrapper do Resend para envio de e-mails transacionais.
 *
 * Templates ficam em ./_templates/*.js — cada um exporta uma função que
 * retorna { subject, html, text } a partir de `data`.
 *
 * Helpers prontos:
 *   sendWelcomeEmail({ email, name })
 *   sendOrderCreatedEmail(order)
 *   sendOrderPaidEmail(order)
 *
 * Se RESEND_API_KEY não estiver configurada, o envio é PULADO (com warning).
 */

import { Resend } from 'resend';
import { welcome }      from './_templates/welcome.js';
import { orderCreated } from './_templates/order-created.js';
import { orderPaid }    from './_templates/order-paid.js';

let _client = null;
function client() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!_client) _client = new Resend(key);
  return _client;
}

async function send({ to, subject, html, text }) {
  const c = client();
  if (!c) {
    console.warn('[mailer] RESEND_API_KEY ausente — e-mail PULADO:', subject, '→', to);
    return { skipped: true };
  }
  const from = process.env.MAIL_FROM || 'AK Reis Prime <onboarding@resend.dev>';
  try {
    const r = await c.emails.send({ from, to, subject, html, text });
    return { id: r?.data?.id || null };
  } catch (err) {
    console.error('[mailer] falha ao enviar', { to, subject, error: err.message });
    return { error: err.message };
  }
}

export async function sendWelcomeEmail({ email, name }) {
  const t = welcome({ name: name || email });
  return send({ to: email, ...t });
}

export async function sendOrderCreatedEmail(order) {
  const to = order?.buyer?.email;
  if (!to) return { skipped: true, reason: 'no_email' };
  const t = orderCreated(order);
  return send({ to, ...t });
}

export async function sendOrderPaidEmail(order) {
  const to = order?.buyer?.email;
  if (!to) return { skipped: true, reason: 'no_email' };
  const t = orderPaid(order);
  return send({ to, ...t });
}
