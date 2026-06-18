/**
 * Singleton do Firebase Admin SDK.
 *
 * O service account é injetado via env `FIREBASE_SERVICE_ACCOUNT` — pode
 * vir em texto cru (JSON) ou em base64 (recomendado para Vercel, evita
 * dor de cabeça com quebra de linha na private_key).
 */

import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT não definido no ambiente.');
  let str = raw.trim();
  if (!str.startsWith('{')) {
    try { str = Buffer.from(str, 'base64').toString('utf-8'); }
    catch { throw new Error('FIREBASE_SERVICE_ACCOUNT inválido (esperado JSON ou base64).'); }
  }
  let json;
  try { json = JSON.parse(str); }
  catch (e) { throw new Error('FIREBASE_SERVICE_ACCOUNT: JSON inválido — ' + e.message); }
  if (json.private_key && json.private_key.includes('\\n')) {
    json.private_key = json.private_key.replace(/\\n/g, '\n');
  }
  return json;
}

function ensureApp() {
  if (getApps().length) return getApps()[0];
  return initializeApp({ credential: cert(loadServiceAccount()) });
}

export const adminApp  = ensureApp();
export const adminAuth = getAuth(adminApp);
export const adminDb   = getFirestore(adminApp);
export { FieldValue, Timestamp };
