#!/usr/bin/env node
/**
 * Concede / revoga o claim `admin: true` a um usuário do Firebase Auth.
 *
 * Uso:
 *   node scripts/grant-admin.js seu@email.com
 *   node scripts/grant-admin.js seu@email.com --revoke
 *
 * Requer a env FIREBASE_SERVICE_ACCOUNT setada (mesma usada pelas Functions).
 * Você pode usar um arquivo .env.local localmente:
 *   node --env-file=.env.local scripts/grant-admin.js seu@email.com
 *
 * Depois disso, o usuário precisa fazer LOGOUT/LOGIN no site para o claim
 * entrar no token. Você pode forçar isso revogando os tokens dele:
 *   (já é feito automaticamente abaixo via revokeRefreshTokens).
 */

import { adminAuth } from '../api/_lib/admin.js';

const [, , emailArg, ...flags] = process.argv;
if (!emailArg) {
  console.error('Uso: node scripts/grant-admin.js <email> [--revoke]');
  process.exit(1);
}

const revoke = flags.includes('--revoke');
const email = emailArg.trim().toLowerCase();

try {
  const user = await adminAuth.getUserByEmail(email);
  const current = user.customClaims || {};
  const next = { ...current, admin: !revoke };
  if (revoke) delete next.admin;

  await adminAuth.setCustomUserClaims(user.uid, next);
  await adminAuth.revokeRefreshTokens(user.uid);
  console.log(`OK: ${email} (uid=${user.uid}) → claims=${JSON.stringify(next)}`);
  console.log('Tokens revogados — o usuário precisa fazer login novamente.');
} catch (err) {
  console.error('FALHOU:', err.message);
  process.exit(1);
}
