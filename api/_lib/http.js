/**
 * Helpers HTTP comuns para todas as Vercel Functions.
 *
 *   parseBody(req)      → garante req.body como objeto (Vercel já parseia
 *                         JSON em muitos casos, mas fallback aqui evita surpresa).
 *
 *   sendError(res, err) → resposta padrão de erro { ok:false, code, message }.
 *
 *   sendOk(res, data)   → { ok:true, ...data }
 *
 *   methodGuard(req,res,methods) → encerra com 405 se método não permitido.
 */

import { HttpError } from './auth.js';

export async function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.length) {
    try { return JSON.parse(req.body); } catch { /* fallthrough */ }
  }
  // Stream fallback (caso o runtime não tenha parseado)
  return await new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding && req.setEncoding('utf8');
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (e) { reject(new HttpError(400, 'JSON inválido', 'BAD_JSON')); }
    });
    req.on('error', reject);
  });
}

export function sendError(res, err) {
  const status = err?.status || 500;
  const code   = err?.code   || 'ERR';
  const msg    = err?.message || 'Erro interno.';
  if (status >= 500) console.error('[api] error', err);
  res.status(status).json({ ok: false, code, error: msg });
}

export function sendOk(res, data = {}) {
  res.status(200).json({ ok: true, ...data });
}

export function methodGuard(req, res, methods) {
  const allowed = Array.isArray(methods) ? methods : [methods];
  if (!allowed.includes(req.method)) {
    res.setHeader('Allow', allowed.join(', '));
    res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Método não permitido.' });
    return false;
  }
  return true;
}

/** Wrapper que aplica try/catch padrão e retorna o handler pronto. */
export function withErrors(handler) {
  return async (req, res) => {
    try { return await handler(req, res); }
    catch (err) { return sendError(res, err); }
  };
}
