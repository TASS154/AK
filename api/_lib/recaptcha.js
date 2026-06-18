/**
 * Validação de tokens reCAPTCHA v3 no servidor.
 *
 * Uso:
 *   import { verifyRecaptcha } from './_lib/recaptcha.js';
 *   await verifyRecaptcha(token, 'contact_form');  // lança HttpError 400 se inválido
 *
 * Configuração:
 *   - Crie um site key v3 em https://www.google.com/recaptcha/admin
 *   - Coloque a secret em RECAPTCHA_SECRET (env do Vercel)
 *   - No front, use a site key (pública) via window.grecaptcha.execute(siteKey, {action})
 *
 * Se RECAPTCHA_SECRET não estiver configurado, a validação é PULADA
 * (com aviso no console). Isso permite desenvolvimento local sem a chave.
 */

import { HttpError } from './auth.js';

const MIN_SCORE = Number(process.env.RECAPTCHA_MIN_SCORE || '0.5');

export async function verifyRecaptcha(token, expectedAction = null) {
  const secret = process.env.RECAPTCHA_SECRET;
  if (!secret) {
    console.warn('[recaptcha] RECAPTCHA_SECRET ausente — validação PULADA.');
    return { ok: true, skipped: true };
  }
  if (!token) throw new HttpError(400, 'reCAPTCHA token ausente.', 'NO_CAPTCHA');

  const params = new URLSearchParams({ secret, response: token });
  let data;
  try {
    const r = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    data = await r.json();
  } catch (err) {
    throw new HttpError(502, 'Falha ao consultar reCAPTCHA.', 'CAPTCHA_NETWORK');
  }

  if (!data.success) {
    throw new HttpError(400, 'reCAPTCHA inválido.', 'CAPTCHA_FAIL');
  }
  if (expectedAction && data.action && data.action !== expectedAction) {
    throw new HttpError(400, 'reCAPTCHA: action inesperada.', 'CAPTCHA_ACTION');
  }
  if (typeof data.score === 'number' && data.score < MIN_SCORE) {
    throw new HttpError(403, 'reCAPTCHA: score abaixo do mínimo.', 'CAPTCHA_SCORE');
  }
  return { ok: true, score: data.score, action: data.action };
}
