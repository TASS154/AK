/**
 * POST /api/onSignup
 *
 * Chamado pelo frontend imediatamente após o auth.signUp() do Firebase.
 * Envia o e-mail de boas-vindas e cria/atualiza o documento `users/{uid}`
 * com metadados básicos.
 *
 * Headers:
 *   Authorization: Bearer <idToken>
 */

import { requireUser } from './_lib/auth.js';
import { sendOk, methodGuard, withErrors, parseBody } from './_lib/http.js';
import { adminDb, FieldValue } from './_lib/admin.js';
import { sendWelcomeEmail } from './_lib/mailer.js';

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'POST')) return;
  const user = await requireUser(req);
  const body = await parseBody(req).catch(() => ({}));
  const name = String(body?.name || user.name || '').trim().slice(0, 120);

  await adminDb.collection('users').doc(user.uid).set({
    email: user.email,
    name,
    createdAt: FieldValue.serverTimestamp(),
    welcomedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  if (user.email) {
    sendWelcomeEmail({ email: user.email, name })
      .catch((e) => console.warn('[onSignup] mailer falhou:', e?.message));
  }

  return sendOk(res, { uid: user.uid });
});
