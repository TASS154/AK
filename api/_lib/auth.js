/**
 * Helpers de autenticação para Vercel Functions.
 *
 *   requireUser(req)   → resolve com { uid, email, name, admin }
 *                        ou lança HttpError(401) se token ausente/inválido.
 *
 *   requireAdmin(req)  → como requireUser, mas exige claim `admin: true`.
 *                        Lança HttpError(403) se o usuário não é admin.
 *
 * O cliente deve enviar o ID token do Firebase Auth no header:
 *   Authorization: Bearer <idToken>
 *
 * (O front-end pega esse token via `user.getIdToken()` no browser.)
 */

import { adminAuth } from './admin.js';

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code || 'ERR';
  }
}

function bearerToken(req) {
  const h = req.headers.authorization || req.headers.Authorization || '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m ? m[1].trim() : null;
}

export async function requireUser(req) {
  const token = bearerToken(req);
  if (!token) throw new HttpError(401, 'Token ausente.', 'NO_TOKEN');
  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token, true);
  } catch (err) {
    throw new HttpError(401, 'Token inválido ou expirado.', 'BAD_TOKEN');
  }
  return {
    uid:   decoded.uid,
    email: decoded.email || null,
    name:  decoded.name  || null,
    admin: decoded.admin === true,
    token: decoded,
  };
}

export async function requireAdmin(req) {
  const u = await requireUser(req);
  if (!u.admin) throw new HttpError(403, 'Acesso restrito a administradores.', 'NOT_ADMIN');
  return u;
}
